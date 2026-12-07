-- cascade thermostat (algo 4): the temperature target the box was holding
ALTER TABLE readings ADD COLUMN t_set REAL;
