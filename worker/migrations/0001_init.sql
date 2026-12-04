-- One row per minute from the AtomS3. Inside sensors by position (see docs/wiring-guide.md):
--   front = inside front bottom right, against the glass; mid = middle; back = inside back top left.
CREATE TABLE readings (
  ts INTEGER NOT NULL PRIMARY KEY,           -- unix seconds (worker clock)
  session_id INTEGER,
  t_front REAL, h_front REAL, t_mid REAL, h_mid REAL, t_back REAL, h_back REAL,
  t_out REAL, h_out REAL, t_avg REAL, h_avg REAL,
  fan1 INTEGER, fan2 INTEGER, rpm1 INTEGER, rpm2 INTEGER,  -- % command and measured rpm
  heater INTEGER, humid INTEGER, drying INTEGER, manual INTEGER,
  t_min REAL, t_max REAL, h_min REAL, h_max REAL,
  rssi INTEGER, uptime_s INTEGER, fw TEXT
);
CREATE INDEX readings_session ON readings (session_id, ts);

CREATE TABLE sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'planned',   -- planned | active | done | cancelled
  start_ts INTEGER NOT NULL,
  days REAL NOT NULL,
  tz TEXT NOT NULL DEFAULT 'UTC',
  day_from TEXT NOT NULL DEFAULT '07:00',
  night_from TEXT NOT NULL DEFAULT '19:00',
  day_t_lo REAL NOT NULL, day_t_hi REAL NOT NULL, day_h REAL NOT NULL,
  night_t_lo REAL NOT NULL, night_t_hi REAL NOT NULL, night_h REAL NOT NULL,
  h_band REAL NOT NULL DEFAULT 3,
  meat TEXT, cut TEXT, weight_start_g REAL, weight_end_g REAL,
  recipe TEXT, notes TEXT, rating INTEGER,
  created_ts INTEGER NOT NULL, ended_ts INTEGER
);

-- Diary: prep, techniques, checks, results. Each entry can carry photos and videos (R2).
CREATE TABLE entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL,
  ts INTEGER NOT NULL,
  kind TEXT NOT NULL DEFAULT 'note',        -- prep | technique | check | weight | result | note
  title TEXT, body TEXT, weight_g REAL
);
CREATE INDEX entries_session ON entries (session_id, ts);

CREATE TABLE media (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entry_id INTEGER NOT NULL,
  key TEXT NOT NULL,                         -- R2 object key
  type TEXT NOT NULL,                        -- MIME type
  bytes INTEGER, created_ts INTEGER NOT NULL
);
CREATE INDEX media_entry ON media (entry_id);

-- Latest raw packet (all 8 ports, status text), for the live view.
CREATE TABLE live (id INTEGER PRIMARY KEY CHECK (id = 1), ts INTEGER, body TEXT);
