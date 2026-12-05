-- Controller tuning per session (JSON), editable while the session runs; sent to the box in the plan line.
ALTER TABLE sessions ADD COLUMN params TEXT;
ALTER TABLE readings ADD COLUMN h_ctl REAL;         -- the RH the PI loop holds (average, wettest, driest or middle)
