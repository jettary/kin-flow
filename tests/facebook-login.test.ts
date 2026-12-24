import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { beginFacebook, currentUser, finishFacebook } from '../src/server/auth';
import { embedded, migrate, type Database } from '../src/server/db';

const base = 'https://kinflow.test';
let db: Database;
const graph = vi.fn<typeof fetch>();
beforeEach(async () => {
  vi.stubEnv('APP_URL', base);
  vi.stubEnv('FACEBOOK_APP_ID', 'app');
  vi.stubEnv('FACEBOOK_APP_SECRET', 'secret');
  vi.stubGlobal('fetch', graph);
  graph.mockReset();
  graph.mockImplementation(async (url) =>
    Response.json(
      String(url).includes('access_token')
        ? { access_token: 'token' }
        : { id: '42', name: 'Sam Morgan' },
    ),
  );
  db = embedded(new PGlite());
  await migrate(db);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function begin(returnTo = '') {
  const response = await beginFacebook(
    db,
    new NextRequest(`${base}/api/auth/facebook?returnTo=${encodeURIComponent(returnTo)}`),
  );
  const cookie = response.cookies
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join('; ');
  return { dialog: new URL(response.headers.get('location')!), cookie };
}
const callback = (query: Record<string, string>, cookie: string) =>
  finishFacebook(
    db,
    new NextRequest(`${base}/api/auth/facebook/callback?${new URLSearchParams(query)}`, {
      headers: { cookie },
    }),
  );
const signIn = async (returnTo?: string) => {
  const { dialog, cookie } = await begin(returnTo);
  return callback({ code: 'code', state: dialog.searchParams.get('state')! }, cookie);
};
const users = async () =>
  (await db.query<{ id: string; name: string }>('SELECT id,name FROM users')).rows;

test('asks only for the public profile and returns to the exact callback', async () => {
  const { dialog } = await begin();
  expect(dialog.origin + dialog.pathname).toBe('https://www.facebook.com/v27.0/dialog/oauth');
  expect(dialog.searchParams.get('scope')).toBe('public_profile');
  expect(dialog.searchParams.get('redirect_uri')).toBe(base + '/api/auth/facebook/callback');
  expect(dialog.href).not.toContain('secret');
});

test('the same Facebook identity keeps one account, its chosen name and its provider', async () => {
  const first = await signIn();
  expect(first.headers.get('location')).toBe(base + '/');
  await db.query("UPDATE users SET name='Sammy'");
  const second = await signIn('/oauth/authorize?client_id=a');
  expect(second.headers.get('location')).toBe(base + '/oauth/authorize?client_id=a');
  expect(await users()).toEqual([expect.objectContaining({ name: 'Sammy' })]);
  const session = second.cookies.get('kinflow_session')!.value;
  const request = new NextRequest(base, { headers: { cookie: 'kinflow_session=' + session } });
  expect(await currentUser(db, request)).toMatchObject({ name: 'Sammy', provider: 'facebook' });
});

test('a Google account with the same name or identifier is never taken over', async () => {
  const google = randomUUID();
  await db.query("INSERT INTO users(id,google_id,name) VALUES($1,'42','Sam Morgan')", [google]);
  await signIn();
  expect(await users()).toHaveLength(2);
});

test('a forged, reused, cancelled or unconfirmed sign-in creates nothing', async () => {
  const { dialog, cookie } = await begin();
  const state = dialog.searchParams.get('state')!;
  await expect(callback({ code: 'code', state: 'x'.repeat(43) }, cookie)).rejects.toThrow('state');
  await expect(callback({ code: 'code', state }, '')).rejects.toThrow('state');
  await expect(callback({ error: 'access_denied', state }, cookie)).rejects.toThrow('cancelled');
  await expect(callback({ code: 'code', state }, cookie)).rejects.toThrow('expired');
  expect(graph).not.toHaveBeenCalled();
  graph.mockResolvedValue(Response.json({ error: { code: 190 } }, { status: 400 }));
  await expect(signIn()).rejects.toThrow('did not confirm');
  expect(await users()).toEqual([]);
});

test('stays off until both credentials are set', async () => {
  vi.stubEnv('FACEBOOK_APP_SECRET', '');
  await expect(begin()).rejects.toThrow('not been configured');
});
