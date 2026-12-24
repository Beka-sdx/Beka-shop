ALTER TABLE orders ADD COLUMN provider_amount TEXT;
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN provider_company TEXT;
--> statement-breakpoint
CREATE TABLE wepay_jobs (
 order_id TEXT PRIMARY KEY REFERENCES orders(id),
 dest_ref TEXT UNIQUE NOT NULL, transaction_id TEXT UNIQUE,
 state TEXT NOT NULL, created INTEGER NOT NULL, modified INTEGER NOT NULL,
 code TEXT NOT NULL, confirmed_by TEXT NOT NULL
);
