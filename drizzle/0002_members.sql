CREATE TABLE members (
  owner TEXT PRIMARY KEY NOT NULL,
  code TEXT NOT NULL UNIQUE,
  nickname TEXT NOT NULL,
  joined INTEGER NOT NULL,
  paused INTEGER NOT NULL DEFAULT 0 CHECK(paused IN (0,1))
);
--> statement-breakpoint
CREATE INDEX members_joined ON members(joined DESC);
--> statement-breakpoint
CREATE TABLE player_ids (
  owner TEXT NOT NULL REFERENCES members(owner),
  game INTEGER NOT NULL,
  uid TEXT NOT NULL,
  region TEXT NOT NULL,
  updated INTEGER NOT NULL,
  PRIMARY KEY(owner,game)
);
--> statement-breakpoint
CREATE INDEX recent_orders ON orders(created DESC);
