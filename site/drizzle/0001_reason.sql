ALTER TABLE corrections ADD COLUMN reason TEXT;
--> statement-breakpoint
ALTER TABLE corrections ADD COLUMN media TEXT;
--> statement-breakpoint
ALTER TABLE devices ADD COLUMN boardClip INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE devices ADD COLUMN uiClip INTEGER NOT NULL DEFAULT 0;
