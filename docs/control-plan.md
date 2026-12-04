# Control plan: lowest temperature for the target humidity, most even box

Research notes: `research_notes/Heat and airflow humidity model/` (heat and moisture balance, experiment design,
homogeneity, heater relay). [S] = sourced, [E] = engineering estimate or derivation, to be checked against the box's data.

## 1. The physics the controller works with

Moisture balance (steady state), drying rate E (g/h), extract airflow Q (m³/h):

    AH_in = AH_amb + E / Q                                  [S, standard mass balance]

Heat balance, heater power P (W), cabinet loss UA (W/K):

    P = (ρ·cp·Q + UA)·(T_in − T_amb) + L·E                  [S, standard]
    ρ·cp·Q ≈ 0.335 W/K per m³/h,  UA ≈ 5–9 W/K [E],  L·E ≈ 0.68 W per g/h

Required inside temperature for target RH_t: solve AH_sat(T_req)·RH_t = AH_in (Magnus).

- More airflow → lower AH_in → **lower required temperature**, but more heater power to hold it.
- As Q → ∞, T_req → **T_floor**, set by ambient AH / RH_t only. Target unreachable if T_floor > max temperature.
- With the 120 W heater there is a **maximum airflow the heater can sustain** at T_req. The lowest reachable
  temperature is at that airflow, not at maximum fan speed. [E]

Worked examples (E = 20 g/h, ~2 kg meat mid-run, target 55 % RH) [E]:

| Ambient | T_floor | Best point found | Notes |
|---|---|---|---|
| 15 °C / 70 % | 19.0 °C | ~13 m³/h, ~22 °C, ~90 W | 60 m³/h would need ~140 W: unreachable |
| 22 °C / 60 % | — | ~19 m³/h, ~25 °C, ~54 W | easy |
| 10 °C / 80 % | — | unreachable at 20 m³/h (125 W) | needs less airflow or a bigger heater |

The drying rate E falls over the session (≈7 g/h/kg average, 1–3 g/h/kg at the end [S, derived from biltong
weight-loss timelines]), so the same RH needs **less heat later**: the sweet spot moves during the run.

Measuring E: E = Q·(AH_in − AH_amb) + V·dAH/dt. Each reading is only good to about ±35 %, mostly because Q
is uncertain. Daily totals checked against the meat's weight loss are good to ±10–20 %. [E]

## 2. Evenness (homogeneity)

- At the box's real airflow (~15–65 m³/h) the **heater plume and the cold glass shape the flow as much as the fans do**.
  The Archimedes number (Ar), the ratio of buoyancy to fan-driven flow, is about 7–60. Fan-driven flow only
  takes over below Ar ≈ 0.1, around 400 m³/h, which the box can't reach. [E, thresholds S]
- Glass door: about 20 W of loss, and the glass surface sits about 5 K below the air → a cold, damp **front-low** zone. [E]
- RH spread is mostly temperature spread: at 75 % RH, 1 K ≈ 5 % RH. **Judge evenness by the temperature spread (σT) and
  the absolute-humidity spread (σAH)**, not by RH. [S: Vaisala, AH near uniform]
- Commercial climate chambers: uniformity ±1–2 °C, ±2.5–3 % RH (half-ranges). [S]
- More airflow → smaller temperature rise and smaller spread: ΔT = P/(ρ·cp·Q), with diminishing returns. [S]
- Fan split: the 40 mm back fan probably pulls mostly through the nearer hole. Its best share has to be **learned**. [E]

Spread cost used everywhere:

    J_spread = σT/1 °C + σAH/0.5 g·m⁻³        (σ = max − min over the 3 inside sensors, after offset calibration)

## 3. Heater switching (answer to "what is the 2 min thing")

The current firmware stops relay 1 coming back on within 2 min of switching off. The heater's 12 V supply draws
a **50–60 A pulse** for a few milliseconds each time it is switched on (Mean Well LRS-150-12 datasheet: 60 A cold start at
230 V) [S]. That is what wears and welds relay contacts [S: Omron]. The limiter in the supply only works when cold, so
quick re-switching is worse [S]. The 2 min figure itself has **no source**: it was a cautious choice.

Relay life is about 100 000 operations at its rated resistive load (closest datasheet, Hongfa HF32F) [S], fewer with
inrush [E]. Cycling every 2 min = ~0.4 years; every 10 min = ~2 years; hysteresis control (≤50 on/day) = 5+ years. [E]

Decision:
- **Software now:** the lockout is cut to **30 s** (it only stops chatter); heater control by hysteresis, so normally
  ≤ 30–50 switches a day. Log the switch count.
- **Hardware upgrade (recommended, ~£5):** keep the 12 V supply always on and **switch the pads' 12 V side with a
  logic-level MOSFET module** driven by a free AtomS3 pin. This allows proportional heating (PWM) with no wear.
  Relay 1 then only isolates the supply as a safety cut-off, together with the thermal cut-off.

## 4. Controller (what you set: target RH, max temperature, min fan 1, min fan 2)

1. **RH loop, via temperature:** a slow PI loop moves the inside **temperature setpoint** (between ambient + 0.5 °C and
   max temperature) to hold target RH. The heater follows that setpoint. This finds "the lowest temperature for
   target RH" at whatever airflow is running.
2. **Airflow:** total airflow and the fan-1/fan-2 split are the free choices. Phase A (below) explores them; later
   phases use the learned best point.
3. **Ambient-limited:** if RH is still too high at max temperature, increase airflow. If it is still too high, show
   "limited by ambient" (T_floor > max). If RH is too low at the fan minimums with the heater off, show "too dry: ambient".
4. Safety layer (unchanged, on the device): max-temperature cut-out, sensor plausibility checks, offline fallback.

## 5. Session 1: 6-day learning run

Your staircase idea, kept but made fit for model fitting. The staircase confounds every step with time
(the meat dries, day/night ambient), only moves one way, and only lands on the boundary [S: DOE literature].
Changes:

- RH is **always held by loop 1**. So every step answers "what temperature holds target RH at this airflow?",
  which is exactly the quantity wanted, and RH stays in spec throughout.
- Airflow steps go **up and down**, in a shuffled order, in day and night blocks.
- A **reference point** (e.g. fan 1 100 %, fan 2 30 %) is revisited every 6th step to measure the drift (meat drying,
  ambient).
- Dwell **60–90 min** per step: the last 25 min are averaged. Settled when RH slope < 0.3 %/10 min and T slope < 0.1 °C/10 min.
  [E, time constants: air < 1 min, heater/trays ~10 min, wood 35–45 min]
- Factors: total fan level (5 levels), fan-1 share (3 levels: low, mid, max) → 15 cells, each visited ≥ 3 times → ~60 dwells
  over 6 days, plus about 12 reference visits.
- Day 0 (first 6 h, **empty box, before meat**): step tests to measure UA and the time constants, the fan PWM→rpm curve,
  and the sensor offsets (all three sensors side by side for 1 h).

Logged per minute (already): all sensors, fans, rpm, heater. New: step id, temperature setpoint, RH loop state,
relay switch count. **Weigh the meat once a day** and enter it in the diary: this calibrates E.

## 6. After the run: the model and the "golden sweet spot"

Fit in the Worker (offline, from D1) [method S: grey-box identification]:
- Heat balance: UA, effective Q per fan PWM (one scale factor per fan), thermal time constant.
- Moisture: E(t) per session (drying curve), checked against the weights.
- Spread: J_spread as a smooth function of (Q, fan-1 share, heater duty, ΔT to ambient).

Sweet spot each minute = the minimum over (Q, share) of

    T_req(Q) + w_s·J_spread(Q, share)     subject to  P_req ≤ 120 W,  RH within ±3 %,  fans ≥ user minimums

It is recomputed as ambient and E change, then sent to the box as part of the existing one-line plan. Later sessions
refine it with a small search near the sweet spot (EVOP / safe Bayesian optimisation).

## 7. Measurements needed from you

1. Diameter of the two floor vents and the two board holes (the research assumed 120 mm floor, holes unknown).
2. Heater supply model (label photo).
3. Meat weight in at start and once a day.
4. Whether to fit the MOSFET (section 3).
