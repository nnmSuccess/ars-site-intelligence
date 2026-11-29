CREATE TABLE vehicles (
  plate TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK(category IN ('Staff', 'Contractor', 'Delivery')),
  created_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE events (
  id TEXT PRIMARY KEY,
  camera_id TEXT NOT NULL,
  external_id TEXT NOT NULL,
  fingerprint TEXT NOT NULL UNIQUE,
  plate TEXT,
  direction TEXT NOT NULL CHECK(direction IN ('entry', 'exit')),
  occurred_at TEXT NOT NULL,
  received_at TEXT NOT NULL,
  confidence REAL NOT NULL CHECK(confidence BETWEEN 0 AND 1),
  vehicle_name TEXT,
  category TEXT,
  is_unknown INTEGER NOT NULL CHECK(is_unknown IN (0, 1)),
  is_simulated INTEGER NOT NULL CHECK(is_simulated IN (0, 1)),
  acknowledged_at TEXT,
  UNIQUE(camera_id, external_id)
);
--> statement-breakpoint
CREATE INDEX events_time_idx ON events(occurred_at DESC, id);
--> statement-breakpoint
CREATE INDEX events_plate_idx ON events(plate, occurred_at DESC);
--> statement-breakpoint
CREATE INDEX events_alert_idx ON events(is_unknown, acknowledged_at, occurred_at DESC);
