# Cabinet physics: hydraulics, heat and moisture balance, dynamics, stratification of the biltong box

Code: `cabinet_physics_code/` (model.py hydraulics + psychrometrics, comb.py heat/moisture balance and tables, dyn.py lumped dynamics, extra.py mass-transfer, Archimedes numbers). Run with `PYTHONPATH=. python3 comb.py`. All numbers below are printed output of these scripts.

## Documents read (honest status)

I could not meet "6 documents in full" to the letter. Several free textbook chapters (Incropera, Cengel, ASHRAE, Mujumdar, Idelchik) were not reachable or not found. The list below says exactly how much of each was read. Fetching was done with curl + pdftotext (text read locally) or WebFetch (a small model summarises the page; numbers from it are flagged).

| # | Document | URL | Read |
|---|---|---|---|
| 1 | Vaisala, "Humidity Conversion Formulas", B210973EN-F (Vaisala, ~2013), 12 pp | https://www.hatchability.com/Vaisala.pdf | Whole PDF text-extracted. Read in detail: sec 1 (RH definition), sec 2 (Wagner-Pruss Pws eq 3, constants, Table 1 simple fit), sec 6 (enthalpy eq 16), sec 7 (absolute humidity eq 17, C=2.16679 gK/J). Secs 3-5 (dew point, mixing ratio, wet bulb) only skimmed. |
| 2 | Cybenetics, Corsair RS120 MAX fan evaluation (Lab ID CR12000115, 2024), "Phi" test, ISO 5801 / AMCA 210 chamber | https://www.cybenetics.com/evaluations/fans/115/ | Full web report (via WebFetch, so numbers are a summariser's transcription; cross-checked: 100% = 2004 rpm, 74.01 CFM, 3.84 mmAq; ARGB variant numbers agree within ~2%). Full PQ tables at 20..100%, noise, uncertainty (airflow +-1.2%, pressure +-0.67 Pa). |
| 3 | Cybenetics, Corsair RS120 ARGB report (Lab ID CR12000230, 2026), PDF | https://www.cybenetics.com/evaluations/fans/230/en/pdf/ | Text-extracted; read headline table only (max 2119 rpm, 69.23 CFM, 3.91 mmAq, 37.9 dBA). Per-step PQ tables not used. |
| 4 | Sensirion, "SHT4x Datasheet", V7.3 | https://sensirion.com/media/documents/33FD6951/6A7C10A0/HT_DS_Datasheet_SHT4x_V7.3.pdf | Sec 2.1 (Table 1 RH), 2.2 (Table 2 T), footnotes, membrane sec. 25 pp text-extracted; remainder (I2C etc.) not read. Max RH accuracy is only in Fig 3 (graph; not numerically extracted). |
| 5 | Jaffer, "Natural Convection Heat Transfer From an Isothermal Plate", Thermo 2023 (arXiv 2201.02612) | https://arxiv.org/pdf/2201.02612 | Intro, sec 1.2-1.3, eq 2 (Churchill-Chu), mass-transfer analogy remark. Rest (26 pp) not read. |
| 6 | Infrared-assisted hot-air drying of marinated beef (biltong), PMC7889349 (open access; authors and year not recorded from the page text I extracted) | https://pmc.ncbi.nlm.nih.gov/articles/PMC7889349/ | Abstract, Methods 2.1-2.3, sec 3.3-3.5, Eq 1-5, Tables 2 and 5. Not every section read. |
| 7 | ISO 6946:2007 (iTeh preview sample, 12 pp) | https://cdn.standards.iteh.ai/samples/40968/eef030b005bd4146b90cddaf78c64f06/ISO-6946-2007.pdf | Sec 5.2 + Table 1 (surface resistances) only; rest of sample skimmed. |
| 8 | Wikipedia "Heat transfer coefficient" (secondary, summariser output) | https://en.wikipedia.org/wiki/Heat_transfer_coefficient | Correlation list only (Churchill-Chu, McAdams). Not relied on for numbers. |

Seen only as abstracts or snippets, NOT relied on: Springer s42853-021-00105-x (coupled heat/mass model for biltong, paywalled); Wikipedia "Orifice plate" (snippet: Cd typically 0.6-0.85); NASA Tech Brief 70-10062 (thick-plate orifice Cd; abstract-level, 1 page, no numbers); Cambridge "Flow through a sharp-edged orifice" (host not reachable from sandbox); Univ. Cape Town and USBR orifice pages (snippets); PMC8728507 (beef jerky, abstract). Not found/not read: Incropera or Cengel chapters, ASHRAE Fundamentals psychrometrics, Mujumdar Handbook, Idelchik, a convective mass-transfer coefficient for hanging meat at cm/s.

Values taken from my own engineering knowledge, not from a document I read (marked "ASSUMED" below): Cd = 0.62 for sharp 120 mm holes; wood k = 0.12 W/mK, rho 500, cp 1600; Lewis-analogy hm = h/(rho cp Le^(2/3)); Hilpert cylinder-crossflow Nu; 40 mm fan curve; tray, meat and leakage parameters; equilibrium moisture of beef.

---

## 1. Fan and vent hydraulics

### Takeaway
The vent holes are so large (7 holes of Ø120 mm) that the system resistance is only ~1-13 Pa. The three 120 mm fans therefore run far from their shut-off pressure, near free-air flow, but at the lowest speed the fans' own low shut-off pressure (2 Pa at 20% PWM) makes flow quite sensitive to Cd. The 40 mm fan on its single Ø40 mm hole adds ~3 m³/h at fan-2 minimum and under 1% at full speed; it cannot cause backflow through the 120 mm fans.

### Cited Findings
- 120 mm fan measured at 100% PWM: 2001-2007 rpm, 74.01 CFM free flow, 3.84 mmAq shut-off, 2.74 W; 20%: 426 rpm, 15.41 CFM, 0.20 mmAq, 0.28 W; 50%: 1007 rpm, 36.09 CFM, 0.99 mmAq; 70%: 1404-1424 rpm, 50.42 CFM, 1.90 mmAq. The PQ curves have a stall dip (pressure stays flat or rises with flow between ~25% and 60% of free flow), e.g. 100%: 31.10 CFM at 1.59 mmAq, 42.41 CFM at 1.72 — [Cybenetics RS120 MAX](https://www.cybenetics.com/evaluations/fans/115/)
- Test chamber per ISO 5801/AMCA 210; airflow uncertainty +-1.23%, pressure +-0.67 Pa (k=2) — same source. ARGB variant: 2119 rpm, 69.23 CFM, 3.91 mmAq — [Cybenetics ARGB](https://www.cybenetics.com/evaluations/fans/230/en/pdf/)
- Orifice law dP = rho/2 (Q/(Cd A))^2 and Cd typically 0.6-0.85 — only from snippets (Wikipedia, Cambridge), not read in full; Cd = 0.62 is ASSUMED.

### Model (inferences; scripts model.py)
Geometry: Ø120 hole A = 0.011310 m². Ø40 hole A = 0.001257 m². Air path in series: 2 floor holes (+ leakage 10 cm² parallel to floor holes) -> chamber -> 2 board holes -> plenum. Then two parallel exhaust branches from the plenum: fan 2 = 3 fans each behind its own Ø120 hole in the cabinet top; fan 1 = one 40 mm fan behind a single Ø40 hole in the plenum back wall. Plenum depression p is the unknown: inlet-path flow Q_in(p) = Q_fan2(p) + Q_fan1(p).

- Inlet loss: dP = 0.5 rho Q² (1/(Cd A_floor+leak)² + 1/(Cd A_board)²). At 100 m³/h that is 5.7 Pa. (floor 2.5 + board 2.5 + ..., see script.)
- Each 120 fan: P_fan(Q_i) = p + 0.5 rho (Q_i/(Cd A))². The measured 100% PQ curve was made monotone (stall dip removed) and scaled by affinity laws, Q ~ N, P ~ N². Check against the measured 50% curve: affinity predicts 37.2 CFM / 0.97 mmAq vs measured 36.09 / 0.99, i.e. +3% in Q, -2% in P (acceptable; real curves also shift with Reynolds number).
- The top Ø120 hole is only ~1 Pa at 100 m³/h and the fan inlet probably already includes a similar entry loss in the Cybenetics test, so counting it is slightly conservative.
- Fan 1 curve is ASSUMED (no datasheet read): quadratic P = 35 Pa (1 - (Q/9 m³/h)²) at 100%, scaled by affinity. Replace with the real curve when known.

Operating points (Cd = 0.62, leak 10 cm², ambient on both sides, one fan-1 at 100%). Q = airflow through the chamber (m³/h):

| fan 2 PWM | rpm | free-air 3 fans | Q fan 2 alone | plenum p (Pa) | Q fan1+fan2 | net gain from fan 1 | Q fan 2 alone if Cd=0.7 |
|---|---|---|---|---|---|---|---|
| 20% | 426 | 80 | 36 | 0.57 | 39 | +9.7% (+3.5 m³/h) | 41 |
| 30% | 615 | 116 | 52 | 1.19 | 55 | +5.9% | 59 |
| 40% | 822 | 155 | 69 | 2.13 | 72 | +3.6% | 78 |
| 50% | 1007 | 190 | 85 | 3.20 | 87 | +2.4% | 96 |
| 60% | 1217 | 229 | 103 | 4.67 | 104 | +1.4% | 116 |
| 70% | 1410 | 265 | 119 | 6.27 | 120 | +1.2% | 134 |
| 80% | 1610 | 303 | 136 | 8.17 | 137 | +1.0% | 153 |
| 90% | 1810 | 341 | 153 | 10.3 | 154 | +0.8% | 172 |
| 100% | 2004 | 377 | 169 | 12.7 | 170 | +0.7% | 191 |

Sensitivity at fan 2 = 50%: Cd 0.6 / 0.7 / 0.8 -> Q 82 / 96 / 109 m³/h (leak 10 cm²); leakage 0 -> 30 cm² adds only 3-4 m³/h. Cd is the main hydraulic uncertainty (+-15% in Q); measure it by timing smoke or with an anemometer at one hole.

Fan 1 alone (fan 2 powered off or the 120 fans stopped, 40 mm at 100%): total fan-1 flow 8.3 m³/h. If the stopped 120 fans are open paths (rotor blocks ~50% of the Ø120 hole, ASSUMED), 4.2 m³/h of that is backflow from the top box through the idle fans and only 4.1 m³/h comes through the chamber. If fan 2 is sealed, all 8.3 goes through the chamber. Fan 1 at 50% / 30% PWM: 2.0 / 1.2 m³/h through the chamber (with the open idle fans). So "fan 1 alone" gives ~2-8 m³/h, i.e. 1-4 air changes/h x 0.18 m³... it is useful only as a trim.

Interaction in the shared plenum: the plenum depression with fan 2 running is 0.6-13 Pa, while fan 1 can build ~35 Pa shut-off. It can therefore only add flow (parallel branches). Its net contribution falls from +3.5 m³/h at fan-2 minimum to +1 m³/h at full speed, because it raises plenum pressure slightly and so reduces fan-2 flow. Fan 2 never sees backflow: backflow needs p above its own shut-off (2 Pa at 20%), which would require Q_in > ~36 m³/h pulled by fan 1 alone — beyond its ~8 m³/h. The one real backflow case is a stopped fan 2 (above), which does not occur since fans always run at minimum. Minimum airflow with both fans at minimum ~39 m³/h (35-45 with Cd 0.62-0.7); that is the true floor for control, ~220 air changes per hour.

### Gaps
- Cd of the real holes (18 mm thick wood, edges unknown) not measured; no full-text orifice reference was read.
- 40 mm fan curve unknown (assumed).
- Chamber internal resistance (trays on blocks, meat) not included; at 0.04-0.2 m/s it is < 1 Pa.
- Fan curves at low PWM: PWM% -> rpm used the measured table; the real fan controller's minimum duty/rpm should be read from the Corsair spec.

---

## 2. Heat balance

### Takeaway
UA of the cabinet is ~7.5 W/K (single glass door is 35% of it). Ventilation conductance rho cp Q is 7-80 W/K for Q = 20-250 m³/h, so ventilation dominates above ~35 m³/h. Full 120 W gives a temperature rise of only 8.5 K at 20 m³/h and 3 K at 100 m³/h; evaporation of 5-30 g/h costs 3.4-20 W.

### Cited Findings
- Conventional surface resistances (horizontal heat flow): Rsi 0.13, Rse 0.04 m²K/W; upward flow Rsi 0.10, downward 0.17 — [ISO 6946:2007 sample, sec 5.2, Table 1](https://cdn.standards.iteh.ai/samples/40968/eef030b005bd4146b90cddaf78c64f06/ISO-6946-2007.pdf)
- Churchill-Chu: Nu = [0.825 + 0.387 Ra^(1/6) / (1+(0.492/Pr)^(9/16))^(8/27)]², 1 <= Ra <= 1e12, vertical isothermal plate (eq 2) — [Jaffer 2023](https://arxiv.org/pdf/2201.02612)
- Vaisala eq 16: h = T (1.01 + 0.00189 X) + 2.5 X (kJ/kg), shows sensible and latent parts — [Vaisala sec 6](https://www.hatchability.com/Vaisala.pdf)

### Inferences (comb.py)
- Areas: front glass 0.45 m² (+0.07 m² frame), wood 1.50 m² (back, sides, top, bottom). Wood k = 0.12 W/mK ASSUMED, 18 mm -> R = 0.15. U_wood = 1/(0.13+0.15+0.04) = 3.12; U_glass (single, thin) = 1/(0.13+0.04) = 5.88 W/m²K. UA = 1.50x3.12 + 0.45x5.88 + 0.07x3.12 = 7.5 W/K (k_wood 0.10-0.14 gives 7.1-7.9).
- Check of the inside film: Churchill-Chu on 0.68 m glass gives h_conv = 2.3-3.4 W/m²K for 3-12 K, plus radiation ~4.5, total ~7-8 = 1/0.13. Consistent with ISO.
- Glass surface sits 0.76 (T_in - T_amb) below the air (film share 0.13/0.17). At 12 K excess the glass is 9 K colder than the air: it is the dominant cold surface.
- Steady balance: P = (UA + rho cp Q) (T - Ta) + E h_fg (E h_fg = 3.4 W per 5 g/h; 10.1 W per 15; 20.3 W per 30).
- Temperature rise T - Ta (K) at heater duty 0.25 / 0.5 / 1 (no evaporation):

| Q m³/h | vent W/K | 0.25 (30 W) | 0.5 (60 W) | 1.0 (120 W) |
|---|---|---|---|---|
| 20 | 6.6 | 2.1 | 4.2 | 8.5 |
| 40 | 13.2 | 1.4 | 2.9 | 5.8 |
| 60 | 19.8 | 1.1 | 2.2 | 4.4 |
| 100 | 33.0 | 0.7 | 1.5 | 3.0 |
| 170 | 56.1 | 0.5 | 0.9 | 1.9 |
| 250 | 82.5 | 0.3 | 0.7 | 1.3 |

- Heater pads are on the floor trays and all incoming air passes over them, so the heater output is not a separate "wall" loss: nearly all of it ends up in the air stream or leaves through the walls.

### Gaps
- Wood properties, glass area/frame and door gasket leakage are assumed, not measured; best calibration is a steady dry run with heater on and meat out (UA = P/(T - Ta) at known Q).
- Radiation from hot trays to meat and glass (stainless emissivity unknown) is not modelled separately.

---

## 3. Moisture balance and evaporation

### Takeaway
With 36-250 m³/h of air the vapour balance AH_in = AH_amb + E/Q is quasi-steady within seconds (air-exchange time 3-18 s). The evaporation rate is set by the meat surface (convective mass transfer, ~4-9 mm/s at cm/s air speeds) while the surface stays wet, then by internal diffusion over hours to days. E of 5-30 g/h covers the plausible range.

### Cited Findings
- Vaisala eq 17: A = 2.16679 Pw / T (g/m³, Pw in Pa); Pws from eq 3 (Wagner-Pruss, coefficients C1..C6 = -7.85951783, 1.84408259, -11.7866497, 22.6807411, -15.9618719, 1.80122502; Tc 647.096 K, Pc 220640 hPa). Example: 20 °C, 80% = 13.82 g/m³ — [Vaisala](https://www.hatchability.com/Vaisala.pdf). Implemented in model.py; Pws(20 °C) = 23.4 hPa reproduces the document's 18.7 hPa at 80%.
- Beef (marinated, 150x50x15 mm) dried with IR + hot air at 30-40 °C, 1.5-2.5 m/s: short rising rate (first ~0.5 h), then falling rate; moisture transport "partly by surface evaporation and predominantly by diffusion"; D_eff = 4.56e-10 to 13.7e-10 m²/s (Table 5), E_a = 41-59 kJ/mol; Fick slab solution ln MR = ln(8/pi²) - pi² D_eff t / L² with L the half-thickness; higher air velocity gave a longer drying time (cooler sample) — [PMC7889349](https://pmc.ncbi.nlm.nih.gov/articles/PMC7889349/)
- Heat and mass transfer analogies via Pr/Sc and Nu/Sh are stated in [Jaffer 2023 sec 1.2](https://arxiv.org/pdf/2201.02612); the Chilton-Colburn/Lewis form hm = h/(rho cp Le^(2/3)) is ASSUMED from general knowledge (Le = alpha/D = 0.9).

### Inferences (extra.py)
- Superficial air speed through the 0.76x0.34 m footprint: 3.9 cm/s at 36 m³/h, 9.7 cm/s at 90, 18 cm/s at 170, 27 cm/s at 250. Buoyant plume velocity scale from the trays: w* = (g beta q'' H / rho cp)^(1/3) = 0.11 m/s at 40 W and 0.16 m/s at 120 W (q'' = P/0.258 m², H = 0.34 m). So natural and forced flow are comparable at the meat; use mixed convection.
- Meat strip as 3 cm cylinder in crossflow (Hilpert Nu = 0.683 Re^0.466 Pr^(1/3), ASSUMED) combined with Churchill-Chu natural convection (h 2.7 W/m²K for dT 3 K, L 0.2 m) by (hf³ + hn³)^(1/3). Surface area 0.24 m² for 2 kg of 2.5 cm strips (0.12 m²/kg; ASSUMED).

| Q m³/h | u cm/s | Re | h mixed W/m²K | hm mm/s |
|---|---|---|---|---|
| 36 | 3.9 | 73 | 4.3 | 3.9 |
| 60 | 6.4 | 121 | 5.2 | 4.7 |
| 90 | 9.7 | 181 | 6.2 | 5.6 |
| 120 | 12.9 | 242 | 7.0 | 6.3 |
| 170 | 18.3 | 343 | 8.2 | 7.4 |
| 250 | 26.9 | 504 | 9.8 | 8.8 |

- Surface-limited E = hm A (aw rho_sat(T_meat) - rho_air), aw 0.95, 2 kg, meat 1.5 K below air: E = 13.6 g/h (T_in 18 °C, RH 60%, Q 45), rising to 28 g/h at Q = 250; 19 g/h at 20 °C; 30 g/h at 31 °C (Q 45). So E depends on Q only as hm ~ Q^0.5 (a factor ~2 over the whole fan range) and strongly on temperature. Meat temperature (wet-bulb depression) is the largest uncertainty.
- Internal limit: tau_diff = L²/(pi² D_eff) = 3.2-9.6 h for L = 12.5 mm and D_eff 1.4e-9..4.6e-10 (paper's values are for 30-40 °C; Arrhenius factor for 10 K is 1.7-2.2, so use lower D at 15-25 °C). Mass Biot number hm L/D ~ 2e4-7e4: after the surface dries, air speed has essentially no effect on the rate; only T and surface aw matter. The paper itself reports falling-rate behaviour.
- Total water to remove: 2 kg strips (~75% water) -> ~1 kg for ~50% loss. At 15 g/h that is ~67 h, at 5 g/h ~8 days, at 30 g/h ~1.4 days: this is consistent with the usual multi-day biltong drying, so 5-30 g/h is realistic, with higher values early (large wet surface, warm) and ~5 g/h or less late.

### Gaps
- No open-access measurement of hm for hanging meat at cm/s found; hm above is an analogy estimate (uncertain +-40%).
- The paper's D_eff is for 15 mm samples at 1.5-2.5 m/s; no D_eff at 15-25 °C found. Equilibrium moisture vs RH of beef not found (not used in tables).

---

## 4. Combined: required temperature and heater power for RH target

### Takeaway
Required temperature T satisfies AH_sat(T) RH_t = AH_amb + E/Q. As Q grows T falls toward T_inf (the temperature at which ambient air has RH_t), but heater power grows as Q, so power is minimised at the lowest airflow, and temperature at the highest. The 120 W heater runs out at Q ~ 40-110 m³/h in cold/humid weather. At 25 °C/50% (and 20 °C/60% for the 65% night target) the target is not reachable from above at fan minimum: the box is already too dry, nothing a heater can fix.

### Method
Mass: AH_in (g/m³) = AH_amb + E (g/h) / Q (m³/h), RH_inside = AH_in/AH_sat(T). Energy: P = (UA + rho cp Q/3600)(T - Ta) + E h_fg/3600. Flow taken at ambient volume (within 3% of exhaust volume). "dry(x%)" = even at T = Ta the cabinet RH is x% < target. "!" = P > 120 W (heater limited). Cells are T (°C)/P (W).

Day target 60% RH:

| Ambient, E | Q=15 | 20 | 30 | 45 | 60 | 90 | 120 | 170 | 250 |
|---|---|---|---|---|---|---|---|---|---|
| 10/80, E5 | 15.3/70 | 15.2/76 | 15.0/90 | 14.9/112 | 14.8/135! | 14.7/180! | 14.7/225! | 14.7/301! | 14.7/423! |
| 10/80, E15 | 16.7/94 | 16.2/98 | 15.7/109 | 15.3/129! | 15.2/151! | 15.0/196! | 14.9/241! | 14.8/316! | 14.7/438! |
| 10/80, E30 | 18.5/127! | 17.6/128! | 16.7/137! | 16.0/155! | 15.7/175! | 15.3/219! | 15.2/263! | 15.0/338! | 14.9/460! |
| 15/70, E5 | 18.2/43 | 18.0/46 | 17.9/53 | 17.8/65 | 17.7/77 | 17.7/102 | 17.6/128! | 17.6/170! | 17.6/237! |
| 15/70, E15 | 19.3/64 | 18.9/65 | 18.5/71 | 18.2/81 | 18.0/93 | 17.9/117 | 17.8/142! | 17.7/183! | 17.7/250! |
| 15/70, E30 | 21.0/95 | 20.2/93 | 19.3/96 | 18.8/104 | 18.5/115 | 18.2/138! | 18.0/162! | 17.9/204! | 17.8/270! |
| 20/60, E5 | 20.5/10 | 20.4/9 | 20.3/8 | 20.2/7 | 20.1/7 | 20.1/7 | 20.1/7 | 20.0/6 | 20.0/6 |
| 20/60, E15 | 21.6/30 | 21.2/27 | 20.8/24 | 20.5/22 | 20.4/21 | 20.3/20 | 20.2/20 | 20.1/19 | 20.1/19 |
| 20/60, E30 | 23.0/58 | 22.3/53 | 21.6/48 | 21.1/44 | 20.8/42 | 20.5/40 | 20.4/39 | 20.3/39 | 20.2/38 |
| 25/50, E5 | dry 51% | 51% | 51% | 50% | 50% | 50% | 50% | 50% | 50% |
| 25/50, E15 | dry 54% | 53% | 52% | 51% | 51% | 51% | 51% | 50% | 50% |
| 25/50, E30 | dry 59% | 57% | 54% | 53% | 52% | 51% | 51% | 51% | 51% |
| 25/80, E5 | 30.6/73 | 30.5/81 | 30.4/97 | 30.3/123! | 30.3/148! | 30.3/200! | 30.3/251! | 30.2/337! | 30.2/475! |
| 25/80, E15 | 31.2/88 | 31.0/94 | 30.7/110 | 30.6/134! | 30.5/160! | 30.4/211! | 30.3/262! | 30.3/348! | 30.3/485! |
| 25/80, E30 | 32.1/109 | 31.7/115 | 31.2/128! | 30.9/152! | 30.7/177! | 30.6/227! | 30.5/278! | 30.4/364! | 30.3/501! |

Night target 65% RH (same ambient, selected rows; full table in comb.py output): 10/80 E15: 15.4/77 (Q15), 14.4/86 (Q30), 14.0/100 (Q45), 13.7/147! (Q90). 15/70 E15: 18.0/47 (Q15), 17.1/47 (Q30), 16.8/51 (Q45), 16.5/67 (Q90), 16.3/130! (Q250). 20/60: E5 all dry (60-62%); E15 dry above Q=15; E30 reachable only for Q <= 30 (20.2 °C/24 W at Q=30), dry from Q=45 (64%). 25/50: E5, E15 dry everywhere; E30 dry at all Q >= 15 (59-51%). 25/80 E15: 29.7/69 (Q15), 29.1/101 (Q45), 28.9/156! (Q90).

Minimum-energy and minimum-temperature airflow (comb.py last block; T_inf = temperature of ambient air at the RH target, i.e. the limit at infinite Q):

| Case (day 60%) | T_inf | Best Q for power (unconstrained) | T at that Q / P | Heater-feasible Q (<=120 W) |
|---|---|---|---|---|
| 10/80 E5 | 14.6 | 7 | 16.1/64 W | up to 50 |
| 10/80 E15 | 14.6 | 12 | 17.2/92 | up to 38 |
| 10/80 E30 | 14.6 | 16 | 18.3/127 | none |
| 15/70 E5 | 17.6 | 9 | 18.6/41 | up to 111 |
| 15/70 E15 | 17.6 | 15 | 19.3/64 | up to 93 |
| 15/70 E30 | 17.6 | 20 | 20.2/93 | up to 66 |
| 20/60 (any E) | 20.0 | (boundary: no heat needed) | ~T_a + E h_fg only | all |
| 25/50 E15 | 21.8 | 6 | 25.3/13 | 5-6 |
| 25/50 E30 | 21.8 | 13 | 25.0/20 | 5-13 |
| 25/80 E5 | 30.2 | 5 | 31.2/60 | up to 43 |
| 25/80 E15 | 30.2 | 8 | 32.0/82 | up to 36 |
| 25/80 E30 | 30.2 | 11 | 32.8/107 | up to 24 |

Night (65%) results are 1.2-1.5 K lower in T_inf (e.g. 10/80: 13.3 °C, 15/70: 16.2 °C, 25/80: 28.7 °C) and heater-feasible up to 79/258/69 m³/h for E5.

### Inferences
- Minimum temperature: always the highest Q (T -> T_inf). Going from the minimum flow (~39 m³/h) to 170 m³/h lowers T by only 0.4-1.2 K for E=5, 1.5-2.5 K for E=15, 2.5-4 K for E=30 (e.g. 15/70 E30: 19.3 -> 17.9 °C), at 2-3x the energy. For E=5 g/h the airflow barely matters for T; ambient air does the drying.
- Minimum energy: lowest airflow. The unconstrained optimum (Q 5-20 m³/h) lies below the ~39 m³/h hardware minimum, so energy-optimal control = fans at minimum. Where ambient is warmer than T_inf (e.g. 25/50), a higher fan speed is needed instead to get the RH right, not less.
- Practical rule: T at fan minimum is 0.3-3 K above T_inf; the "price" of lower T is power that scales ~ (UA + rho cp Q). In cool humid weather (10/80) the 120 W heater cannot hold 60% above Q ~ 40-50 m³/h at E=5-15: the controller must keep the fans low.
- RH unreachable (a) heater-limited: 10/80 at E30, 25/80 at Q > 24-43 m³/h; (b) too dry ambient: 25/50 at every E and Q (RH_inside 50-59% < 60%), 20/60 at 65% for E <= 15. In case (b) the fix is not a lower fan but a higher target-free band (accept 51-60%), cooler air or humidification; only E rising to 30+ g/h (large load, warm meat) approaches 60% at fan minimum. Note the model uses fixed E; real E falls as RH rises, which makes unreachable cases slightly worse and heater-limited cases slightly better.
- Sign of the fan lever at the boundary: if RH_cabinet at T = Ta is already above target the heater is needed and the fan reduces T; if it is below target, a lower fan raises RH (more E/Q). Minimum fan always helps in the "too dry" case.

### Gaps
- Fixed E ignores meat state (aw, falling rate). A coupled meat model (Fick + sorption isotherm) was not built for lack of beef isotherm data.
- RH setpoints apply to a stratified field (sec 6), so the "required T" refers to the mean/exhaust temperature.

---

## 5. Dynamics

### Takeaway
There are three separate time scales. Air exchange and vapour: 3-18 s (negligible). Heater/tray/air thermal: ~5 min (tray 1300 J/K) with walls adding a slow 15-30 min tail. Meat temperature and evaporation: 1-3 h and days. Heater step: RH falls ~6 points in ~10 min with only a very slow +0.3 point/h recovery from higher evaporation. Fan step: RH moves in under 1 min; the sign depends on conditions and was positive (more fan = higher RH) in the case simulated.

### Cited Findings
- SHT4x sensor response: tau63 = 4 s (RH, at 1 m/s air), 2 s (T); typical accuracy SHT41 +-1.8 %RH, +-0.2 °C; max RH accuracy only in Fig 3 (not numerically read); hysteresis 0.8 %RH; the real response depends on installation (still air at cm/s is slower, 10-60 s) — [SHT4x datasheet V7.3 sec 2.1-2.2, Tables 1-2](https://sensirion.com/media/documents/33FD6951/6A7C10A0/HT_DS_Datasheet_SHT4x_V7.3.pdf)
- Meat drying curve: rising rate for ~0.5 h then falling rate; Fickian; D_eff 4.6e-10..13.7e-10 m²/s — [PMC7889349](https://pmc.ncbi.nlm.nih.gov/articles/PMC7889349/)

### Inferences (dyn.py, lumped 6-state model; all capacities ASSUMED as listed)
Parameters: air 0.176 m³ (C = 209 J/K); tray+pads C = 1300 J/K with G = 8 W/K to air; wood walls C = 21.6 kJ/K (two nodes with ISO films); glass C = 3.8 kJ/K; meat 2 kg C = 7 kJ/K with G = 1.8 W/K; evaporation hm 2.7 mm/s, aw 0.95, A 0.24 m². Case: Ta 15 °C / 70%, Q = 45 m³/h.

Time constants: air exchange V/Q = 18 s (Q 36), 14 s (45), 7 s (90), 4 s (170); moisture in air follows with the same lag. Air thermal ~ V/Q too. Tray: C/(G + vent coupling) ~ 2-5 min (measured in sim: 63% of air temperature step in 300 s). Glass ~4 min. Wood wall: lumped 18 min, slab 4L²/(pi² alpha) = 15 min; with inside film the effective tail is ~20-30 min and it carries ~half of the ultimate UA response. Meat temperature 1.5-3 h (7 kJ/K / 1.8 W/K = 65 min per kg-group; larger loads slower). Meat moisture: days (tau_diff 3-10 h for the internal profile; the whole batch 1-8 days).

Steady start (40 W, Q = 45): T 16.6 °C, RH 64.4%, E 6.1 g/h, T_meat 14.4 °C, T_glass 15.4 °C, T_tray 21.6 °C.

Heater step 40 -> 80 W (Q = 45):

| t after step | T °C | RH % | E g/h |
|---|---|---|---|
| 30 s | 16.77 | 63.9 | 6.1 |
| 2 min | 17.23 | 62.1 | 6.1 |
| 5 min | 17.74 | 60.2 | 6.1 |
| 10 min | 18.07 | 59.1 | 6.3 |
| 20 min | 18.22 | 58.6 | 6.6 |
| 1 h | 18.33 | 58.3 | 7.3 |
| 4 h and later | 18.37 | 58.3 | 7.8 |

Gain about -0.15 %RH per W (-6 points for +40 W), delay 15-30 s, tau ~5 min. The slow wall-heating tail adds ~0.3 K over 1 h. In the diffusion-limited variant (E independent of RH, Arrhenius with 50 kJ/mol) the later change is RH 58.6 -> 57.5% (-1 point over hours) because E grows 4.3 -> 4.8 g/h with meat temperature (+1.5 K): this is the slow counter-effect (evaporation raises AH, which raises RH by ~0.5-1 point per K of meat temperature, over 1-4 h). The first-order effect is the fast T rise, so RH drops quickly and recovers only a few percent of the drop.

Fan step Q 45 -> 90 m³/h (heater 40 W):

| t after step | T °C | RH % |
|---|---|---|
| 30 s | 16.13 | 65.9 |
| 5 min | 16.06 | 66.2 |
| 1 h | 15.99 | 66.4 |
| steady | 15.98 | 66.4 |

RH rose +2.0 points in under 30 s: the dilution of vapour (E/Q halves, AH in drops 0.07 g/m³) lowers RH by only ~0.5 points, while the extra ventilation cooling (-0.65 K at 3.5 %RH/K) raises it 2.3 points. Therefore at constant heater, more air raises RH when E is small (here 6 g/h) and the ambient is not much drier than the target. At large E (30 g/h) the dilution term wins: E/Q change 0.67 -> 0.33 g/m³ (-0.3 g/m³, ~ -3 points at AH 10 g/m³) and the sign flips. Gain sizes: heater -0.15 %RH/W; fan +0.04 %RH per m³/h (E = 6 g/h), tens of times faster in time (under 1 min) than any heater route. Meat cooling by the extra air (-0.4 K over an hour) lowers E from 6.2 to 5.5 g/h.

Control implications: (i) RH is controlled quickly by temperature (heater with 5-min lag; relay min-on of 30 s is fine, use duty/PWM-like windows); (ii) the fan is the fast actuator but its sign depends on E and the ambient; (iii) the evaporation feedback is slow, positive for AH, and can be ignored in a fast loop but should be tracked by an integrator over hours; (iv) the SHT41 4 s lag is negligible versus the 5-min plant, but self-heating and still-air response need checking.

### Gaps
- Capacities (trays, pads, meat load) and G values are assumed; step the heater in the real box and read the T_tray/T_air rise to calibrate the 300 s and 20-30 min times.
- Stratification (sec 6) makes each sensor's response different (front-low sensor leads the glass downdraught).

---

## 6. Stratification

### Takeaway
Expect a spread of roughly 1-3 K (4-10 %RH) between the front-low sensor (glass downdraught) and the back-high sensor at 10 K excess temperature, falling to 0.5-1 K (2-4 %RH) at full fans and small excess. At fan minimum the box is buoyancy-dominated and well stirred by natural circulation; above ~100-150 m³/h the through-flow starts to organise the field. These are order-of-magnitude engineering estimates; no source I read quantifies them.

### Cited Findings
- RH sensitivity to temperature at fixed AH: d ln AH_sat/dT = 6.1/5.9/5.6/5.4 %/K at 15/20/25/30 °C, i.e. 3.7/3.5/3.4/3.3 %RH per K at 60% (computed from Vaisala eq 3 and eq 17).
- Churchill-Chu Nu/Ra for 0.68 m glass: Ra 8.6e7 - 3.4e8, Nu 58-89, h_conv 2.3-3.4 W/m²K (dT 3-12 K) — equation from [Jaffer 2023](https://arxiv.org/pdf/2201.02612).
- Glass inside surface T_g = T - 0.76 (T - Ta) — from [ISO 6946 Rsi/Rse](https://cdn.standards.iteh.ai/samples/40968/eef030b005bd4146b90cddaf78c64f06/ISO-6946-2007.pdf) plus a thin-glass assumption.

### Inferences (extra.py)
- Heater plume: the trays cover the floor and all inlet air passes over them. Velocity scale 0.11-0.16 m/s (40-120 W), larger than the cm/s through-flow speed (3.9-27 cm/s).
- Archimedes number Ar = g beta dT_vent H / u² with dT_vent = P/(rho cp Q): Q 36 / P 40: 50; Q 45 / 40 W: 26; Q 90 / 60 W: 4.8; Q 170 / 60 W: 0.7; Q 250 / 100 W: 0.4. Ar >> 1 (Q below ~90): buoyancy rules, the plume rises, spreads under the board/top and returns down the cold glass: a recirculation loop. Ar below ~1 (Q above ~150): the forced vertical through-flow suppresses stratification.
- Glass downdraught: heat to glass is 0.45 m² x 5.88 x (T - Ta). At T - Ta = 8 K this is 21 W, enough to cool a boundary-layer flow of ~21 m³/h by 3 K, i.e. 0.1-0.6 of the through-flow. The cold air pools in the front-low region (bottom front corner), where the front-low sensor sits against the glass.
- Spread model (heuristic): front-low reading ~ T_bulk - 0.3 (T - Ta); back-high ~ T_bulk + 0.3 dT_vent (outflow/plume region) - small cooling from the back wall (wood surface 0.41 (T - Ta) below air, weaker than glass). Example, Ta 15 / T 19 / Q 45: front-low -1.2 K, back-high +0.3-0.8 K, spread ~1.5-2 K = ~6 %RH. For 25/80 at T 31 (excess 6 K), spread ~2.5 K = ~8 %RH. At Q = 170: dT_vent ~1 K, spread ~1 K = ~3.5 %RH. Absolute vapour content is almost uniform in a cabinet with 200+ air changes/h, so the RH spread is entirely the temperature spread via 3.3-3.7 %RH/K.
- Sensor accuracy is smaller than the stratification: SHT41 typical +-1.8 %RH, +-0.2 °C at 25 °C — [datasheet](https://sensirion.com/media/documents/33FD6951/6A7C10A0/HT_DS_Datasheet_SHT4x_V7.3.pdf). So the three sensors' differences are physical, and the control variable should be the mean of the three (or the middle sensor) with the spread logged as a diagnostic (a spread > 4 %RH signals low flow or a door/gasket issue). Meat at mid-height sees the middle-sensor condition.
- Mitigation: more fan flow reduces the spread but costs energy; a double glass or an interior panel behind the glass (R from ~0.17 to ~0.5 m²K/W) would cut the glass drop and downdraught by ~3x.

### Gaps
- No CFD or experimental source read for the specific geometry; the existing project model `worker/public/flow.js` (potential flow + advection-diffusion) should be used to calibrate the 0.3 factors against the three inside sensors.
- Radiation exchange between hot trays and cold glass (can add several W) is not modelled.
