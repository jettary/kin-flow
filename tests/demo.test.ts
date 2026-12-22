import { PGlite } from '@electric-sql/pglite';
import { expect, test } from 'vitest';
import { embedded, migrate } from '../src/server/db';
import { seedDemo } from '../src/server/demo';
import { listFamilies, readSnapshot } from '../src/server/service';
import { localDate, shiftMonth } from '../src/lib/money';

test('the demo family has six months of history that fit in one sync page', async () => {
  const db = embedded(new PGlite());
  await migrate(db);
  const user = await seedDemo(db);
  const [family] = await listFamilies(db, user.id);
  const snapshot = await readSnapshot(db, user.id, family.id);
  const month = localDate(family.timezone).slice(0, 7);
  for (let n = 0; n <= 6; n++)
    expect(snapshot.transactions.some((t) => t.date.startsWith(shiftMonth(month, -n)))).toBe(true);
  expect(snapshot.next).toBeNull();
  expect(snapshot.members).toHaveLength(2);
  // The partner's salary and transfers arrive as notices without amounts.
  expect(snapshot.transactions.some((t) => t.redacted && t.amount === undefined)).toBe(true);
  for (const account of snapshot.entities.filter((e) => e.kind === 'account'))
    expect(Number(account.balance)).toBeGreaterThan(0);
});
