CREATE TABLE shop_settings (id TEXT PRIMARY KEY, value TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE orders (
  id TEXT PRIMARY KEY, owner TEXT NOT NULL, created INTEGER NOT NULL, game INTEGER NOT NULL, uid TEXT NOT NULL, region TEXT NOT NULL, item TEXT NOT NULL, price INTEGER NOT NULL, status INTEGER NOT NULL, demo INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX by_buyer ON orders(owner, created);
