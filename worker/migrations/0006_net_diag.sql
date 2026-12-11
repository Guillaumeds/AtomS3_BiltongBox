-- weak-Wi-Fi diagnostics sent by the box (firmware/biltong_net.h): why it last restarted (esp_reset_reason:
-- 1 power-on, 3 software, 4 crash, 6 task watchdog, 9 brownout), internal memory now / lowest since boot / largest
-- free block, cloud posts that worked / failed since boot, how long the last post took, Wi-Fi drops since boot
ALTER TABLE readings ADD COLUMN rst INTEGER;
ALTER TABLE readings ADD COLUMN heap INTEGER;
ALTER TABLE readings ADD COLUMN heap_min INTEGER;
ALTER TABLE readings ADD COLUMN heap_blk INTEGER;
ALTER TABLE readings ADD COLUMN net_ok INTEGER;
ALTER TABLE readings ADD COLUMN net_fail INTEGER;
ALTER TABLE readings ADD COLUMN post_ms INTEGER;
ALTER TABLE readings ADD COLUMN wdrop INTEGER;
