-- backlog on the box (firmware/biltong_net.h): readings waiting to be sent, and readings dropped because the ring
-- (6 h) was full, both as reported with each live reading
ALTER TABLE readings ADD COLUMN qn INTEGER;
ALTER TABLE readings ADD COLUMN qlost INTEGER;
