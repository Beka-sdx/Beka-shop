-- Run once, as the project database owner. Fail closed if the schema already exists.
BEGIN;
CREATE SCHEMA beka;
REVOKE ALL ON SCHEMA beka FROM PUBLIC;
CREATE TABLE beka.members (
 owner text PRIMARY KEY, code text NOT NULL UNIQUE, nickname text NOT NULL,
 joined bigint NOT NULL, paused integer NOT NULL DEFAULT 0 CHECK (paused IN (0,1))
);
CREATE INDEX members_joined ON beka.members(joined DESC);
CREATE TABLE beka.player_ids (
 owner text REFERENCES beka.members(owner), game integer, uid text NOT NULL,
 region text NOT NULL, updated bigint NOT NULL, PRIMARY KEY(owner,game)
);
CREATE TABLE beka.shop_settings (id text PRIMARY KEY, value text NOT NULL);
-- Historical guest orders need not have a corresponding member.
CREATE TABLE beka.orders (
 id text PRIMARY KEY, owner text NOT NULL, created bigint NOT NULL, game integer NOT NULL,
 uid text NOT NULL, region text NOT NULL, item text NOT NULL, price numeric(14,2) NOT NULL,
 status integer NOT NULL CHECK(status BETWEEN 0 AND 5), demo integer NOT NULL CHECK(demo IN (0,1)),
 provider_amount text, provider_company text
);
CREATE INDEX recent_orders ON beka.orders(created DESC);
CREATE INDEX owner_orders ON beka.orders(owner,created DESC);
CREATE TABLE beka.wepay_jobs (
 order_id text PRIMARY KEY REFERENCES beka.orders(id), dest_ref text UNIQUE NOT NULL,
 transaction_id text UNIQUE, state text NOT NULL, created bigint NOT NULL, modified bigint NOT NULL,
 code text NOT NULL, confirmed_by text NOT NULL
);
CREATE TABLE beka.beka_receipts (
 order_id text PRIMARY KEY REFERENCES beka.orders(id), trans_ref text UNIQUE NOT NULL,
 price numeric(14,2) NOT NULL, transferred bigint NOT NULL, verified bigint NOT NULL
);
CREATE TABLE beka.beka_checks (
 order_id text PRIMARY KEY REFERENCES beka.orders(id), attempts integer NOT NULL, last_try bigint NOT NULL
);
REVOKE ALL ON ALL TABLES IN SCHEMA beka FROM PUBLIC;
-- Generate a separate login for this Worker. Copy the single result to a password manager.
CREATE ROLE beka_runtime LOGIN NOINHERIT;
GRANT USAGE ON SCHEMA beka TO beka_runtime;
GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA beka TO beka_runtime;
GRANT DELETE ON beka.player_ids TO beka_runtime;
CREATE TEMP TABLE runtime_password ON COMMIT DROP AS SELECT replace(gen_random_uuid()::text,'-','') AS password;
DO $$
BEGIN
 EXECUTE format('ALTER ROLE beka_runtime PASSWORD %L', (SELECT password FROM runtime_password));
END $$;
SELECT password AS save_once_for_worker FROM runtime_password;
COMMIT;
