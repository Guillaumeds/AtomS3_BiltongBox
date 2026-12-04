-- Humidity-only sessions (docs/control-plan.md): the user sets day/night RH, max temperature, heater cap and
-- fan minimums; the box finds the temperature and airflow itself.
ALTER TABLE sessions ADD COLUMN mode TEXT NOT NULL DEFAULT 'band';   -- band (old: T and RH bands) | rh
ALTER TABLE sessions ADD COLUMN t_cap REAL;                          -- max inside temperature, °C
ALTER TABLE sessions ADD COLUMN heat_max REAL;                       -- heater duty cap, %
ALTER TABLE sessions ADD COLUMN fan1_min REAL;                       -- %
ALTER TABLE sessions ADD COLUMN fan2_min REAL;                       -- %

-- Controller state logged with every reading.
ALTER TABLE readings ADD COLUMN rh_mode INTEGER;    -- 1 = humidity controller running
ALTER TABLE readings ADD COLUMN h_target REAL;      -- RH target in force (ramped)
ALTER TABLE readings ADD COLUMN duty REAL;          -- heater duty this 6 min period, %
ALTER TABLE readings ADD COLUMN relays INTEGER;     -- heater relay switch-ons since boot
ALTER TABLE readings ADD COLUMN f2_set REAL;        -- fan 2 level chosen by the slow loop, %
ALTER TABLE readings ADD COLUMN f1_trial INTEGER;   -- 1 = fan 1 at 100 % (split trial block)
ALTER TABLE readings ADD COLUMN ctrl INTEGER;       -- 0 ok, 1 humid ambient, 2 dry ambient, 3 max temperature, 4 no sensors
