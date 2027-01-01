CREATE TABLE profiles (owner TEXT PRIMARY KEY, name TEXT NOT NULL, created INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE devices (owner TEXT PRIMARY KEY, pairing TEXT UNIQUE, until_ms INTEGER, credential TEXT UNIQUE, paired INTEGER, reports INTEGER DEFAULT 0 NOT NULL, photos INTEGER DEFAULT 0 NOT NULL);
--> statement-breakpoint
CREATE TABLE games (id TEXT PRIMARY KEY, owner TEXT NOT NULL, created INTEGER NOT NULL, fen TEXT NOT NULL, moves TEXT NOT NULL, clock TEXT NOT NULL, outcome TEXT NOT NULL, UNIQUE(owner,fen,moves,clock));
--> statement-breakpoint
CREATE INDEX game_list ON games(owner,created);
--> statement-breakpoint
CREATE TABLE corrections (id TEXT PRIMARY KEY, owner TEXT NOT NULL, created INTEGER NOT NULL, kind TEXT NOT NULL, mode TEXT NOT NULL, version TEXT NOT NULL, prior TEXT NOT NULL, corrected TEXT NOT NULL, image TEXT, expires INTEGER, reviewed INTEGER);
--> statement-breakpoint
CREATE INDEX correction_list ON corrections(owner,created);
--> statement-breakpoint
CREATE INDEX expiry ON corrections(expires);
--> statement-breakpoint
CREATE TABLE logins (username TEXT PRIMARY KEY, owner TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, verifier TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE sessions (ticket TEXT PRIMARY KEY, owner TEXT NOT NULL, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX login_expiry ON sessions(expires);
--> statement-breakpoint
CREATE TABLE attempts (id TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL);
