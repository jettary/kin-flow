import { randomBytes, randomUUID, createHash, timingSafeEqual } from 'node:crypto';
import { OAuth2Client, CodeChallengeMethod } from 'google-auth-library';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import type { DB } from './db';
import type { User } from '../lib/model';
import { requireThat } from './errors';
export const sessionCookie = 'kinflow_session';
export const hash = (value: string) => createHash('sha256').update(value).digest('hex');
export const demoEnabled = () =>
  process.env.NODE_ENV === 'development' &&
  !process.env.VERCEL &&
  process.env.DEMO_MODE !== 'false';
export function appURL(request: NextRequest) {
  return (
    process.env.APP_URL?.replace(/\/$/, '') ||
    (process.env.NODE_ENV !== 'production'
      ? `http://${request.headers.get('host') || '127.0.0.1:3000'}`
      : '')
  );
}
function oauth(request: NextRequest) {
  requireThat(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && appURL(request),
    'Google sign-in has not been configured.',
    503,
  );
  return new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    appURL(request) + '/api/auth/callback',
  );
}
export function sameOrigin(request: NextRequest) {
  requireThat(
    request.headers.get('origin') === appURL(request),
    'Request origin is not allowed.',
    403,
  );
}
export async function currentUser(db: DB, request: NextRequest): Promise<User | null> {
  const token = request.cookies.get(sessionCookie)?.value;
  if (!token) return null;
  const u = (
    await db.query<{
      id: string;
      name: string;
      avatar: string;
      preferences: Partial<User>;
      provider: User['provider'];
    }>(
      "SELECT u.id,u.name,u.avatar,u.preferences,CASE WHEN u.google_id IS NULL THEN 'facebook' ELSE 'google' END provider FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now()",
      [hash(token)],
    )
  ).rows[0];
  return u
    ? { ...u.preferences, id: u.id, name: u.name, avatar: u.avatar, provider: u.provider }
    : null;
}
export async function setSession(db: DB, userId: string, response: NextResponse) {
  const token = randomBytes(32).toString('base64url');
  await db.query(
    "INSERT INTO sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '30 days')",
    [hash(token), userId],
  );
  response.cookies.set(sessionCookie, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 30 * 86400,
  });
}
// Only the MCP consent page may be resumed after sign-in; anything else lands on the app.
const returnCookie = 'kinflow_return';
const safeReturn = (value: string | null | undefined) =>
  value?.startsWith('/oauth/authorize?') ? value : null;
async function beginSignIn(
  db: DB,
  request: NextRequest,
  url: string,
  { state, verifier = '', nonce = '' }: { state: string; verifier?: string; nonce?: string },
) {
  await db.query('DELETE FROM oauth_states WHERE expires_at<now()');
  await db.query(
    "INSERT INTO oauth_states(state_hash,verifier,nonce,expires_at) VALUES($1,$2,$3,now()+interval '10 minutes')",
    [hash(state), verifier, nonce],
  );
  const response = NextResponse.redirect(url);
  response.cookies.set('kinflow_oauth', state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 600,
  });
  const returnTo = safeReturn(request.nextUrl.searchParams.get('returnTo'));
  if (returnTo)
    response.cookies.set(returnCookie, returnTo, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 600,
    });
  return response;
}
async function acceptCode(db: DB, request: NextRequest) {
  const state = request.nextUrl.searchParams.get('state') || '',
    cookie = request.cookies.get('kinflow_oauth')?.value || '';
  requireThat(
    state &&
      cookie &&
      state.length === cookie.length &&
      timingSafeEqual(Buffer.from(state), Buffer.from(cookie)),
    'Invalid sign-in state.',
    400,
  );
  const row = (
    await db.query<{ verifier: string; nonce: string }>(
      'DELETE FROM oauth_states WHERE state_hash=$1 AND expires_at>now() RETURNING verifier,nonce',
      [hash(state)],
    )
  ).rows[0];
  requireThat(row, 'Sign-in expired. Please try again.');
  const code = request.nextUrl.searchParams.get('code');
  requireThat(code, 'Sign-in was cancelled.');
  return { ...row, code };
}
async function finishSignIn(db: DB, request: NextRequest, userId: string) {
  const returnTo = safeReturn(request.cookies.get(returnCookie)?.value);
  const response = NextResponse.redirect(appURL(request) + (returnTo || '/'));
  response.cookies.delete('kinflow_oauth');
  response.cookies.delete(returnCookie);
  await setSession(db, userId, response);
  return response;
}
export async function beginGoogle(db: DB, request: NextRequest) {
  const client = oauth(request),
    state = randomBytes(32).toString('base64url'),
    nonce = randomBytes(32).toString('base64url');
  const { codeVerifier, codeChallenge } = await client.generateCodeVerifierAsync();
  const url = client.generateAuthUrl({
    scope: ['openid', 'profile', 'email'],
    state,
    nonce,
    code_challenge: codeChallenge,
    code_challenge_method: CodeChallengeMethod.S256,
    prompt: 'select_account',
  });
  return beginSignIn(db, request, url, { state, verifier: codeVerifier, nonce });
}
export async function finishGoogle(db: DB, request: NextRequest) {
  const { code, verifier, nonce } = await acceptCode(db, request);
  const client = oauth(request);
  const { tokens } = await client.getToken({ code, codeVerifier: verifier });
  requireThat(tokens.id_token, 'Google did not return an identity.');
  const payload = (
    await client.verifyIdToken({ idToken: tokens.id_token, audience: process.env.GOOGLE_CLIENT_ID })
  ).getPayload();
  requireThat(
    payload?.sub &&
      payload.email_verified &&
      (payload as unknown as { nonce: string }).nonce === nonce,
    'Invalid Google identity.',
    401,
  );
  const u = (
    await db.query<{ id: string }>(
      'INSERT INTO users(id,google_id,name,avatar) VALUES($1,$2,$3,$4) ON CONFLICT(google_id) DO UPDATE SET avatar=EXCLUDED.avatar RETURNING id',
      [randomUUID(), payload.sub, payload.name || 'Family member', payload.picture || null],
    )
  ).rows[0];
  return finishSignIn(db, request, u.id);
}
export const facebookEnabled = () =>
  !!process.env.FACEBOOK_APP_ID && !!process.env.FACEBOOK_APP_SECRET;
const graphVersion = 'v27.0';
function facebook(request: NextRequest) {
  requireThat(
    facebookEnabled() && appURL(request),
    'Facebook sign-in has not been configured.',
    503,
  );
  return {
    client_id: process.env.FACEBOOK_APP_ID!,
    redirect_uri: appURL(request) + '/api/auth/facebook/callback',
  };
}
export async function beginFacebook(db: DB, request: NextRequest) {
  const state = randomBytes(32).toString('base64url');
  const query = new URLSearchParams({
    ...facebook(request),
    state,
    response_type: 'code',
    scope: 'public_profile',
  });
  return beginSignIn(
    db,
    request,
    `https://www.facebook.com/${graphVersion}/dialog/oauth?${query}`,
    { state },
  );
}
async function graph(path: string, init: RequestInit) {
  const response = await fetch(`https://graph.facebook.com/${graphVersion}/${path}`, {
    ...init,
    signal: AbortSignal.timeout(10000),
    cache: 'no-store',
  });
  requireThat(response.ok, 'Facebook did not confirm the sign-in.', 401);
  return response.json();
}
export async function finishFacebook(db: DB, request: NextRequest) {
  const { code } = await acceptCode(db, request);
  // The token is used once, for the lookup below, and never stored.
  const { access_token } = z.object({ access_token: z.string().min(1) }).parse(
    await graph('oauth/access_token', {
      method: 'POST',
      body: new URLSearchParams({
        ...facebook(request),
        client_secret: process.env.FACEBOOK_APP_SECRET!,
        code,
      }),
    }),
  );
  const profile = z
    .object({ id: z.string().min(1), name: z.string().optional() })
    .parse(
      await graph('me?fields=id,name', { headers: { Authorization: 'Bearer ' + access_token } }),
    );
  const u = (
    await db.query<{ id: string }>(
      'INSERT INTO users(id,facebook_id,name) VALUES($1,$2,$3) ON CONFLICT(facebook_id) DO UPDATE SET facebook_id=EXCLUDED.facebook_id RETURNING id',
      [randomUUID(), profile.id, profile.name || 'Family member'],
    )
  ).rows[0];
  return finishSignIn(db, request, u.id);
}
