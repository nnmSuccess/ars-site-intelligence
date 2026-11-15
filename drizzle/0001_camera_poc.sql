ALTER TABLE events ADD COLUMN source_kind TEXT NOT NULL DEFAULT 'legacy';
--> statement-breakpoint
ALTER TABLE events ADD COLUMN ocr_text TEXT;
--> statement-breakpoint
ALTER TABLE events ADD COLUMN recognized_plate TEXT;
--> statement-breakpoint
ALTER TABLE events ADD COLUMN plate_edited INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE INDEX events_source_kind ON events(source_kind,occurred_at);
