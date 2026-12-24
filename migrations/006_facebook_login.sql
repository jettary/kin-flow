-- People can sign in with Google or Facebook. Each identity is its own KinFlow account.
ALTER TABLE users
 ALTER COLUMN google_id DROP NOT NULL,
 ADD COLUMN facebook_id text UNIQUE,
 ADD CONSTRAINT users_identity CHECK (google_id IS NOT NULL OR facebook_id IS NOT NULL);
