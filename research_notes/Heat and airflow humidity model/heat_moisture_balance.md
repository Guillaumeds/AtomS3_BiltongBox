# Heat and moisture balance of a small heated, ventilated biltong cabinet (steady state, dynamics, fans, drying-rate estimation)

Conventions. "[own]" = my own derivation or engineering estimate (not from a cited source). "[textbook]" = standard
handbook value from memory, no URL verified in this session. Only items with a link were actually seen in search
results; most were seen as abstracts/snippets, not full text. Numerical examples were computed with a short Python
script (Magnus saturation formula, ρ·cp = 1.2×1006 = 1207 J/m³K, L = 2.45 MJ/kg, UA = 7 W/K unless stated).

Notation: Q = volumetric extract flow (m³/s; 1 m³/h = 2.78e-4 m³/s), V = 0.18 m³, E = evaporation rate (kg/s or g/h),
AH = absolute humidity (g/m³ = vapour density), T_a/T_in ambient/inside temperature, RH_t target RH.

## 1. Moisture balance and evaporation rate from meat

### Takeaway
Steady inside humidity is AH_in = AH_amb + E/Q (exact for a well-mixed chamber, no condensation, no sorption). Biltong dries almost entirely in the
falling-rate (diffusion-limited) regime, with whole-load averages of roughly 5–8 g water per hour per kg of wet meat
(a few g/h/kg late in the run, perhaps 10–15 g/h/kg at the start); a constant-rate (wet-surface) formula over-predicts by ~3–5×
for hanging strips in near-still air and should be used only as an upper bound.

### Cited Findings
- Biltong drying in published studies is a short rising-rate period (~0.5 h) followed by a falling-rate period attributed mainly to diffusion; effective moisture diffusivity 4.56e-10 to 13.7e-10 m²/s, activation energy 41–59 kJ/mol (infrared-assisted hot-air drying of marinated beef at 40 °C, 1.5 m/s; best drying time 5.6 h in that very aggressive setup) — [PMC7889349](https://pmc.ncbi.nlm.nih.gov/articles/PMC7889349). Caveat: infrared/forced-air conditions, not a still-air cabinet.
- Whole-muscle biltong reached 50 % weight loss after 66 h and 65 % after 96 h (Jones 2017, as reported in a search summary of the UKZN thesis; I did not read the thesis) — [UKZN repository](https://researchspace.ukzn.ac.za/items/ed5a3ff7-31d3-4e24-90da-3d355e2c0204). Fatty topside took 118 h to dry (same summary).
- Arnaud et al. 2021 fitted a two-compartment model (approximating diffusion) to small tumbled beef pieces at 25–55 °C air, 30–40 % RH; two drying curves suffice to identify the parameters; moisture-content error < 0.1 kg/kg d.b., r² > 0.99 — [CIRAD record](https://publications.cirad.fr/une_notice.php?dk=606203) (DOI 10.1111/jfpe.13912; rate/diffusivity numbers not on the abstract page).
- Thicker strips dry slower and at lower rates; convective drying was slower than infrared (UKZN thesis summary) — [UKZN repository](https://researchspace.ukzn.ac.za/items/ed5a3ff7-31d3-4e24-90da-3d355e2c0204).
- Textbook framework: in the constant-rate period the surface sits at the air wet-bulb temperature and rate = h·A·ΔT/L is independent of solid; afterwards internal diffusion limits — [NZIFST drying notes](https://nzifst.org.nz/resources/unitoperations/drying5.htm); heat transfer coefficient depends on air velocity and flow direction, same source. Meat-specific: at ~1 m/s external resistance is significant and a constant-rate period may appear, at ≥2 m/s it generally does not (METU thesis on lean/minced meat, per search snippet) — [METU](https://open.metu.edu.tr/bitstream/handle/11511/22289/index.pdf).
- Saturation vapour pressure (Magnus, Alduchov & Eskridge): e_s = 610.94·exp(17.625·T/(T+243.04)) Pa, error < 0.4 % for −40…50 °C — [Lawrence 2005 via Miami calculator](https://bmcnoldy.earth.miami.edu/Humidity.html), [Vömel CIRES formulae](https://cires1.colorado.edu/~voemel/vp.html). AH_s = e_s/(461.5·T_K) (g/m³ ×1000).
- Greenhouse climate models use exactly this vapour balance: crop transpiration source, ventilation and condensation as sinks; latent heat of transpiration appears in the energy balance — see Vanthoor thesis, Wageningen 2011 (ch. 2, 8) [WUR edepot](https://edepot.wur.nl/170301) (only listed in search; equations not read by me) and [Bot / ISHS](https://www.ishs.org/ishs-article/245_52).

### Inferences
- [own] Evaporation law to implement (per surface, kg/s): E = f_dry(X)·A·h_m·(a_w·ρ_vs(T_s) − ρ_v,in), with ρ_vs from Magnus, a_w = surface water activity (≈0.95 fresh salted beef → ~0.85 late; textbook-range), T_s = meat surface temperature (between wet-bulb and T_in), h_m = h/(ρ·cp·Le^(2/3)) ≈ h/1090 m/s (Le≈0.85–0.9, Chilton–Colburn), f_dry = falling-rate factor ~1 → 0.1 as moisture ratio drops (or use Fickian/two-compartment form from Arnaud).
- [own] Geometry/coefficients: strip 20×25 mm cross-section ⇒ ~0.17 m²/kg exposed (≈180 m²/m³, density ~1050 kg/m³). In the cabinet the air speed in the chamber is tiny: 30 m³/h through a 0.76×0.34 m cross-section = 0.03 m/s, so h is natural/mixed convection ≈ 3–6 W/m²K, h_m ≈ 0.003–0.006 m/s (the common flat-plate form h≈5.7+3.9v [textbook, McAdams-type, unverified] applies only with real local air speed v).
- [own] Worked constant-rate upper bound: T_in 25 °C, 55 % RH (12.6 g/m³), surface a_w 0.95 at 25 °C (21.8 g/m³), h_m = 0.005 m/s ⇒ 9.2 g/m³×0.005×3600 = 166 g/h/m² ⇒ ×0.17 m²/kg ≈ 28 g/h/kg. This is 3–5× the observed averages, confirming diffusion control.
- [own] Observed average from Jones numbers: 0.5 kg water per kg fresh in 66 h ⇒ 7.6 g/h/kg (65 % loss in 96 h ⇒ 6.8 g/h/kg). For per-m²: ≈ 40–45 g/h/m². Planning range for the load: 1 kg → 3–12 g/h; 3 kg → 10–35 g/h, i.e. E ≈ 10–20 g/h typical mid-run for 2 kg; first 24 h highest, last 24 h perhaps 1–3 g/h/kg.
- [own] Temperature sensitivity: with Ea ≈ 40–59 kJ/mol the diffusive rate rises ≈ 1.8–2.2× per +10 K (exp(Ea/R·ΔT/T²)); the vapour-pressure driving force adds a further ~+7 %/K to the constant-rate part. Raising T from 18 to 25 °C therefore ≈ +30–45 % in E.
- [own] Air speed matters only in the surface-limited stage; once falling-rate, E depends mainly on T_s, surface a_w and the (a_w·ρ_vs − AH_in) deficit, so more airflow helps via lowering AH_in, not via h.

### Gaps
- No peer-reviewed g/h/kg measurements for biltong in a still-air cabinet at 15–30 °C were retrieved; numbers above are derived from average weight-loss timelines. Full texts of Arnaud 2021, Jones 2017 and the UKZN thesis not read.
- Surface a_w vs moisture trajectory for vinegar/salt-cured beef not found.

## 2. Heat balance, UA and evaporative cooling

### Takeaway
P = (ρ·cp·Q + UA)(T_in − T_a) + L·E. For this cabinet ρ·cp·Q ≈ 3.4 W/K per 10 m³/h and UA ≈ 5–9 W/K, so a 120 W heater gives ΔT up to ~7–10 K at 30 m³/h; evaporation consumes only ~5–15 W (L·E = 0.68 W per g/h).

### Cited Findings
- Greenhouse energy balances include ventilation sensible exchange, envelope conduction and latent heat of transpiration as separate terms — [WUR edepot](https://edepot.wur.nl/195238) (snippet-level). ASHRAE Fundamentals ch. 1 (psychrometrics) and ch. 16 (ventilation/infiltration) are the standard references for ρ·cp·Q and latent terms — [ASHRAE Handbook](https://handbook.ashrae.org/Handbooks/S16/IP/S16_Ch21/s16_ch21_ip.aspx) (this link is the fans chapter; chapter text not read).

### Inferences
- [own] Derivation: steady energy balance on air+contents control volume, all heater electricity (plus fan power, ~2–8 W in the airstream) becomes heat; sensible enthalpy leaves with extract air, conduction through shell, latent heat absorbed by evaporated water (water then leaves as vapour; vapour enthalpy is carried with the air, so the net is L·E on the sensible side).
- [own] UA estimate: shell ≈ 2.0 m² chamber + top box. Glass doors 0.52 m², single glass U_total ≈ 5–5.5 W/m²K (films dominate) ⇒ ≈ 2.7 W/K; wood panels (k ≈ 0.12–0.15 W/mK [textbook], 18 mm + films) U ≈ 2.5–3 ⇒ ≈ 1.5 m² × 2.7 ≈ 4 W/K. Total UA ≈ 6–9 W/K; use 7 W/K as default and fit it from data (UA ≈ (P−L·E)/ΔT − ρ·cp·Q at steady state). Leaks bypassing the fans add to the effective Q.
- [own] ρ·cp·Q: Q = 10/20/30/60/100 m³/h ⇒ 3.4/6.7/10/20/34 W/K. Compare UA=7 W/K: at Q≈ 21 m³/h ventilation and envelope losses are equal.
- [own] Evaporative cooling: L·E = 2.45e6 J/kg × E. 10 g/h = 6.8 W, 20 g/h = 13.6 W, 35 g/h (3 kg early) = 24 W. It lowers ΔT by (L·E)/(ρ·cp·Q+UA) ≈ 0.4–1.5 K typical, up to ~2 K early with a big load. Meat surface runs below air T by about (L·E_surface)/(h·A) ≈ 1–3 K in the surface-limited stage.
- [own] Heater control note: heater is on/off, so time-average P = duty×120 W; the balance is on the average, with ripple set by thermal mass (Section 5).

### Gaps
- UA is an estimate; no measured value for this cabinet; to be fitted from a dry run (no meat, E=0) at known Q.

## 3. Combined solution: RH_in(P,Q,T_a,RH_a,E), lowest temperature for a target RH, optimum airflow, unreachable detection

### Takeaway
Given E (kg/s), AH_in is fixed by Q alone and the minimum T_in for the target is the inverse-saturation of AH_in/RH_t, closed form via inverse Magnus; the required power then follows. Required power has an interior minimum in Q for fixed E (≈ 10–20 m³/h in the examples), so the optimal flow is low; above ~30 m³/h sensible loss grows faster than humidity gain.

### Cited Findings
- Magnus inverse is closed form: for vapour pressure e, T = 243.04·ln(e/610.94)/(17.625 − ln(e/610.94)) — derived from the formula in [Lawrence / Miami](https://bmcnoldy.earth.miami.edu/Humidity.html).

### Inferences
[own] Algorithm (all steps explicit):
1. AH_a = RH_a·AH_s(T_a). AH_in = AH_a + E/Q (g/m³ with E in g/s, Q in m³/s).
2. Required saturation humidity: AH_s,req = AH_in/RH_t. Convert to e_req = AH_s,req·461.5·T_K/1000 (iterate once, T_K≈ T_in guess) and T_req = inverse Magnus. (Equivalent: T_req = "dew point of AH_in with RH_t scaling".)
3. ΔT_req = T_req − T_a. Required power P_req = (ρ·cp·Q + UA)·ΔT_req + L·E.
4. Reachable iff P_req·(1/duty_max) ≤ P_max (120 W minus margin) AND T_req ≤ T_max (e.g. ≤ 30–35 °C product limit). If infeasible at this Q, step Q (fan PWM up lowers AH_in, down lowers heater load) – scan Q and take P_req(Q) minimum.
5. Hard floor: as Q→∞ AH_in→AH_a, so T_req → T_floor = invAH_s(AH_a/RH_t). Targets needing T below T_floor are impossible; any target below ≈RH where heater at P_max cannot reach T_floor is also impossible.
6. Coupling to E(T_in): E rises with T (+3–5 %/K at least); iterate: E ← E(T_req), recompute; converges in 2–3 passes since dE/dT·(L/G) ≪ 1 (G = ρ·cp·Q+UA).
7. Controller closed-loop form: measured RH_in > RH_t ⇒ need ΔT. The humidity gain from heat is dRH/dT ≈ −RH·(0.065) per K (≈ −3.5 %RH per K near 55 % RH) while evaporation increase partially offsets (E up ~+4–6 %/K ⇒ ΔAH_in = ΔE/Q).

Worked examples (UA 7 W/K, E fixed; T floor = Q→∞ limit; P in W, T_req in °C):

Example A: ambient 15 °C / 70 % (AH_a 8.96 g/m³), target 55 %. T_floor = 19.0 °C.
| E g/h | Q m³/h | AH_in | T_req | ΔT | P_req W |
|---|---|---|---|---|---|
| 10 | 10 | 9.96 | 20.8 | 5.8 | 67 |
| 10 | 20 | 9.46 | 19.95 | 4.95 | 75 |
| 10 | 30 | 9.29 | 19.65 | 4.65 | 86 |
| 10 | 60 | 9.13 | 19.3 | 4.3 | 124 (unreachable) |
| 20 | 10 | 10.96 | 22.5 | 7.5 | 91 |
| 20 | 20 | 9.96 | 20.8 | 5.8 | 94 |
| 20 | 30 | 9.63 | 20.25 | 5.25 | 103 |
| 20 | 60 | 9.29 | 19.65 | 4.65 | 140 (unreachable) |
Optimum Q (min power): E=10 g/h → Q≈9.4 m³/h, P≈67 W, T_in 20.9 °C; E=20 g/h → Q≈13 m³/h, P≈90 W, T_in 21.8 °C. Interpretation: lowest *temperature* keeps falling with Q (22.5 → 19.4 °C as Q goes 10→100) but at Q ≥ 60 m³/h the heater cannot supply it. Target 60 % RH instead: T_floor 17.6 °C; E=10, Q=20 needs 18.5 °C, 54 W.

Example B: ambient 22 °C / 60 % (AH_a 11.62), target 55 %. T_floor = 23.5 °C (the target is barely drier than ambient; AH_in excess dominates).
| E g/h | Q m³/h | T_req | ΔT | P_req W |
|---|---|---|---|---|
| 10 | 10 | 25.0 | 3.0 | 38 |
| 10 | 20 | 24.3 | 2.3 | 38 |
| 10 | 30 | 24.0 | 2.0 | 41 |
| 20 | 10 | 26.3 | 4.3 | 59 |
| 20 | 20 | 25.0 | 3.0 | 54 |
| 20 | 30 | 24.5 | 2.5 | 56 |
Optimum Q for E=20 g/h ≈ 19 m³/h, P≈54 W, T_in 25.0 °C. Easily reachable.

Further cases (E=20 g/h, Q=20 m³/h): ambient 10 °C/80 %, target 55 %: T_req 18.2 °C but P=125 W (borderline/unreachable; at Q=10, P=118 W; drop to E=10: 91–105 W OK). Ambient 25 °C/80 %, target 60 %: T_floor 30.2 °C, T_req 31.2 °C, P≈99 W – reachable but at high temperature; humid summer days are essentially "unreachable" at sensible temperatures (T_floor itself > 30 °C is the warning flag).

Takeaways: (i) the lowest-T solution is ≈ T_floor + (E/Q)-excess term: for Q=20 m³/h, E=20 g/h adds 1.0 g/m³ ⇒ ~+1.8 K over floor in Example A; (ii) heat costs ≈ 15–25 W per K of rise; (iii) unreachable when T_floor > T_max or P_req(Q_opt) > P_max·0.9; (iv) because all optima sit near 10–20 m³/h the 40 mm fan (≈10 m³/h max) alone or a low PWM on the 120s is the normal operating regime, and the full-speed 120 mm bank (≥ 40 m³/h realistically) is only for rapid moisture purge at start.

### Gaps
- E is treated as an exogenous input; its true dependence is the Section 1 law (identify from data). Condensation on glass doors (cold surface below dew point) is a moisture sink not modelled; check glass inside temperature ≈ T_a + 0.3–0.5·ΔT vs dew point.

## 4. Fan curves, PWM and estimating real Q from rpm and pressure drop

### Takeaway
Against a restrictive hole/vent path the three 120 mm fans operate near their stall/high-pressure end of the curve: flow is set mainly by the smallest orifice area. Flow is ≈ linear in rpm (affinity law) and the ΔP is ∝ rpm².

### Cited Findings
- Corsair RS MAX 120 spec: 16.5–72 CFM, 0.22–4.2 mmH2O; TechPowerUp: 72 CFM (122 m³/h), 4.2 mmH2O — [Corsair](https://www.corsair.com/eu/en/p/case-fans/co-9050171-ww/rs120-max-120mm-pwm-thick-fans-triple-pack-co-9050171-ww), [TechPowerUp](https://techpowerup.com/review/corsair-rs120-max-120-mm-fan). Cybenetics lab: 74.0 CFM (RS120 MAX), 69.2 CFM / 3.91 mmH2O (RS120 ARGB) — [Cybenetics](https://www.cybenetics.com/evaluations/fans/230/en/pdf/). The user's figure 72.8 CFM was not found verbatim; vendor ratings vary by model within ±5 %.
- Operating point is the intersection of fan curve and system curve; system resistance ΔP ∝ Q²; affinity laws: Q ∝ n, ΔP ∝ n² (only for the same operating point on the curve), operate right of the knee for stability — [EASA](https://easa.com/resources/trade_press/fan-laws-and-system-resistance-curves), [AMCA/ACHR](https://www.achrnews.com/articles/156925-amca-supplement-understanding-fan-curves), [DigiKey forum](https://forum.digikey.com/t/fan-system-curves/13300).

### Inferences
- [own] Orifice equation: ΔP = (ρ/2)(Q/(C_d·A))², C_d ≈ 0.6 sharp-edged hole (≈0.7–0.8 for grilles/rounded), series restrictions add as 1/A_eff² = Σ 1/(C_d·A_i)². Fan curve model: ΔP_fan = P_max·(s²−(Q/(N·Q_max))²·…) i.e. ΔP = P_max·s² − P_max·(Q/(N·Q_max))² with speed ratio s = rpm/rpm_max, N fans in parallel (flow adds at equal ΔP). Fan max: Q_max = 72.8 CFM = 123.7 m³/h = 0.0344 m³/s each; P_max = 4.15 mmH2O = 40.7 Pa. Parabola is crude (real curves have a dip), error ±15 %.
- [own] Vents: 2×120 mm round, 50 % free area ⇒ A=0.0113 m² total (assumed); contributes only ~1 Pa at 40 m³/h. The two holes in the board (unknown diameter) dominate. Operating point (3 fans, full speed), by hole diameter ×2 holes: 20 mm → 11 m³/h (ΔP 41 Pa); 30 mm → 25 m³/h; 40 mm → 43 m³/h (35 % of free-air 371 m³/h); 50 mm → 65; 60 mm → 87; 80 mm → 126 m³/h. The user's 30–45 % estimate corresponds to ~40–50 mm holes. Measure hole diameter and use the table/equation rather than the guess.
- [own] PWM scaling for 2×40 mm holes (43 m³/h at full): speed 0.7 → 30 m³/h, 0.5 → 22 m³/h, 0.3 → 13 m³/h; with 30 mm holes: 17.4 / 12.5 / 7.5 at 0.7/0.5/0.3. Flow is ≈ proportional to speed in this regime. Real fans stall/stop below ~20–30 % duty (min rpm of RS120 family is around 400–500 rpm; Corsair low-end 16.5 CFM suggests 23 % of max flow at minimum; wasn't verified for the exact fan). Use tach feedback: Q ≈ Q_op(rpm_ratio); calibrate K_sys = ΔP/Q² once with tracer (e.g. humidifying a known water mass) rather than rely on geometry.
- [own] Sensor-based Q estimate: Q = N_eff·Q_max·s·sqrt(1 − ΔP/(P_max·s²)) with ΔP from orifice; or empirical Q = k·rpm_total with k identified from a dry-run energy balance (Q = (P−UA·ΔT)/(ρ·cp·ΔT) when E=0, with UA from a no-fan test — poorly conditioned, ±30 %).
- [own] Leaks and the 40 mm fan: its ~10 m³/h at free air is cut by the same plenum pressure (small fans have max static ~10–20 Pa), likely 3–6 m³/h real. Back-flow through off fans (parallel unused fans) can reduce net Q; use backdraft dampers or count blocked fans out.

### Gaps
- Exact PWM-to-rpm curve of the fans, the real hole sizes and plenum geometry are not known; no sourced RS120 per-PWM flow data was found. Cybenetics PDF has per-speed curves that could be digitised.

## 5. Dynamics: time constants and waiting time

### Takeaway
Air exchange is fast (0.5–1 min); heater/air/trays/meat respond in ~10 min; wood walls dominate at ~30–45 min; humidity "steady state" takes ~ the thermal time plus meat-surface settling, so wait ~45–60 min after a heater/fan step before treating T and RH as steady, but 5 min suffices for the air-only humidity if T is held.

### Cited Findings
- Time constants follow from lumped capacitance; first-order systems reach 63 % at τ, 95 % at 3τ (standard control theory, no source needed). Time constant approach is used throughout greenhouse climate models (air, cover, canopy, soil as separate capacities) — [WUR edepot](https://edepot.wur.nl/170301).

### Inferences
- [own] Air exchange: τ_air = V/Q = 0.18 m³/Q ⇒ 65 s at 10 m³/h, 32 s at 20, 22 s at 30, 11 s at 60.
- [own] Capacities (estimates): air 0.18×1207 = 0.22 kJ/K; two steel trays 2×1.5 kg×500 = 1.5 kJ/K; 2 kg meat (cp ≈ 3.2–3.5 kJ/kgK) ≈ 7 kJ/K; plus heater pads; ⇒ fast mass ≈ 9 kJ/K. Wood: surface layer 2 m² × 10 mm × 600 kg/m³ × 1700 J/kgK = 20 kJ/K responding in tens of minutes (thermal penetration depth ≈ sqrt(α t) with α ≈ 1.5e-7 m²/s: 10 mm in ~11 min, full 18 mm in ~35 min); total ~25–40 kJ/K.
- [own] Overall conductance G = ρ·cp·Q + UA = 10.4–17 W/K at 10–30 m³/h ⇒ τ_fast = 9 kJ/K / 14 W/K ≈ 10 min; τ_with_wood = 30–40 kJ/K / 14 ≈ 35–45 min. Heater on/off ripple: with 120 W into 9 kJ/K, free rise 0.8 K/min, so hysteresis band ±0.5 K cycles in ~1–2 min.
- [own] Meat: strip 2 cm thick, internal thermal time r²/α ≈ (0.01 m)²/1.4e-7 ≈ 12 min; internal moisture diffusion time constant r²/(π²D) ≈ 1e-4/(9.9×(5–10)e-10) ≈ 4–7 h, which is why E changes slowly (hours) – treat E as quasi-constant per control cycle and update it by estimator hourly.
- [own] Wait rule: after a heater power or Q step, allow ≥ 2.3τ ≈ 60–90 min for T within 10 % of the final value in a cold-wood cabinet, ≈ 25 min if wood is already warm and the step is small; for RH use the model's dynamic form dAH/dt = (E + Q(AH_a−AH_in))/V and thermal ODE C·dT/dt = P − G(T−T_a) − L·E rather than waiting; the controller should only treat readings as steady when |dT/dt| < 0.1 K/10 min and |dRH/dt| < 0.5 %/10 min. Sorption in wood and the meat's own moisture buffering (hygroscopic) add a slow RH tail of ~1 h.
- [own] Discrete control: do not change fan PWM more often than ~ every 15–30 min; heater duty cycling fine at 1–2 min.

### Gaps
- No measured thermal mass or response of this cabinet; capacities are estimates (± 40 %). Fit from a step test.

## 6. Estimating drying rate from AH_in − AH_amb and Q: accuracy

### Takeaway
Yes, E = Q·(AH_in − AH_a) is physically exact in steady state, but with typical RH sensors and Q uncertainty a single reading is only ±30–50 %; integrated over hours and cross-checked against total weight loss it becomes a useful ±10–20 % estimate.

### Cited Findings
- Greenhouse humidity/transpiration estimates use the same ventilation-rate × humidity-difference flux balance — [WUR edepot](https://edepot.wur.nl/641817); [AGRIS humidity model for crop control](https://agris.fao.org/search/en/records/669f6a5b00eb85b7d72ccecb) (snippets only).

### Inferences
- [own] Sensitivity: ambient 15 °C/70 % (8.96 g/m³), inside 25 °C/55 % (12.6 g/m³): ΔAH = 3.7 g/m³. ±2 % RH sensor error (typical for SHT3x/DHT-class, ASSUMED) ⇒ ±0.46 g/m³ inside at 25 °C and ±0.26 g/m³ outside ⇒ combined ±0.53 g/m³ (14 %); at ±3 % RH ±0.79 (21 %). RH error shows up at both ends, but a calibrated pair (put both in same ambient, correct offset) cuts the common offset. ΔAH of 1 g/m³ at 20 m³/h gives 20 g/h – small ΔAH means large relative error.
- [own] Q uncertainty ±25–30 % (orifice/fan curve/leaks) dominates; the product gives E at ±35 % single-point. Averaging 1 h of 1-minute samples reduces random sensor noise but not bias/Q error.
- [own] Calibration trick: sum the estimated E over a day vs. ΔM from a load cell (or weighing); rescale a single factor k_Q. 50–60 % loss of 2 kg = 1.0–1.2 kg gives a 1000 g reference, much more precise than the sensor path.
- [own] Corrections: (a) transient term: E = Q(AH_in−AH_a) + V·dAH_in/dt (V=0.18 m³; dAH/dt of 0.5 g/m³ per 10 min ≈ 0.54 g/h – negligible vs E in steady state, matters after steps); (b) condensation on glass or sorption into wood subtract; (c) AH_a measured at the intake, not far-field; (d) for RH→AH use temperature at the RH sensor; (e) inside AH should be the average of 3 sensors (gradients of 5–10 % RH exist; use the extract-side sensors for the balance).
- [own] Use: the estimated E feeds Section 3's AH_in = AH_a + E/Q prediction (feed-forward), and E dropping below ~1–2 g/h/kg with weight loss ≥ 50 % can serve as an end-of-drying indicator.

### Gaps
- Actual sensor models/accuracy specs of the cabinet's T/RH sensors not provided; the ±2 % RH assumption should be replaced by the datasheet.
- No published accuracy study for the humidity-balance method in a drying cabinet was found.

## Source list of items consulted (all from searches in this session)
- https://pmc.ncbi.nlm.nih.gov/articles/PMC7889349 (infrared-assisted biltong thin-layer kinetics)
- https://publications.cirad.fr/une_notice.php?dk=606203 (Arnaud 2021 biltong drying model)
- https://researchspace.ukzn.ac.za/items/ed5a3ff7-31d3-4e24-90da-3d355e2c0204 (UKZN thesis)
- https://www.corsair.com/eu/en/p/case-fans/co-9050171-ww/rs120-max-120mm-pwm-thick-fans-triple-pack-co-9050171-ww ; https://techpowerup.com/review/corsair-rs120-max-120-mm-fan ; https://www.cybenetics.com/evaluations/fans/230/en/pdf/
- https://easa.com/resources/trade_press/fan-laws-and-system-resistance-curves ; https://forum.digikey.com/t/fan-system-curves/13300 ; https://www.achrnews.com/articles/156925-amca-supplement-understanding-fan-curves
- https://bmcnoldy.earth.miami.edu/Humidity.html ; https://cires1.colorado.edu/~voemel/vp.html
- https://nzifst.org.nz/resources/unitoperations/drying5.htm ; https://open.metu.edu.tr/bitstream/handle/11511/22289/index.pdf
- https://edepot.wur.nl/170301 (Vanthoor thesis), https://edepot.wur.nl/195238, https://edepot.wur.nl/641817, https://www.ishs.org/ishs-article/245_52, https://agris.fao.org/search/en/records/669f6a5b00eb85b7d72ccecb
