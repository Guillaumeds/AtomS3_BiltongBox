-- fan guard (firmware control_step): stall kicks since boot, reported with each live reading
ALTER TABLE readings ADD COLUMN fstall INTEGER;
