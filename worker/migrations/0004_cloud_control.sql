-- Cloud controller (worker/src/control.js): its state between readings, and whether the box followed it.
CREATE TABLE IF NOT EXISTS ctl_state (id INTEGER PRIMARY KEY, ts INTEGER, state TEXT);
ALTER TABLE readings ADD COLUMN cloud INTEGER;      -- 1 = the box applied a fresh cloud command this minute
