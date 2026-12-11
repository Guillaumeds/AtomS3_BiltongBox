# Control plan: hold target humidity, lowest temperature, most even box

Settings the user gives on the website (new session): **day RH target, night RH target, maximum temperature,
heater maximum (default 90 %), fan 1 minimum, fan 2 minimum.** No temperature targets. Both fans always run, never
below their minimums. First run: 60 % day, 50 % night.

Implemented: firmware `control_step` (plan=2 branch), Worker `planAt`/`planLine` (mode `rh`), migration 0002.

Research behind this: `research_notes/Humidity control full papers/` (five notes; each lists the documents read in
full). Tags: [S] = from a document read in full, [C] = our own calculation (code in `cabinet_physics_code/`),
[E] = estimate, to be checked against this run's data.

## 1. What the physics says about this box

All 7 holes are Ø120 mm (fan 1 has its own Ø40 mm hole), so the fans run close to their free-air flow. [C]

| | Value | Tag |
|---|---|---|
| Chamber airflow, fan 2 at 20 % / 50 % / 100 % | ~36 / 85 / 169 m³/h (live site showed 34 m³/h at 20 %) | [C] |
| Fan 1 (40 mm) adds | ~+10 % flow at fan-2 minimum, ~0 at full speed | [C] |
| Air renewed every | 3–18 s: inside humidity follows AH_in = AH_amb + E/Q almost instantly | [C] |
| Cabinet heat loss UA | ~7.5 W/K, glass doors are 35 % of it | [C] |
| Temperature rise at 120 W | 8.5 K at 20 m³/h, 3 K at 100, 1.3 K at 250 | [C] |
| Heater → RH | about −0.15 %RH per W, settles in ~5 min (trays) with a 20–30 min tail (walls) | [C] |
| Fan up, heater fixed | RH goes **up** (box cools) unless the meat is very wet (E ≳ 30 g/h) | [C] |
| Spread between sensors | ~1–3 K (4–10 %RH) at minimum fans, ~1 K (3.5 %RH) at full fan 2 | [E] |
| Buoyancy dominates | below ~90 m³/h (heater plume, cold glass) | [C] |
| Drying rate, 2 kg | ~24 g/h/kg first 12 h, 13 next 12 h, 6 on day 2, ~1 after: most water leaves on day 1 | [S Jones 2017, rates C] |

Consequences:

1. **The heater is the humidity actuator.** It acts in minutes with a reliable sign. The fans are not: their effect
   on RH changes sign with the drying rate. [C; matches the livestock-house rule: ventilation removes moisture,
   heat holds temperature, S Purdue AE-96, MSU E-1760]
2. **More airflow = lower temperature for the target and a more even box,** but the temperature gain is small
   (0.4–4 K from minimum to full fans) and it costs 2–3× the heat. The limit is the 120 W heater. [C]
   So the best point is **the highest airflow the heater can sustain**, which also gives the most even box. [C, matches
   control-structure note]
3. **Ambient limits:** humid and cold ambient (e.g. 10 °C/80 %) can need more than 120 W even at minimum fans.
   Dry ambient (e.g. 25 °C/50 %) gives a box below target even unheated at minimum fans. Nothing can humidify:
   the box reports it. [C]
4. Late in the run the meat gives off little water, so the same RH needs less heat and the fans can run faster.

## 2. Controller (firmware, every 10 s)

Structure: **mid-ranging** (valve-position control) [S Skogestad 2023 §3.8; Hägglund 2021]. A fast loop holds RH with
the heater; a slow loop moves the fans so the heater sits at a chosen working level. This is the user's idea (push the
fans up while the temperature comes down), made continuous.

**Loop 1, RH → heater (fast).**
- PI on the inside-average RH error → heater power 0–100 %.
- Tuning from the box's own numbers with SIMC [S Skogestad 2003]: plant gain k ≈ −0.15 %RH/W, τ ≈ 5 min, delay ~1 min,
  τc = 5 min → Kc ≈ 6 %duty per %RH, τI ≈ 5 min. To be retuned from the run.
- Heater power is time-proportioned on the relay: **6 min period**, on and off times ≥ 30 s (≤ 240 switches/day; relay
  life is discussed in research_notes/Heat and airflow humidity model/heater_relay.md).
- Anti-windup by back-calculation [S Åström & Murray]. Hard cut at max temperature (min-selector, takes priority).
- Feedforward from ambient (P_req from the heat/moisture balance × 0.8) is **left out of run 1**: the integral term
  carries the load, and the run's data will give the gain to build it [S Skogestad: feedforward with a gain off by more
  than 2× is worse than none].

**Loop 2, fans ← heater duty (slow, every 15 min).**
- Target: heater duty about **60 %** (headroom for night cooling and disturbances).
- Duty < 45 % for 15 min → fan 2 **+5 %** (more flow, lower temperature, more even).
- Duty > 80 % for 15 min, or the heater pinned at 100 % → fan 2 **−5 %**, down to its minimum.
- Dead band in between: no change. That avoids the stick-slip cycling the sources warn about. [S Skogestad, Hägglund]
- Fan 2 changes only one step per 15 min, so loop 1 settles (≥4× slower) in between. [S Skogestad: separation 4–10×]

**Fan split (fan 1).** Fan 1 hardly changes the flow, so it is used only to shape the flow at the back. Most of the
time it sits at its minimum. Every 6 h there is a **90 min block at fan 1 = 100 %**, and the sensor spread is compared
with the 90 min before it. This gives about 24 paired trials in 6 days for the analysis. [S step-and-compare;
continuous extremum seeking would need weeks: Dewasme 2025]

**Status reported to the site:** `ok` · `humid ambient: heater at max` · `dry ambient: below target with heater off`
· `max temperature`.

**Day/night:** only the RH target changes, ramped at ≤ 5 %RH per hour so the loops don't jump.

## 3. Logged every minute (for the next model)

Already logged: all sensors, fan speeds and rpm, heater. Added: heater duty %, relay switch count, loop-2 fan
target, fan-1 trial flag, controller status, RH target in force. The site computes per minute: airflow estimate,
drying rate E = Q·(AH_in − AH_amb), T and AH spread. The meat is weighed once a day and entered in the diary.

## 4. After the run

From the log: fit UA, the real airflow per fan setting, the heater → RH gain and time constants, and the drying
curve E(t) checked against the weights. Then the spread as a function of airflow, fan-1 trials and ambient.
Retune loop 1 and loop 2, choose the fan-1 policy, then decide on the next steps (MOSFET heater, model-based
feedforward).

## 5. Sources and limits

- Read in full and used: Körner 2003, De Zwart 1996 and Vanthoor 2011 (Wageningen theses); livestock ventilation
  bulletins (Purdue AE-96, MSU E-1760, Minnesota, Mississippi P2749); Skogestad 2003/2023, Reyes-Lúa & Skogestad 2020,
  Hägglund 2021, Gayadeen & Heath 2009, Åström & Murray, ASHRAE G36; Jones 2017 and Cherono 2014 (biltong theses),
  Karolenko 2020, Gavai 2022 (food safety at 55 % RH, 24 °C); Vaisala humidity formulas; Cybenetics RS120 fan tests.
- **Not settled by any source:** sensor-spread values, the cold-glass effect, the effect of the fan split, controller
  accuracy for this kind of enclosure. This run measures them.
- Food safety [S]: water activity ≤ 0.85 (USDA FSIS jerky guideline). 3–4 % vinegar in the marinade gave a > 5-log
  Salmonella reduction at 24 °C/55 % RH in 6–8 days (Karolenko 2020); 2 % did not. No minimum drying temperature applies.

## 6. Findings, run 1 (5–11 Dec 2026)

Learned from the data (Claude's checks, 7 Dec); the hourly diary entries hold the details.

- **The RH spread is a temperature spread.** RH spread = 2.47 × (t_front − t_back) + 3.7 % (R² 0.92, 155 blocks
  of 20 min). Water in the air is even across the sensors (within ~0.2 g/m³). The sensors are front = LOW, over the
  heated floor, and back = HIGH, so this is bottom-to-top layering, plus the cold glass at the top front.
- **The layering scales with floor heat.** 7 Dec 07:45–08:02: heater off → spread 18 → 8 % in 8 min (RH rises to
  61 %); full heat again → the bottom climbs 22.7 → 28.6 °C in 7 min, spread back to 21 %. The trade-off is little
  heat with ~9 % spread at RH ~60 %, or full heat with RH ~55 % at ~17–20 % spread.
- **Two flow states.** On the night of 6 Dec (02:30–07:00) the box sat in a mixed state at 95 % steady heat: the
  bottom (23.2 °C) was below the middle (25.0), spread 2.4–3.5 % for 5 h. It began right after a short heater-off.
  Re-creating that (heater off 6 min, fans 100/70) on 7 Dec failed. Things changed since then: watched row re-hung
  6 Dec 11:22, oven trays back on the heated trays 6 Dec 18:26. The geometry over the floor may matter most.
- **Fans in the stratified state:** 100/100 → 15–17 %, 100/70 → 18–20 %, 60/70 → 25 % (bottom 29.4 °C). Low fan 1
  with strong heat is the worst case. The fan learner must not explore low fan 1 while heat demand is high.
- **Physics target:** with room air at ~10.7–11 g/m³ and the meat adding ~1 g/m³, 50 % needs an average of ~25.5–26 °C,
  above the 25 °C cap. So 50 % is reachable only at the cap, and only if the box is mixed.
- **Wi-Fi:** the RSSI is −88 to −94 dBm, with gaps of 6–31 min. OTA downloads block the ESPHome loop, so the firmware
  now turns the heater off before an update. A Wi-Fi extender near the box would help.

### Mixing fan (7 Dec 10:15)

- Spare 120 mm fan on the floor, in the middle, on bolts about 3 cm up, tilted about 5° toward the glass, at about half speed, on relay 2 (fw .132, plan key `mx=`, param `mix`; failsafe ON).
- First 15 min with the bottom sensor missing: mid and top sit 0.5–1.4 °C and 1.3–3.5 % RH apart. Before the fan they were about 2 °C and 6 % apart.
- Literature: large-space destratification usually blows downward. Upward also works, but needs more air speed. The air has to reach the floor (0.2–0.5 m/s) or only the middle layers mix. Our fan sits on the floor, so the floor layer is what it lifts.
- Guard: when any inside sensor is missing, the cascade aims 2 °C lower (the bottom over the floor is unwatched; measured: all-three avg 24.7 vs mid+top 22.9).
- **A/B, 7 Dec 11:44–11:53 (same 22.75 °C target, bottom sensor missing):** middle–top gap with the fan ON 1.0 °C / 2.7 % RH, heater 50–75 %. Fan OFF: 2.5–2.8 °C / 7.3–7.9 % RH within 5 min, heater 65–83 %. The mixing fan cuts the layering to about a third and needs less heat. Keep it on (`mix` 1).
- **With all three sensors, 7 Dec 12:13–12:26 (fan on, average climbing 22.5 → 24.8 °C):** bottom / mid / top 25.4 / 24.9 / 24.0 °C at the cap, RH 52.8 / 56.4 / 58.4 %, spread 5–5.6 % (17–20 % before the fan at the same average). The bottom is no longer the hot layer, so the 30 °C single-sensor limit and tsoft no longer bind. What limits RH now is only the 25 °C average cap: about 55–56 % at 24.8 °C with room air at 18 °C / 72 %; 50 % would need about 26 °C.

### Temperature sweep (owner's request, 7 Dec, full fans, mixing fan on)

| Step | Avg °C | RH % | Heater % | Spread % | Bottom/mid/top °C | Water in air g/m³ |
|---|---|---|---|---|---|---|
| 25 | 24.9 | 54.9 | about 70 | about 7 | 25.9/24.9/23.9 | 12.7 |
| 26 | 25.8 | 53.5 | about 93 (when on) | 6.4 | 26.7/25.8/24.9 | 13.1 |

- Room air 18.6–18.8 °C / 72 % throughout.
- RH falls only about 1.5 %/°C because the water in the box air rises with temperature: warmer meat gives off water faster, so some of the extra heat goes into drying speed, not lower RH.
- At full fans the heater is nearly maxed at about 26 °C. Higher averages need less airflow.
- 27 °C step: 26.8 °C, RH 51.6 %, heater about 99 %. This is the full-fan limit, so 28–30 °C can't be reached at full fans.

### Fan sweep (7 Dec evening, heater pushed to 100 % or the 30.2 °C cap)

| Fans f1/f2 % | rpm | Avg °C | RH % | Heater % | Spread % | Bottom/mid/top °C | Inside − outside water g/m³ | Water removed (relative) |
|---|---|---|---|---|---|---|---|---|
| 100/80 | about 4950/1700 | 27.2 | 50.1 | 100 | 5.5 | – | – | – |
| 80/80 | 4041/1681 | 28.0 | 48.9 | 100 | 5.2 | 28.7/28.1/27.2 | 1.48 | 1.20 |
| 60/60 | 3096/1261 | 29.2 | 47.1 | 100 | 4.9 | 29.8/29.4/28.4 | 1.67 | 1.04 |
| 40/40 | 2005/837 | 29.9 (at the cap) | 46.6 | 94 | 4.9 | 30.4/30.2/29.1 | 2.03 | 0.82 |

Water removed (relative) = rpm as a fraction of full (4950) × the inside − outside water difference. Room air was about 20 °C / 68 %.

- Halving the airflow lowers RH by only about 3.5 % and warms the box by about 2 °C at the same heater power. It also cuts the water removed by about a third, so drying slows.
- The spread stays about 5 % at every fan speed: the mixing fan sets the evenness, not the extraction fans.
- Fan power ∝ rpm³, but these fans use a few watts against a heater of hundreds of watts. The heater is the cost: slowing the fans saves almost nothing directly, and only helps by letting the same heat reach a lower RH.
- Inside the 25 °C cap, 50 % can't be reached in this room (54.9 % at full fans). Cheapest even 50 %: an average of about 27 °C at full fans (heater about 99 %). Fans 80/80 at about 26.5 °C gives roughly the same RH with less heat, but dries more slowly. Both need the owner to raise the cap above 25 °C.
- Fan 2 alone at 80 % (fan 1 at 100), at the 25 °C cap, 7 Dec night (room about 19 °C / 71 %): spread 4.9 → 4.1 % and bottom-to-top gap 1.3 → 1.0 °C. RH 55.4 → 55.2 % and heater 53 → 51 % were unchanged. Compared over an hour each (19:41–20:41 against 20:51–21:41). At full speed, fan 2 seems to pull warm floor air up one side; easing it evens the box at no RH cost. Kept.
- Fan 2 at 60 % (21:51–22:41): spread 4.1 → 3.6 %, gap 0.9 → 0.7 °C (bottom/mid/top 25.0/24.8/24.3). RH 55.0 %, heater 50 %, inside − outside water 0.93 g/m³. Fan 1's rpm rose 4960 → 5220 as fan 2 slowed, so the two fans share the plenum and fan 1 takes up part of the flow; the total extraction barely drops. Kept.
- Fan 2 at 40 % (22:51–23:41): spread unchanged at 3.6 %, but RH 55.0 → 55.3 % and inside − outside water 0.93 → 1.14 g/m³. Fan 1 can no longer make up the flow, so extraction falls. This is past the point of diminishing returns. Fan 2 at 60 % is the best setting at the cap.


### The ±0.1 °C hunt (8 Dec night, cloud inner loop at the 25 °C cap)
- The inside average swings about 0.2 °C peak to peak every 7–10 min. All three sensors move together, the room is steady, and heater duty leads each rise (about 62 % → 67 %).
- Neither halving the integral gain (tiu 600 → 1200) nor lowering the proportional gain (kpu 25 → 15) changed the amplitude. kpu 15 only shortened the period. This is not a gain problem; it is the box plus the 0.1 °C sensor steps (a quantized-PI limit cycle).
- The Worker's 600 s step in control.js only writes history and does not cause it.
- It is worth about ±0.2 % RH. Leave it: kpu 25, tiu 600.
- **Back fan (fan 1) at 80 % (8 Dec 04:46–05:40, fan 2 at 60 %):** spread 3.5 % vs 3.4 % at 100 %, RH 52.8 vs 52.9 %, dAH 0.97 both. The 40 mm back fan barely affects the RH or the evenness; keep it at 100 %.
- **Fan 2 at 80 % retested on the same night (8 Dec 05:42–06:05):** spread 3.8 % vs 3.4–3.5 % at 60 %, RH 52.9 % for both, more heat (68 vs 59–66 %). The earlier result was not drift: fan 2 at 60 % is the most even.
- **Cap trip as the room warms (8 Dec 06:39):** the room rose 18.3 → 18.7 °C, the box needed less heat, and the cloud PI's integral (tiu 600) unwound too slowly. The average sat at 24.93–24.99 for 8 minutes, then 25.03 tripped the cap. Answer: hy 0.25. Candidate fix: feedforward on the room temperature in the cloud inner loop.
- **Box freezes on weak Wi-Fi (8 Dec 07:20 and 07:30, also 6 Dec 13:19, 7 Dec 01:14, 05:45, 13:43):** gaps of about 250 s with no reboot, then ctrl 4 (stale sensors). `http_request.post` blocks the ESPHome loop, and the HTTP timeout is 180 s (set 4 Dec for weak Wi-Fi, RSSI about -90). During a stall the heater relay holds its last state: ON added +0.5 °C and tripped the cap; OFF cooled the box 1.2 °C, and the PI's recovery then overshot into a trip. Not dangerous (30 °C is far off), but it upsets the control. Fixes: a better Wi-Fi signal at the box, or a shorter timeout once OTA on that timeout is proven (a failed OTA would need a USB flash). Cloud PI after it: tiu 450 (600 unwinds too slowly when the room warms; 300 overshoots after a disturbance).
- **Room feedforward (kff, 8 Dec 08:41):** as the room warmed in the morning (18.4 → 19.1 °C), the cloud PI lagged the falling heat need and the average crept over the cap three times (06:39, 07:48, 08:04), whatever tiu was. The inner loop now adds kff × (target − room) to the duty, with the integral holding only the residual. From steady data, kff ≈ duty / lift ≈ 9 %/°C (about 10 earlier in the run, when the meat was wetter and evaporation took more heat).

### Owner's change: gentle drying (8 Dec 09:30)
- The meat was too hot and dry. New settings: RH target 67 %, t_cap 21 °C, mixing fan off, fans 40/30, hourly checks only.
- Right after the change, with the mixing fan off and the fans low, the spread rose from 3.0 % to 5.8–6.9 % within 5 min (bottom/mid/top 24.5/24.2/23.3 while cooling). This confirms the mixing fan is what keeps the box even.
- Case hardening (biltong guides): the outer layer dries faster than the inside with strong airflow on the surface, high heat or low RH. Slower air, cooler and more humid fixes it.
- **No heat makes the box even (8 Dec 10:00–10:10):** cooling with the heater off, the spread fell to 0.5 % with no mixing fan (bottom/mid/top 20.1/20.4/20.4). The layering comes from the heated floor.
- **Freeze with the heater on (8 Dec 10:11–10:18, 7 min):** the average rose 20.2 → 24.4 °C (bottom 25.9) during a stalled cloud post. At a 21 °C cap the heater is set to heat_max 10 (off), so a freeze can't leave it on.
- **Heater off is too wet (8 Dec 10:45–13:40):** with no heat the box followed the room down (16.4 °C / 76 %), RH rose to 73.6 % and dAH went slightly negative, so there was no drying. Even 67 % needs a small lift over the room: about 2.5 °C at 16.4 °C / 76 %, so about 20–25 % heat. Set heat_max 30, which bounds the heat and what a freeze can do.
- **Floor heat with no mixing fan (8 Dec 14:10–14:40, fans 40/30, heater 20 %):** bottom/mid/top 22.1/20.5/19.2 °C, RH 59.9/66.5/70.8 %, spread 11.1 %, the worst of the run. Test from 14:41: fan 2 at 60 %.
- **Fan 2 at 60 % does not break the floor layering (8 Dec 15:05–15:40):** spread 10.7 % vs 11.1 % at 30 %, same bottom/top temperatures, same heat. With the floor heated, only the mixing fan (or no heat) evens the box.
- **Handover (8 Dec ~16:15):** the owner set RH 70 % and stopped Claude's checks (the hourly scheduled task is paused, not deleted). Left running: cascade, t_cap 21, heat_max 30, fans 40/30, mixing fan off, kpu 25 / tiu 450 / kff 9 / hy 0.35 / kt 0.2.
- **Freezes and reboots, 8–11 Dec (weak Wi-Fi, RSSI about −88 dBm):** 163 gaps of 150 s or more between readings, most ending in a reboot. The cloud post (`http_request`, timeout 180 s) blocks the main loop and the heater relay keeps its state meanwhile. In 21 gaps the hottest sensor rose 1 °C or more; worst 19.1 → 24.0 °C in 245 s with the heater on (10 Dec 20:37). The first reading after a reboot often has no sensor values (ctrl 4, heater off). Fix to consider: a short timeout for the ingest post (OTA needs the long one), or heater OFF before each post.
- **Owner, 11 Dec ~09:00: chase 50 % RH, 25 °C maximum.** Set day_h/night_h 70 → 50, t_cap 21 → 25 (average; any sensor still ≤ 30), heat_max 30 → 95, session 6 → 10 days so it keeps driving the box past 11 Dec 11:55. Room 15.9 °C / 81 %, inside water about 11.9 g/m³: 50 % needs about 25.3 °C, so the cascade will sit at its 24.6 °C ceiling and RH should settle near 52 % until the meat gives off less water. Expect the floor layering again (mixing fan off). From 24.6 °C a freeze with the heater on can push the bottom sensor toward 30 °C.
- **Cloud post moved off the main loop (11 Dec):** the ingest POST now runs in its own FreeRTOS task (`firmware/biltong_net.h`): 15 s per network step instead of 180 s, retried every 15 s with the newest reading, reply applied on the main loop. Readings now carry restart reason, memory and link counters (`rst`, `heap*`, `net_*`, `post_ms`, `wdrop`) to find what still restarts the box. Worker: the cascade no longer starts its target from a reading without inside sensors (it began at 10 °C after the 09:46 stall).
- **Backlog for weak Wi-Fi (11 Dec, owner's request):** a reading that doesn't get through is kept on the box (56-byte record, 6 h ring in RAM that survives a software restart, not a power cut) and sent later with the live posts, 20 at a time, plus backlog-only posts every 2 s while any wait. Records leave the box only after the Worker answers 200. The Worker dates them `now - age` and inserts only where no reading is within 20 s. The live reading now also carries its age, so it is dated when taken.
- **Fan 2 fan standing still (owner, 11 Dec ~17:30):** the owner saw fan 2 not turning while `rpm2` read 630 at 30 %. The tach is wired to one fan of the daisy chain, so another fan in the chain had stopped unseen. The box had restarted at 16:56 (Wi-Fi update) with fan 2 off at boot, then went straight to 30 % from standstill. Corsair gives the RS120 a control range of 0 % or 20–100 % (Zero RPM mode below 20 %), and the session minimum was 17 %, with fan 2 dropping to 17–20 % in the firmware's fallback during Wi-Fi gaps. Done: fan 2 at 100 % for 2 min (17:35–17:37) to restart it; `fan2_min` 17 → 30 %; firmware: fan 2 on at boot, floor 25 %, fan guard (both fans 100 % for 6 s at boot, on switch-on, every 30 min and on a tach under 100 rpm; `fstall` in the readings).
