# Operator runbook: Claude runs the drying sessions

The owner has put Claude in charge of the box during drying runs. A scheduled task starts a fresh Claude session
every 2 hours that follows this file. The owner can also open any session and ask how it's going; the same
steps answer that.

**Mission (owner, run 1, 5 Dec 2026): make relative humidity as even as possible through the whole box**, the
watched spot by the glass included, while the average holds the session's RH targets (50 % day and night since 7 Dec 05:00,
after the box sat at 60–65 % the night before; earlier 60 % day / 50 % night; the owner's, fixed for this run: thin cuts, the run is for data). RH is what matters: it sets how hard the air pulls
water from the meat. Temperature differences don't matter in themselves; they are only a means (RH spread here comes
from temperature spread, because the air's water content is nearly uniform). Everything else is Claude's to
experiment with: airflow, fan split, heater period and duty, loop tuning, firmware.

**Hard limits (never break):**
1. **Air always flows through the box: both fans always run, at or above their minimums** (session `fan1_min` 20 %,
   since fan 1 stalls at 12 %; `fan2_min` 30 %, raised from 17 % on 11 Dec after a fan 2 fan was seen standing still:
   the RS120s stop below 20 % (Zero RPM mode) and the firmware floor is 25 %). Fan 2's one-way flap doesn't work:
   if fan 1 ran with fan 2 stopped, it would pull air back in through fan 2's outlet instead of out of the box.
   Never lower the minimums below the speeds where the fans reliably turn; check `rpm1`/`rpm2` after any fan change.
   `rpm2` is one fan of the fan 2 chain only: the others can't be seen. The firmware's fan guard runs both fans at
   100 % for 6 s at boot, when a fan is switched on, every 30 min, and when a tach reads under 100 rpm for 10 s
   (`fstall` counts those since boot; above 0 means a fan stopped: tell the owner).
2. **Temperature never above 25 °C** (`t_cap` 25, hard cut in the firmware on the hottest inside sensor, not the average). Do not raise it; 30 °C is the
   absolute limit, and the owner wants 25.

**Long-term goal (owner):** over 3–4 batches, arrive at a finished controller that drives the fans and the heater from
the three sensors (and the room sensor) to give the most even RH. Every check: read the data, research when a question
comes up (read papers in full), decide, and change the algorithm or firmware if the evidence supports it. Keep what is
learned in `docs/control-plan.md` (findings per batch) so the next batch starts from it, not from zero.

If no session is active (`/api/sessions`: no status "active"), there is nothing to run: finish quietly without a
diary entry or notification.

Background: `docs/control-plan.md` (controller design and physics), `research_notes/Humidity control full papers/`.

## 1. Read the data (all public, no key)

```bash
curl -s https://box.briefbudget.com/api/live          # latest reading, plan, session, raw packet (params in raw.params)
curl -s https://box.briefbudget.com/api/sessions      # sessions; the active one has status "active"
curl -s https://box.briefbudget.com/api/sessions/ID   # session + diary entries (read the previous "ai" entries first!)
curl -s "https://box.briefbudget.com/api/export.csv?session=ID" -o s.csv   # every minute of the session
```

Reading columns: `t_/h_front|mid|back|out` (front = low near the heated trays, back = high against the back
panel, out = room), `h_target` (ramped target), `h_ctl` (RH the PI loop holds), `duty` (heater %, 6 min
periods), `f2_set` (fan 2 from the slow loop), `fan1`, `fan2` (% commands), `rpm1`, `rpm2`, `f1_trial` (fan 1 at
100 % block), `ctrl` (0 ok, 1 humid ambient: heater at limit, 2 dry ambient, 3 max temperature, 4 no sensors),
`relays` (heater switch-ons since boot), `uptime_s`, `fw`, `rssi`. Weak-Wi-Fi diagnostics (firmware after 11 Dec): `rst` (why the box last restarted: 1 power-on, 3 software, 4 crash, 6 task watchdog, 9 brownout), `heap`, `heap_min`, `heap_blk` (internal memory now, lowest since boot, largest free block, bytes), `net_ok`/`net_fail` (cloud posts since boot), `post_ms` (last post), `wdrop` (Wi-Fi drops since boot), `qn`/`qlost` (backlog waiting / dropped).

**Weak Wi-Fi (about −87 dBm at the box; the owner can't improve it):** the cloud post runs in its own task (`firmware/biltong_net.h`), 15 s per network step, retried every 15 s with the newest reading. A stalled connection no longer freezes the heater, fans or sensors; while the cloud is quiet the box runs its own loops. Readings that don't get through wait in a backlog on the box (6 h ring, kept through a software restart, lost on a power cut) and go up with later posts, 20 at a time, oldest first; the Worker dates each by its age and only fills minutes that are empty. `qn` is the backlog size, `qlost` readings dropped because the ring was full. So gaps fill in once the link is back; a gap that stays means a power cut or an outage over 6 h.

## 2. Analyse (each check, compare the last 2 h with the 2 h before and with the whole run)

- RH tracking: mean and RMS of `h_ctl − h_target`.
- **Humidity spread**: max − min of `h_front, h_mid, h_back` (mean, p90). **Temperature spread** likewise.
- Absolute humidity per sensor (Magnus; `worker/src/model.js absHum`): if AH is about equal everywhere, RH
  spread is caused by temperature spread, so even out temperature.
- Which sensor is hottest/driest, heater duty, fan levels, `ctrl` codes, fan 1 trials (spread during
  `f1_trial=1` vs the 90 min before), fan stalls (rpm ≈ 0 while commanded), data gaps (Wi-Fi), relay count rate.
- **Door openings are normal:** the owner opens the doors to feel the meat 3–5+ times a day (confirmed 5 Dec, e.g.
  around 21:00). They show as a sudden jump of temperature and RH toward the room on the sensors, the front one
  first. Find them in the data (RH or T step of a few % / °C within 1–2 min that recovers within ~10–15 min), list
  them in the entry, and leave out those minutes plus 15 min after when judging an experiment or a fan 1 trial.
  Don't ask the owner about them unless a jump doesn't recover.
- Weights in the diary (`kind: weight`) give the drying curve; compare with the water-removed estimate.
- **Worst spot (run 1):** the owner watches the top row against the front glass, probably the coolest and most
  humid place, with no sensor. Estimate it every check: AH = mean AH of the three inside sensors (AH is nearly
  uniform), T = `t_back` − 0.5…1 °C (cooler glass; refine from the data), RH = RH(T, AH). Report this estimate.
  Even humidity means bringing this spot toward the others. If another spot looks worse, tell the owner, who
  will move the watched row there. Read the diary for the owner's prep and recipe (session `recipe` field).
- The owner weighs the watched row every day at noon (7 pieces on 7 hooks of 7 g = 49 g; the owner reports scale readings with the plate zeroed, hooks included: subtract 49 g. Diary weights are meat only: start 1525 g at 11:55 on 5 Dec, 1245 g at 11:16 on 6 Dec).
- Owner's eye, 6 Dec noon: top level, middle and back rows slightly drier than the front row by the glass. Confirms
  the glass spot as the worst; ask the owner now and then whether the difference is shrinking.
- Later experiment (owner's idea): move the sensors to other positions for a few days each to map the box.

**Who runs the checks (since 7 Dec):** the scheduled task "Biltong box hourly check" (every hour at :41) fires into the owner's main
Claude Code session (the one with this repository attached and push rights), not into fresh sessions: fresh scheduled
sessions had no repository access and every push was refused. The owner has given full rights, permanently: push
firmware and Worker changes to `main` without asking.

**Owner's choice (7 Dec 09:15):** an EVEN box at 50 % (not 50 % with a big spread, not even at ~58 %). With heat
from the floor only, the two pull against each other (heat → 50 % but layering), so the physical fixes suggested to the
owner are: an inside 120 mm circulation fan at the top blowing down (PWM splitter on fan 1), oven trays raised off the
heated trays, a dehumidifier in the room. Ask whether any were done, and measure before/after when they are.

**The brain (owner, 7 Dec):** the Worker is the fast hands, Claude is the brain. Every minute the Worker (algo 4)
works out the temperature target (physics: inside water content -> temperature for 50 % RH, plus a learned trim) and
picks the fan combination (fan learner: Thompson sampling over fan 1 {60, 80, 100} x fan 2 {40, 55, 70, 85, 100},
held `dwell` min, scored on RH spread, memory in `/api/brain`, kept across batches); the box holds the temperature
with its 0.1 °C thermostat. Every hour Claude reads everything, refits the models on all the data, researches one new
idea, and changes the algorithm itself when the data says so. Be creative: don't repeat the same experiment path.
Run-1 facts the learner was seeded with: RH spread = 2.5 x (t_front - t_back) + 3.7 (R² 0.92). NB the sensors are
front = LOW (near the heated floor), back = HIGH: this is a bottom-to-top (stratification) difference, not front vs back.
The heated trays cover the whole floor (owner, 7 Dec), and the front is glass, the back wood: the cold glass makes the
top-front by the glass the coolest, wettest spot (owner's eye agrees), which no sensor sees yet (SHT45 planned there).
The bottom-top difference follows the fan combination (mixing), not the heater; best seen 100/70 (6.4 % mean spread), worst ~38/95 (21 %).

## 3. Act (small, one change at a time, explain it)

Change the controller through the session, no firmware build needed; the box applies it within a minute:

```bash
curl -s -X PATCH https://box.briefbudget.com/api/sessions/ID -H 'content-type: application/json' \
  -d '{"params":{"kc":6,"ti":300,"per":360,"lo":0.5,"hi":0.89,"step":5,"l2":15,"trial":1,"ctl":0}}'
```

| Param | Range | Default | Meaning |
|---|---|---|---|
| kc | 0.5–40 | 6 | PI gain, heater % per %RH |
| ti | 60–3600 s | 300 | PI integral time |
| per | 30–1800 s | 360 | heater time-proportioning period (relay switch-ons ≈ 86400/per a day) |
| sw | 5–60 s | 30 | shortest heater on/off piece, also the relay lockout after OFF (firmware ≥ the build after 2026.12.05.61) |
| lo, hi | 0.1–0.9, 0.2–1 | 0.5, 0.89 | fan 2 goes up when heater demand < lo × heater max, down when > hi × heater max |
| step | 1–20 % | 5 | fan 2 step |
| l2 | 5–120 min | 15 | fan loop interval |
| trial | 0/1 | 1 | fan 1 at 100 % for 90 min every 6 h |
| ctl | 0–3 | 0 | RH held: 0 average, 1 wettest sensor, 2 driest, 3 middle |
| algo | 0–4 | 0 | **who controls:** 0 the firmware's loops; 1–4 a cloud controller (`worker/src/control.js`): 1 `pi` (the firmware's loops run in the cloud), 2 `even` (heater PI + fan 2 hill-climbs on the RH spread), 3 `steady` (as 2, heater duty smoothed), 4 `cascade` (RH sets a temperature target `ct`; the box holds the inside average on it with an on/off thermostat, ON below `ct`, OFF at `ct + hy`, checked every 5 s; fans at their minimums; needs firmware ≥ 2026.12.07.106) |
| win | 10–180 min | 30 | algo 2/3: hill-climb window (fan 2 held, mean spread compared with the last window) |
| step2 | 2–20 % | 10 | algo 2/3: fan 2 step per window |
| tau | 1–60 min | 10 | algo 3: heater duty smoothing time constant |
| hy | 0.05–2 °C | 0.1 | algo 4: thermostat band on the box (owner's proven setting: 0.1 °C) |
| kt | 0.05–2 °C/%RH | 0.3 | algo 4: temperature target change per %RH of error (RH falls about 4 % per °C here) |
| tit | 120–7200 s | 1800 | algo 4: integral time of the RH → temperature loop |
| trate | 0.01–1 °C/min | 0.05 | algo 4: fastest the temperature target may move |
| tabs | 25–35 °C | 30 | hottest single sensor allowed (owner limit 30; raised only for owner-approved experiments; the box drops back to 30 if the cloud goes quiet) |
| mix | 0–1 | 1 | relay 2 mixing fan in the chamber (fitted 7 Dec 10:15: on the floor, middle, on bolts, tilted ~5° toward the glass, speed set by hand to about half). The box turns it ON if the cloud is quiet for 3 min |

**Cloud controller (algo ≥ 1).** Each reading (≈ 1/min) the Worker runs the chosen algorithm and sends
`cu= cf1= cf2=` (heater %, fan 1 %, fan 2 %) on the plan line. The box follows it while it is less than 3 min old,
and falls back to its own loops when the cloud goes quiet (Wi-Fi). The 25 °C cap on the hottest sensor, the fan
minimums and the heater period (`per`, `sw`) stay on the box. Readings show `cloud=1` while it is in charge;
`/api/live` → `control` shows the algorithm's state (e.g. the hill-climb history). The hill-climb can only move fan 2
between `fan2_min` and 100: lower `fan2_min` (not below 17) to give it room. **New or changed algorithms: edit
`worker/src/control.js`, add a test in `worker/src/model.test.js`, run `npm test`, push to main: live in ~2 min, no
firmware build, no box restart.** Prefer this over firmware changes.

**Firmware pushes restart the box** (about 1 min, heater and PI state are kept). A push that doesn't change the
firmware sources (`firmware/`, `tools/embed_ui.py`, `tools/make_manifest.py`) republishes the same version, so docs
and website pushes no longer restart it.

`params` replaces the whole object: always send every key you want to keep. Session fields that can also be
changed: `day_h`, `night_h`, `t_cap` (also set `day_t_hi` and `night_t_hi` to the same value), `heat_max`,
`fan1_min`, `fan2_min`.

Rules:
- Experiment: the owner wants the 6 days used to learn the box's dynamics. Make one change per check, so each
  2 h window tests one thing; the box responds in minutes, so 2 h is enough to judge most changes. Note how the meat
  gives off less water over the run, so compare like with like (similar ambient, day vs night) and re-test what
  worked early on later.
- Never: switch drying off, end the session, raise `t_cap` above 25 °C, drop fan minimums below fan 1 20 % /
  fan 2 30 %, or change the RH targets. Those are the owner's.
- Raising the fan minimums, `heat_max`, and every `params` value are Claude's to change.
- **Owner, 5 Dec: Claude has full autonomy** over firmware, algorithms and settings within the two hard limits.
  Out of the RH band for up to 2 h is acceptable (no mould risk in that time), so experiment freely.
  Relay wear is no concern for this run (a MOSFET will replace it in a few months).
- Owner's earlier experience: a thermostat switching at ±0.1 °C (very short, frequent heat pulses) with the fans
  near full speed gave low, stable RH. Worth testing: short `per` and `sw`, fan minimums raised.
- Firmware changes (`firmware/biltong-box.yaml`): free (owner's go-ahead), but each must build and be verified.
  Validate with `esphome config` (install the version pinned as `ESPHOME_VERSION` in the workflow), push to `main`
  (authorised by the owner for this purpose), and check that a new version appears in
  `https://guillaumeds.github.io/AtomS3_BiltongBox/firmware/manifest.json` and in `fw` of the next readings.
  The box updates itself within 5 minutes. If the build fails, fix it or revert at once.

## 4. Record (every check, even if nothing changed)

Post one diary entry on the active session; this is the memory between checks:

```bash
curl -s -X POST https://box.briefbudget.com/api/sessions/ID/entries -H 'content-type: application/json' \
  -d '{"kind":"ai","title":"Check 14:00 · RH spread 12 → 8 %","body":"..."}'
```

Body: numbers for the last 2 h (RH error, RH and T spread, duty, fans, ctrl), what changed since the last check
and whether it worked, the change made now (old → new) and why, what the next check should look at.
Plain words; the owner reads it on the phone.

If the owner's hands are needed (sensor dead, Wi-Fi gone > 30 min, door left open, heater stuck, box offline,
meat looks done), say so at the top of the entry and in the session's final message, which is pushed to the
owner's phone.
