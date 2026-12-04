# Drying science and psychrometrics for a home biltong cabinet

Scope: what conditions to target and what a small extract-ventilated box can physically achieve, for a controller where the user sets target RH, max temperature and minimum fan speeds.
Sourcing note: five web searches were run (Dec 2026). Numbers marked [S] come from the cited sources. Numbers marked [E] are standard engineering knowledge (psychrometric equations, drying theory) that were not re-fetched in this session. Forum numbers are anecdotal.

## 1. Biltong practice: target conditions

| Source | T (°C) | RH (%) | Air speed (m/s) | Duration / notes |
|---|---|---|---|---|
| Baseline standardisation study (FAO AGRIS record) [S] | 25 ± 2 | 30 ± 5 | 2 ± 0.2 | "baseline for standardizing drying" |
| Karolenko et al. 2020, Salmonella validation (PMC7285303) [S] | 21–26 (three ranges: 24–26, 23–24.5, 21–23) | 55 | humidity oven | about 8–10 days to target weight loss; >5-log Salmonella reduction without a heat step |
| Gavai/Muriana 2022 (PMC9321169) [S] | ~24 | 55 | — | 8 days; spice + salt + vinegar gave >5-log L. monocytogenes reduction; vinegar alone was the strongest single component |
| Arnaud 2021 pilot drying model (BL record) [S] | 25–55 | 30–40 | — | model of drying time vs strip size and temperature |
| Muga et al. 2021, IR-assisted hot air (PMC7889349) [S] | 30–40 | — | 1.5 and 2.5 | about 5.6 h at 1000 W IR, 40 °C, 1.5 m/s; thin slices |
| Forum restatement of a study (smokingmeatforums) [S, secondary] | 35 | 30 | 3 | about 6 days; target aw 0.70–0.75 |

Working envelope for a home box (synthesis):
- Temperature 20–30 °C. Below about 18 °C drying is slow. Above about 35 °C the surface hardens and fat can go rancid, and you move toward "cooked/jerky" texture.
- RH 45–60 % in the bulk. The validated food-safety processes ran at 55 %. Ambient-style practice runs at 30–40 % with fast air.
- Air speed at the meat 0.5–3 m/s. Research rigs use 1.5–3 m/s. Home boxes with PC fans are typically 0.2–1 m/s at the meat [E].
- Endpoint: weight loss 50–60 % (moist "wet" biltong ~40–50 %, dry ~60–65 %). Target water activity 0.70–0.85: FSIS jerky critical limit aw ≤ 0.85 (2007 guideline, 2021 HACCP model); the FSIS seminar material suggests ≤ 0.80 [S]. Biltong commonly ends at aw 0.65–0.80 [E].
- Duration: 3–10 days, depending on strip thickness (about 2–3 cm thick strips take 4–7 days at about 25 °C and 50 % RH) [E/S].

## 2. Food safety
- USDA-FSIS jerky compliance guideline: you need a lethality step (traditionally humid heat) and then stabilisation (drying) to aw ≤ 0.85, or a validated non-thermal equivalent. The validation options are a 5-log Salmonella reduction, or a 2-log reduction with ingredient testing [S: FSIS Compliance Guideline Jerky 2014, MSU copy; FSIS 2021 HACCP model].
- Biltong has no heat step. Its lethality comes from vinegar (acetic acid) marination, about 2–2.5 % salt, and drying. Karolenko 2020 showed >5-log Salmonella reduction with this process at about 22–26 °C and 55 % RH. Gavai 2022 showed >5-log L. monocytogenes reduction and also reduced E. coli O157:H7 and S. aureus over 8 days [S].
- Controller implications:
  - Hold the temperature at or below about 30 °C. Do not let the box sit at 30–45 °C with a wet surface for long. The validated studies used 21–26 °C.
  - Keep RH from sitting above about 70 % for long periods (mould risk). Brief excursions in the first hours, when wet meat goes in, are normal.
  - Stalled drying (weight not falling) is a safety alarm as well as a quality issue.

## 3. Drying kinetics
- Constant-rate period: the surface is wet and evaporation is limited by external transfer. Rate per area = h_m·(p_ws(T_surface) − p_v,air), which scales with VPD and about v^0.5–0.8. For marinated meat this period is short: hours, roughly the first 5–15 % of weight loss [E].
- Falling-rate period: drying is limited by internal moisture diffusion (D_eff for beef about 1e-10 to 1e-9 m²/s, and it rises with temperature, Arrhenius-like) [E; Muga 2021 fitted thin-layer models]. In this phase extra air speed or lower RH barely speeds drying. They mainly dry the surface further, which causes case hardening.
- Thin-layer models (Page, logarithmic, Midilli) fit biltong well. Moisture ratio MR = exp(−k·t^n) [S: PMC7889349].
- Temperature is the strongest lever on internal diffusion. Air velocity matters mainly early on. Muga 2021 found higher velocity actually lowered sample temperature and drying rate under IR heating [S].
- Control adaptation over a run [synthesis]:
  1. Day 0, first 12–24 h: high airflow and RH about 50–55 % to remove free surface moisture.
  2. Falling-rate phase (after about 20–30 % weight loss): raise the RH target to about 60–65 % or reduce airflow, so the surface stays near equilibrium with the interior. Keep the temperature constant.
  3. Near the target (about 45 %+ loss): low airflow to even out moisture.
  Use the slope of the weight-loss curve to detect the phase change. A drop in rate to below about half the initial rate marks the falling-rate phase.

## 4. Case hardening
- Cause: surface evaporation outruns internal diffusion. The surface proteins dry into a glassy, low-permeability crust, which traps moisture inside (wet core, mould or spoilage risk) [S: US 5773057; PMC8949296].
- Evidence: in a dry-sausage study at 15 °C, 60 % RH left the outer layers very dry and the interior wetter compared with 80 % RH. The authors advise against shortening drying by lowering RH [S: PMC8949296]. Patent practice for sausage is 10–16 °C, 40–60 % RH, 15–30 air changes/h, with air velocity matched to the product's water release [S: US 5773057, US 7810338].
- Practical thresholds for biltong [E/synthesis]:
  - Avoid RH below about 35–40 % combined with air above about 1.5 m/s after the first day.
  - Avoid bulk VPD above about 2 kPa. At 25 °C, VPD is 1.27 kPa at 60 % RH, 1.58 kPa at 50 % and 2.22 kPa at 30 %.
  - Keep temperatures at or below about 30 °C.

## 5. Psychrometrics and ventilation limits (equations)
- Magnus (Alduchov–Eskridge): p_ws(T) [hPa] = 6.1094·exp(17.625·T/(T+243.04)), with T in °C.
- p_v = RH/100 · p_ws(T). Dew point Td = 243.04·γ/(17.625−γ), where γ = ln(RH/100) + 17.625·T/(T+243.04).
- Absolute humidity AH [g/m³] = 216.7·p_v[hPa]/(T+273.15).
- Mixing ratio w [g/kg] = 622·p_v/(p − p_v).
- Moisture removal rate [g/h] = Q[m³/h] × (AH_in − AH_out). Steady state: AH_in = AH_amb + m_evap/Q.
- Extract-only box: inside AH can never fall below ambient AH. Achievable minimum inside RH = AH_amb / AH_sat(T_in).
  - Example: ambient 20 °C at 70 % RH gives AH 12.1 g/m³. Inside at 20 °C, the minimum RH is 70 %. Inside heated to 25 °C (AH_sat 23.0), the minimum is 53 %. At 28 °C (27.2), the minimum is 44 %.
  - Each +1 °C lowers the achievable RH by about 6 % relative (about 3–4 RH points).
- Evaporation load example: 2 kg of meat losing 55 % over 5 days averages 9 g/h, with a peak of perhaps 25–40 g/h on day 1. To keep the inside within 3 g/m³ of ambient you need Q ≥ 13 m³/h at the peak. A 120 mm PC fan in free air moves about 70–150 m³/h, but much less against the restrictions of a box [E].
- When ambient AH is too high for the target RH:
  1. Raise the temperature, up to the user's max_T. The required T_in solves AH_sat(T_in) = AH_amb/(RH_target/100).
  2. If max_T is reached, accept the higher RH (report "limited by ambient"). Keep the fans at minimum or above, because airflow still removes moisture. Note that AH_in − AH_amb then sets the drying rate.
  3. A dehumidifier or desiccant is the only other option.
- When ambient is too dry (inside RH would fall below the target): reduce airflow toward the minimum fan speed. Moisture from the meat then raises AH_in. Lower the temperature if heating, and the box is not just being cooled. As a last resort, add a humidifier or a water tray. Never stop circulation completely: stagnant zones mould.
- Heating raises the dew-point margin and protects against condensation on cold walls. Keep wall temperature above the inside dew point.

## 6. Homogeneity
- Stratification causes: buoyancy (warm, moist air rises; a heater at the bottom creates plumes), the evaporating load cools and humidifies the air along its path (RH rises downstream), and dead zones in corners.
- Along-path RH rise: ΔAH = m_evap/Q. With low airflow the top/exit sensors read higher RH than the inlet. This makes flow rate a uniformity lever as well as a drying lever.
- Industrial measures [E]: periodic airflow reversal (e.g. every 15–60 min in kiln/meat dryers), internal recirculation or mixing fans giving velocity of about 0.5–2 m/s at the product with a much smaller fresh-air fraction, baffles and perforated plates to even the velocity profile, and rotating hanging positions.
- Typical acceptable spread in commercial dryers: about ±1 °C and ±3–5 % RH across the load. Home cabinets often show 2–4 °C and 5–15 % RH top–bottom [E; no primary source found in this session].
- For this box (floor vents → chamber → board holes → plenum → fans), a small internal circulation fan, or a minimum extract duty, reduces dead zones. Rotating rods top to bottom each day is the low-tech equivalent.

## 7. How chambers and DIY controllers control
- On/off with hysteresis band. Typical humidity band: humidifier on at 65 %, off at 75 % (±5 %). Dry-aging example: set 80 %, humidifier below 75 %, dehumidifier above 85 %; set 37 °F, cooling at 39 °F [S: smokingmeatforums, amazingribs forums]. Inkbird-type temperature/humidity controllers expose differential (typically 1–5 %RH, 0.5–2 °C) and a compressor delay of about 3–10 min [E].
- Small volumes swing faster, so they need wider bands or PWM fans instead of relays [S forum].
- Fan duty: some DIY builds run a timed circulation (e.g. 10 s/h, or a few minutes every 15–30 min) separate from the humidity-driven exhaust. Others tie the exhaust to the RH output [S forum].
- Salami practice: RH can spike to 85–90 % for the first days after loading. Keep it below about 82 % after the first week [S forum]. The biltong equivalent is the first-hours spike when wet meat goes in.
- Recommendations for this controller [synthesis]:
  - Use PI or ramped PWM on fan speed, clamped at the user minimum, with RH error as input.
  - Use a heater with hysteresis of about 0.5–1 °C, a minimum on/off time of 1–2 min, and a hard cap at max_T.
  - Use a feed-forward "physically achievable RH" check from ambient AH. When the target is unachievable, do not push fans to maximum forever (it gains nothing once AH_in ≈ AH_amb). Report that it is limited instead.
  - Slew-limit RH target changes (e.g. ≤ 5 %/h).

## Sources
- Muga et al. 2021, IR-assisted hot-air biltong drying kinetics: https://pmc.ncbi.nlm.nih.gov/articles/PMC7889349/
- Karolenko et al. 2020, biltong 5-log Salmonella without heat: https://pmc.ncbi.nlm.nih.gov/articles/PMC7285303
- Gavai et al. 2022, biltong Listeria/E. coli/S. aureus and marinade components: https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9321169/
- Baseline biltong drying conditions (AGRIS): https://agris.fao.org/search/ru/records/64746a69425ec3c088f042dc
- Arnaud 2021 drying model for biltong: https://eld.bl.uk/catalog/100147018814_0x000001
- FSIS Compliance Guideline Jerky 2014: https://www.canr.msu.edu/smprv/uploads/files/Compliance-Guideline-Jerky-2014.pdf
- FSIS HACCP model beef jerky 2021: https://www.fsis.usda.gov/sites/default/files/media_file/2021-06/HACCP-Model-Ready-to-Eat-Heat-Treated-Shelf-Stable-Beef-Jerky-2021-0004.pdf
- FSIS jerky seminar (aw 0.80): https://webarchive.library.unt.edu/web/20121002040402/http:/www.fsis.usda.gov/PDF/Seminar_Jerky_Guidelines.pdf
- Dry sausage RH 60 vs 80 % layering: https://pmc.ncbi.nlm.nih.gov/articles/PMC8949296
- Patents US 5773057 / US 7810338 (drying room conditions, case hardening): https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/5773057 , https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/7810338
- Forums (anecdotal): https://www.smokingmeatforums.com/threads/controlling-humidity-in-curing-chamber.306029/ , https://smokingmeatforums.com/threads/making-biltong.233869/ , https://pitmaster.amazingribs.com/forum/the-pit-mastery-program/misc-or-general-food-discusison/948229-building-my-own-dry-aging-unit
- Gaps: no primary source fetched for chamber uniformity spreads, Inkbird parameter defaults or beef D_eff values. Those numbers are engineering estimates.
