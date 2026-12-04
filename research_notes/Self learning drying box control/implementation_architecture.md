# Implementation architecture: self-learning climate control (ESPHome edge + Cloudflare Worker cloud)

## ESPHome capabilities (PID, autotune, persistence, custom code, timing)

### Takeaway
ESPHome's `pid` climate gives a usable on-device loop with relay autotune and runtime gain changes. It does not persist tuned gains, though. Learned parameters must live in `globals` with `restore_value` and should be written to flash rarely.

### Cited Findings
- **Autotune:** relay (Ziegler–Nichols style) autotune switches the output fully on and off and needs at least 3 oscillation cycles. The setpoint must be reachable from ambient. Parameters are `noiseband` (default 0.25), `positive_output` and `negative_output`. Results go to the log only and reset on reboot. — [ESPHome PID Climate](https://esphome.io/components/climate/pid/)
- **Runtime gain changes:** `climate.pid.set_control_parameters` changes kp, ki and kd at runtime, taking effect on the next cycle. The values are not persisted across reboots. — [ESPHome PID Climate](https://esphome.io/components/climate/pid/)
- **Anti-windup, smoothing, deadband and warm start:** `min_integral`/`max_integral` (default ±1) limit integral windup. `output_averaging_samples` and `derivative_averaging_samples` smooth the output and derivative. A deadband (`threshold_high`/`threshold_low` with kp/ki/kd multipliers) reduces actuator wear near the target. `starting_integral_term` primes the output after a reboot. — [ESPHome PID Climate](https://esphome.io/components/climate/pid/)
- **Persistence:** `globals` with `restore_value: yes` defaults to flash storage on ESP32. Flash survives power loss, but every save wears it, so it suits rarely changing values. `rtc` storage avoids wear but does not survive power loss. `update_interval` (default 1 s) sets how often a changed value is checked for saving, and values are also saved on shutdown. Strings are capped by `max_restore_data_length`, which is at most 254 characters. — [ESPHome Globals](https://esphome.io/components/globals/)

### Inferences
- **Do not use autotune on the RH loop.** Relay autotune forces full on/off oscillation, which conflicts with the heater's 2-minute minimum switch interval and with protecting meat RH targets. Run it at most once, on an empty box, for the temperature loop.
- **Rely on a time-proportioned heater instead.** Use a slow PWM window of 10 minutes or more on the relay, with on-time quantised to at least 2 minutes. RH control should come mainly from the fans, which are continuous PWM.
- **Store learned gains as `float` globals.** Give them `restore_value: yes` and a long `update_interval` (for example 1 h). Write them only when a new parameter set is accepted, which happens rarely. This keeps flash wear negligible.
- **Apply stored gains at boot.** Call `set_control_parameters` from an `on_boot` lambda so the gains restored from flash take effect.
- **Keep on-device adaptation in plain C++.** RLS for a 2–3 parameter first-order model, or extremum-seeking control (ESC) with a small dither, can run in a lambda or an external component. The ESP32-S3 has a single-precision FPU, so the cost per 1–60 s `interval` tick is trivial. This FPU point is from general knowledge and was not verified with a source in this session.

### Gaps
- I did not fetch documentation on the ESP32 NVS (`preferences`) wear-levelling write-cycle figures or on ESPHome's `preferences: flash_write_interval`. The globals page does not list that option.

## Split of responsibilities and prior art (edge + cloud learning thermostats)

### Takeaway
Open-source adaptive thermostats learn slowly from steady-state windows and keep a simple, robust inner loop. That pattern maps naturally onto a fast, safe device loop plus a cloud that fits models per session and pushes back a few parameters.

### Cited Findings
- **Better Thermostat:** offers several control modes: "AI Time Based" (the default), TPI, PID with beta auto-tuning, and MPC. Its MPC v2 uses a Kalman observer and a quadratic-program optimiser. It has a "Pause Learning" switch that freezes adaptation during disturbances. — [better_thermostat GitHub](https://github.com/KartoffelToby/better_thermostat)
- **SAT:** has no calibration run. It learns boiler behaviour while heating and only learns while the room is holding its target. It weights days so a single outlier has limited effect, fits seasonal coefficients over up to 180 days, and flags `curve_mismatch`. It caps burns per hour with a "Duty Cycles" setting, and its PWM state persists across restarts. — [SAT GitHub](https://github.com/Alexwijn/SAT)
- **Versatile Thermostat:** its Auto TPI learns Kint from temperature-rise windows and Kext as a weighted average once the room is stable near the setpoint. Its release notes warn that coefficients learned before may be wrong and prompt the user to start a new learning session. — [versatile_thermostat GitHub](https://github.com/jmcollin78/versatile_thermostat)

### Inferences
- **Device (every 1–10 s, always on):** read sensors and check their health; run the RH-from-fan PI loop and the heater time-proportioning; enforce safety interlocks; optionally run slow RLS on the gain from fan speed to drying.
- **Device fallback:** keep running on the last plan from the cloud (`/api/ingest`), stored in restored globals.
- **Cloud, per post:** return the plan line.
- **Cloud, per session or nightly cron:** fit a grey-box model from the D1 history, for example extending `worker/src/model.js` physics with least-squares fitting of leak, heater power and fan exchange coefficients.
- **Cloud, across sessions:** choose the next session's parameters with Bayesian optimisation or a simple bandit over a few knobs, such as fan minimum, RH-ramp slope and PI gains.
- **Push a parameter set only if it validates against held-out data.** Include a version number in the plan so the device can ignore stale or garbled plans.
- **Copy SAT's and Versatile Thermostat's gating.** Learn only in quasi-steady windows, pause learning during disturbances (door open, new load), and give the user a reset or new-learning control.

### Gaps
- I did not fetch documentation for Nest or Ecobee learning internals. I also did not find edge-cloud control papers in this session.

## System identification and optimisation in a Cloudflare Worker

### Takeaway
On the paid plan, a cron-triggered Worker has up to 15 minutes of CPU for hourly-or-slower schedules, which is ample for least-squares or Gaussian-process fits on a few thousand rows. The free plan's 10 ms is not enough for that work.

### Cited Findings
- **CPU time:** 10 ms per request or cron on the free plan. On paid, 5 minutes (default 30 s), and 15 minutes for crons with an interval of 1 hour or more. Time spent waiting on database queries does not count. — [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
- **Memory:** 128 MB per isolate. — [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
- **D1:** each database holds 10 GB on paid and 500 MB on free. The maximum query duration is 30 s, and each database processes queries one at a time. Large updates and deletes should be done in chunks of about 1,000 rows. — [D1 limits](https://developers.cloudflare.com/d1/platform/limits/)

### Inferences
- **Data volume is small.** At 60 s logging, a 7-day session is about 10k rows. A normal-equation fit or a small GP (n ≤ 500 aggregated points) in plain JS runs in milliseconds to seconds.
- **Keep the ingest path cheap.** Do heavy fitting in a `scheduled()` handler with an hourly cron, not in `/api/ingest`. Store results in a `models` table with `id`, `fitted_at`, `params` JSON, `fit_rmse`, `n_rows` and `accepted`.
- **Aggregate history.** Downsample to 5-minute rows for training, and keep the raw data only for recent sessions.

### Gaps
- I did not confirm which Cloudflare plan the project uses. The cron CPU limits above depend on it.

## Safety layer

### Takeaway
Safety must live entirely on the device and must not depend on the cloud or on learned parameters. Exploration is a bounded perturbation applied inside a hard envelope.

### Cited Findings
- **ESPHome hooks:** PID deadband and output averaging exist to limit actuator changes, and integral clamps limit windup. — [ESPHome PID Climate](https://esphome.io/components/climate/pid/)
- **Cycle caps:** SAT caps duty cycles per hour to protect equipment. — [SAT GitHub](https://github.com/Alexwijn/SAT)

### Inferences
- **Hard rules, in fixed YAML or C++ that is never set by the cloud:**
  - Heater off if any valid air temperature exceeds the user's maximum temperature or an absolute ceiling (for example 40 °C).
  - Heater off if all temperature sensors are invalid. A sensor counts as invalid when it is NaN, stuck for N minutes, out of range, or more than X °C from the median of the others.
  - A heater watchdog: if the heater has been on longer than T_max continuously, or the temperature does not rise as expected while it is on, turn it off and latch a fault.
  - A minimum 2-minute relay interval and a cap on cycles per hour.
  - A fan minimum floor that is always honoured.
- **Stale plans:** if no plan has arrived for more than 1 h, keep the last plan but clamp it to conservative defaults (fans at the user minimum, heater targeting the RH setpoint only). If the restored plan fails its CRC or version check, use the YAML defaults.
- **Bounded exploration:** dither amplitude is limited to a small fraction of the fan range (for example ±10 %) and only in steady state. Suspend exploration whenever RH error or temperature is outside a margin inside the user's limits. The cloud may only propose parameters within whitelisted ranges, and the device clamps them again.

### Gaps
- No authoritative source was fetched on SSR or mechanical relay cycle-life figures.

## Evaluation metrics and logging

### Takeaway
Log enough to score each session and to fit models: setpoints, actuator commands, all sensors, plan version, and periodic weight.

### Cited Findings
- **Learning windows:** SAT learns only during holding windows and weights days to limit outliers, which implies storing which windows are valid for learning. — [SAT GitHub](https://github.com/Alexwijn/SAT)

### Inferences
- **Per-minute row:** timestamp, the 4 temperature/RH pairs, heater state, fan 1 and 2 duty, plan version, RSSI, fault flags, and whether the device is running offline.
- **Per-session metrics:**
  - RH tracking: IAE and RMSE versus target.
  - Time over the temperature limit, which should be 0.
  - Spread: the maximum minus minimum RH and temperature across the three inside sensors, as a uniformity measure.
  - Heater energy: on-time × rated W, plus fan energy estimated from duty.
  - Relay cycles.
  - Weight-loss trajectory, giving the time to target loss (for example 50–60 %).
  - Offline fraction.
- **Optimiser cost:** a weighted sum, for example time-to-target + λ1·spread + λ2·energy + λ3·RH-error, with constraint violations as hard penalties.

### Gaps
- There is no sourced standard weighting for these metrics. Choose the weights from user preference.
