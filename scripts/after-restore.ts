// Run once against a restored database, before the app uses it.
// DATABASE_URL: the restored database. DELETIONS_DATABASE_URL: the database it replaces.
import { Client } from 'pg';
import { getDB } from '../src/server/db';
import { reapplyDeletions, type Deletion } from '../src/server/service';

const { DATABASE_URL, DELETIONS_DATABASE_URL } = process.env;
if (!DATABASE_URL) throw new Error('DATABASE_URL must point to the restored database.');
if (DATABASE_URL === DELETIONS_DATABASE_URL)
  throw new Error('DELETIONS_DATABASE_URL must point to the database being replaced.');
const db = await getDB();
if (DELETIONS_DATABASE_URL) {
  const source = new Client({ connectionString: DELETIONS_DATABASE_URL });
  await source.connect();
  const log = await source.query<Deletion>(
    'SELECT id,user_hash,family_id,deleted_at FROM deletion_log ORDER BY deleted_at',
  );
  await source.end();
  console.log(`Deletions applied again: ${await reapplyDeletions(db, log.rows)}.`);
} else {
  console.log(
    'DELETIONS_DATABASE_URL is not set: deletions made after the backup are NOT applied.',
  );
}
// Devices may have synced past the backup; jump ahead of their cursors so they receive new changes.
await db.query('UPDATE families SET version=version+1000000');
console.log('Done.');
process.exit(0);
