# Humidity control in heated, ventilated enclosures (greenhouse, livestock houses) - controller structures, energy trade-offs, model equations

## Documents read in full text (downloaded and converted with pdftotext / HTML strip; page/section = what was actually read)

Note: "in full" means the whole relevant document or the relevant chapters of a very long thesis were read as extracted text, not search snippets. For the theses I read the chapters named below, not every page.

| # | Document | Author, year | URL | Read |
|---|----------|-------------|-----|------|
| D1 | *Crop based climate regimes for energy saving in greenhouse cultivation* (PhD thesis, Wageningen) | O. Korner, 2003 | https://edepot.wur.nl/27517 | General Introduction (humidity section, Table 3 min. pipe temp.), Chapter 3.2 "Process based humidity control regime" in full (pp. 109-126), Ch. 3.3 control paragraphs, General Discussion (pp. 199-202) |
| D2 | *Analyzing energy-saving options in greenhouse cultivation using a simulation model* (PhD thesis, Wageningen) | H.F. de Zwart, 1996 | https://edepot.wur.nl/195238 | Ch. 4 (climate controller structure, sec. 4.2), Ch. 5 (air/vapour/heat model, Eqn 5.35-5.36), Ch. 6 (humidity-related energy, sec. on cover/screen/coatings, reference greenhouse setpoints), Ch. 7 conclusions (dehumidification energy) |
| D3 | *A model-based greenhouse design method* (PhD thesis, Wageningen) | B.H.E. Vanthoor, 2011 | https://edepot.wur.nl/170301 | Ch. 2 (model: vapour balance Eqn 2.10-2.11, validation RRMSE), Ch. 4 (control strategy Fig 4.2, Table 4.2, sec. 4.4.4), Ch. 5 (Table 5.3, control strategy Fig 5.2, fogging), Appendix B (humidity quality functions) |
| D4 | *Ventilation of animal shelter / Insulation and Ventilation of Animal Shelter Buildings* | D.M. Ryan, R.E. Pile, reprint 1951 (Univ. Minnesota Ext. bulletin) | https://conservancy.umn.edu/server/api/core/bitstreams/69af0e49-8cd8-4652-9ace-82f9c290aa2b/content | Skimmed top, only the first page confirmed by me. NOT used for any claim below. |
| D5 | *Ventilating Farm Buildings for Animal Health* (Bovine Practitioner article) | D.W. Bates, J.F. Anderson, Univ. Minnesota | https://bovine-ojs-tamu.tdl.org/bovine/article/view/1881/1873 | Whole article (summary, principles 1-5, worked example incl. supplemental heat formula) |
| D6 | *Energy Conservation in Ventilating and Heating Swine Buildings*, Ext. Bulletin E-1760 (Pork Industry Handbook) | R.L. Fehr, R.L. Huhnke, Michigan State Univ. Ext., Mar 1984 | https://sanweb.lib.msu.edu/DMC/extension_publications/E1760/e1760-1984.pdf | Whole bulletin (6 pp.) |
| D7 | *Livestock Ventilation / AE-96* (Purdue Extension) | Purdue Univ. Cooperative Extension | https://extension.purdue.edu/extmedia/ae/AE-96.html | Heat balance, moisture control, determining rates, fan controls, "Lowering the ventilation rate to save energy" (whole page ~1200 lines read selectively: all of those sections) |
| D8 | *Broiler House Ventilation During Cold Weather*, Publication 2749 | J. Moon, Mississippi State Univ. Extension, 2024 | https://extension.msstate.edu/sites/default/files/publications/P2749_web.pdf | Whole publication (6 pp.) |
| D9 | *Good humidity control in glasshouses* - three linked pages: "initial climate control settings", "how to achieve better results", "how to stop unnecessary venting" | AHDB Horticulture / GrowSave (Millbeck Nursery, Nov 2008 data) | https://horticulture.ahdb.org.uk/knowledge-library/good-humidity-control-in-glasshouses-initial-climate-control-settings ; https://potatoes.ahdb.org.uk/knowledge-library/good-humidity-control-in-glasshouses-how-to-achieve-better-results ; https://horticulture.ahdb.org.uk/knowledge-library/how-to-stop-unnecessary-venting-in-the-glasshouse | Whole pages (the "unnecessary venting" page was read via WebFetch summary, the other two as raw HTML text). Figures (graphs) not visible. |

So D1, D2, D3, D5, D6, D7, D8 and D9 are fully read primary documents (8 documents). D4 was only confirmed to be a general animal-shelter bulletin and is excluded from claims.

## Documents seen only as abstracts / search snippets / blocked - NOT relied on for key claims
- Korner & Challa (2003) *Process-based humidity control regime for greenhouse crops*, Comput. Electron. Agric. 39:173-192 - only the abstract; but the same work is Chapter 3.2 of D1, which I read in full, so claims come from D1.
- Campen, Bot, De Zwart (2003) *Dehumidification of greenhouses at northern latitudes*, Biosystems Eng. 86 - abstract only (via search result). Conclusion that heat-exchanger ventilation can compete and cold-surface/hygroscopic options were less attractive on capital cost is abstract-level only.
- Amani et al. (2020) *Comprehensive review on dehumidification strategies for agricultural greenhouse applications*, Appl. Therm. Eng. - PDF URL returned 404; snippet only.
- Han (2018) Univ. Saskatchewan dissertation (ventilation vs refrigeration dehumidification) - 403, snippet only.
- SLU thesis on greenhouse thermal energy/dehumidification (pub.epsilon.slu.se 10908409) - redirected, snippet only (heat exchanger 15-17 % saving is snippet-level).
- core.ac.uk papers (199454623, 514599269, 401618935) - Cloudflare block, snippets only (claim "ventilation+heating is widely used but not energy efficient; heat pump dehumidifier may use much less" is snippet-level).
- Cal Poly (heat pump, 80 % vs 70 % RH set point saves up to 25.5 % in summer), Spanish SJAR 2008 (humidity set point + stepped window control), Kempkes 2017 - snippets only.
- Abbas et al. 2025 *Comprehensive Review on Evaporative Cooling and Desiccant Dehumidification Technologies for Agricultural Greenhouses* (MDPI AgriEngineering 7:222) - downloaded and opened but only skimmed (it is about evaporative cooling/desiccants; one line: "controlling humidity requires more ventilation than controlling temperature"). Not relied on.
- Campen et al. "Climatisation of a closed greenhouse in the Middle East" (post-print) - skimmed, about closed greenhouse with cooling coils, not used.
- Texas A&M / Purdue AE-109 sizing worksheet, Illinois swine page, Kittas/Bartzanas - not read (Kittas/Bartzanas not located as open full text).

Important limit: I did not find (open, full text) any paper that gives a tuned humidity-control law for a very small enclosure with a heater and one fan set; everything below is greenhouse/livestock practice that must be scaled by the reader.

---

## 1. What control structures hold RH using heat + ventilation (exact rules, bands, gains)

### Takeaway
All sources use the same structure: temperature and humidity each request an actuator action, the two heat/vent setpoints are coordinated so heating and ventilation never fight, humidity is handled by a proportional ventilation request (with heat added only when needed), and a separate lower-priority "minimum pipe / minimum ventilation" floor is used by growers. Practice (AHDB) is to keep the vent setpoint just above the heating setpoint and to raise the vent setpoint when humidity is comfortable so as to avoid unnecessary venting.

### Cited Findings
- Simulation model of a modern Dutch climate computer (De Zwart 1996): windows are opened for either cooling or dehumidification, so the aperture is set by two proportional controllers and the final aperture is the MAXIMUM of the two requests. The temperature controller opens only when temperature exceeds the setpoint by a dead zone (e.g. 1 C), then proportionally within a proportional band. The humidity controller opens "at an angle proportional to the relative excess compared to a humidity setpoint". - [D2, ch. 4 sec. 4.2 (p. 25)](https://edepot.wur.nl/195238)
- Same model: heating uses a digital PI controller computing a requested pipe temperature excess over the air temperature setpoint; the pipe temperature realised is the MAXIMUM of the minimum-pipe-temperature setpoint and the PI controller output. Minimum pipe temperature is commonly 40-50 C (day and night values differ); during the day it is reduced linearly with outside radiation above ~100 W/m2, reaching the air temperature setpoint at 300 W/m2. - [D2, sec. 4.2 (pp. 25-26)](https://edepot.wur.nl/195238)
- Reference-greenhouse controller used for the energy results: humidity setpoint 85 % RH; if exceeded, vents open proportional to the excess, 2 % window opening per 1 % RH excess; vents open when air temperature exceeds setpoint by 0.5 C with proportional band 4 (min) rising linearly to 8 as outside temperature falls to 8 K below setpoint; from 1 September the humidity setpoint is 80 % RH; minimum pipe 45 C day / 40 C night from 1 April, day value reduced linearly to the air setpoint for 100-300 W/m2; humidity control abandoned when the crop season ends. - [D2, ch. 6 reference greenhouse description (pp. 121-122)](https://edepot.wur.nl/195238)
- With a thermal screen, humidity is controlled first by gapping the screen (opened up to ~4 % in Korner's simulations), and only if humidity stays too high are the vents opened, because opening the screen a little lets vapour condense on the cold cover. - [D2, ch. 6 (p. ~134-139)](https://edepot.wur.nl/195238); screen opened to max 4 % for dehumidification in [D1, ch. 3.1 simulations](https://edepot.wur.nl/27517)
- Vanthoor reference strategy: Tair_vent_on 23 C, Tair_vent_off 17-20 C, RHair_vent_on 90 % (Table 4.2) / RHair_vent_off 90 % (Table 5.3), heating setpoint Tair_boil_on 12 or 16-18 C, screen closes below Tout 10-18 C, max vent opening UVent_Max 0.1 for fogged case, fogging when VPD > 1.5 kPa. In the low-tech Almeria house raising the RH set-point for ventilation had a positive effect on harvest rate (mean relative sensitivity +0.12). - [D3, Table 4.2, Table 5.3, sec. 4.4.4](https://edepot.wur.nl/170301)
- Humidity is commonly controlled in commercial greenhouses with a FIXED set point of about 80-85 % RH (often implemented as a vapour-pressure setpoint); "heating or ventilation or both are used when greenhouse humidity exceeds this set point". - [D1, General Introduction, Humidity (p. 24)](https://edepot.wur.nl/27517)
- Korner process-based humidity regime (chrysanthemum): a MATLAB layer generates upper/lower RH setpoints every 5 min (computed from a 24 h temperature forecast made once at 00:00) and hands them to a normal climate computer. Lower RH limit RH-set = max(RH_PM, RH_LWS, RH_GDmax) (powdery mildew, plant water stress, max growth/development); upper RH+set = min(RH_WR, RH_GM, RH_Ca, RH_GDmin); lower constraints have priority over upper (RHset = max(RH+, RH-)). Defaults 70 % lower and 99 % upper. Priority order: plant water stress (1h integral, correct within 5 min) > powdery mildew (needs 1 h leaf wetness per day) > max VPD for growth > active dehumidification (equal priority group). - [D1, ch. 3.2 "Determination of RH set point" and Eq. 1-2, Table 1 (pp. 114-118)](https://edepot.wur.nl/27517)
- Rules inside that regime: 24 h mean VPD kept in 0.3-1.1 kPa; transpiration lambda-E 24 h mean >= 12 W/m2 (calcium), 1 h mean <= 300 W/m2 (water stress); leaf wetness duration <= 3 h per day; RH not above 93 % for more than 48 successive hours (then RH setpoint 85 % until 4 h below 93 %); P. horiana spores die in 5 min at 80 % RH or 1 h at 90 % RH (0.48 / 0.25 kPa VPD at 20 C). - [D1, ch. 3.2 (pp. 112-114, Table 1)](https://edepot.wur.nl/27517)
- AHDB UK practice (Millbeck Nursery, tomato, Nov 2008 day): set the ventilation temperature only 0.5-1 C above the heating temperature for reliable humidity control (1 C above in the 8:00 warm-up), reduce heating setpoint before the vent setpoint at the night "drop" so the house cools naturally rather than by venting, keep the gap small while warming up, and only after the plant has warmed raise the vent setpoint (humidity influence on vent temperature) so vents open only when humidity is unacceptable. Key points table: "No humidity related minimum pipe or minimum vent set points were used" in the first strategy. - [D9 initial settings page](https://horticulture.ahdb.org.uk/knowledge-library/good-humidity-control-in-glasshouses-initial-climate-control-settings)
- AHDB refinement: introduce RH-dependent minimum pipe temperature: 75 % RH -> 25 C, 85 % -> 35 C, 90 % -> 40 C, 95 % -> 40 C; and start the reduction of heating earlier. - [D9 better-results page](https://potatoes.ahdb.org.uk/knowledge-library/good-humidity-control-in-glasshouses-how-to-achieve-better-results)
- AHDB "stop unnecessary venting": a 0.5 C offset between vent and heating setpoints gives reliable humidity control but vents can open with humidity fine and force high pipe temperatures; fix = raise vent setpoint by at least 0.5 C when RH falls from 85 % to 80 % (or when humidity deficit rises from 2.5 to 3.0 g/m3); 1 C adjustments save more energy but can make control unstable; gap the screen before opening vents. - [D9 stop-unnecessary-venting page (via WebFetch summary)](https://horticulture.ahdb.org.uk/knowledge-library/how-to-stop-unnecessary-venting-in-the-glasshouse)
- Livestock: thermostats that run all fans EXCEPT the minimum-rate fan must be set at least 4-6 F (about 2.5-3.5 K) above the heater thermostat, otherwise fans that control temperature run while the heater operates. - [D6 E-1760 "Thermostat Setting"](https://sanweb.lib.msu.edu/DMC/extension_publications/E1760/e1760-1984.pdf). Purdue: "The heater should never operate if the heat control ventilation rate is greater than that needed to control moisture"; thermostats have ~5 F on-off range, fans and heaters staged in 3-5 F increments. - [D7 AE-96, "Determining Fan Sizes and Thermostat Settings"](https://extension.purdue.edu/extmedia/ae/AE-96.html)
- Purdue example staging (30-sow farrowing, solid floor): 600 cfm fan continuous; extra 600 cfm fan on at 75 F for odor; furnace on at 68 F off at 73 F; mild-weather fan on at 77 F; hot weather fans on at 80 F and 83 F. - [D7 Table 6](https://extension.purdue.edu/extmedia/ae/AE-96.html)
- Broilers: RH should stay 50-70 %; if RH approaches 65 % increase the minimum ventilation rate; if RH nears 50 % decrease it slightly; raise the minimum ventilation on warm afternoons for extra drying potential and set it back at night. - [D8 Moon 2024 (p. 4)](https://extension.msstate.edu/sites/default/files/publications/P2749_web.pdf)

### Inferences
- A workable structure for the cabinet: (a) humidity loop = proportional request on the vent/fan side (De Zwart: ~2 % opening per 1 % RH excess; map to fan speed %), (b) temperature loop only from the heater, (c) final fan command = MAX(humidity request, temperature request, minimum speed), (d) keep the heater's setpoint always below the temperature at which the fans would start working for temperature purposes (the 4-6 F / 0.5-1 C offset rule), (e) a minimum-heat floor that depends on RH (AHDB table) only when the fans are already at their upper limit.
- The AHDB tables are for greenhouses with hot-water pipes; they show a heat floor that rises from ~25 C pipe at 75 % RH to 40 C at 90 %+. For a 120 W electric heater the equivalent is a duty-cycle floor rising with RH error.

### Gaps
- No source gives a controller gain for a plain exhaust-fan speed on RH error in a small box; only the De Zwart window P-gain (2 %/%) and AHDB vent-offset steps (0.5 C per 5 % RH).
- Ramp rates (rate limits) of setpoints are not given in the greenhouse sources read; only Korner's "correct within 5 min / 1 h" integrals.

---

## 2. Ambient extremes (cold+humid, warm+humid, dry ambient)

### Takeaway
Cold ambient: ventilation is cheap on moisture but costs heat; the controller vents for moisture and heats to hold temperature. Warm humid ambient: ventilation cannot lower RH below the ambient-driven level, only heating (raising temperature) can; this is exactly the case where sources show a "minimum pipe" heat floor. Dry ambient: reduce ventilation (livestock: lower minimum rate to keep RH from dropping too far; greenhouse: crop-water-stress lower RH limit).

### Cited Findings
- Fundamental principle: cold dry outside air heated inside acts "like a sponge"; moisture-holding capacity of air nearly doubles for every 20 F (about 11 K) rise in temperature. - [D8 p. 2](https://extension.msstate.edu/sites/default/files/publications/P2749_web.pdf), [D7 AE-96 principle 3](https://extension.purdue.edu/extmedia/ae/AE-96.html)
- Humidity and ventilation rate are inversely related; at low outside temperature the rate needed for humidity control exceeds the rate needed for temperature control (so supplemental heat is needed); as outside temperature rises, temperature control (fans) takes over. - [D6 "Ventilation Principles", Fig. 1](https://sanweb.lib.msu.edu/DMC/extension_publications/E1760/e1760-1984.pdf); Purdue Fig. 1 breakpoints: heat buildup begins at about 20-30 F outside [D7 principle 1](https://extension.purdue.edu/extmedia/ae/AE-96.html)
- When humidity exceeds the setpoint, opening the vents costs extra energy to hold temperature; in winter humidity control is essentially the only cause of ventilation because low radiation and low outside temperature do not heat the house above the vent temperature. - [D1, ch. 3.2 Discussion (p. 124)](https://edepot.wur.nl/27517)
- Dry ambient/over-drying: Korner's regime sets a lower RH limit (default 70 %) and a plant-water-stress rule; broiler guide advises slightly decreasing the minimum ventilation when RH nears 50 % to avoid dusty litter. - [D1 ch. 3.2](https://edepot.wur.nl/27517), [D8 p. 4](https://extension.msstate.edu/sites/default/files/publications/P2749_web.pdf)
- Better insulated / warmer covers: condensation on the cover (a free dehumidifier in a single-glass house) disappears, so more ventilation is needed; this is why dehumidification energy share grows with insulation. - [D2, ch. 6 pp. 134-139, ch. 7](https://edepot.wur.nl/195238) (see Q4)
- Warm-and-humid ambient: no source read gives a controller rule specific to it; the greenhouse sources only note that vents/screens are set so that cold-air or humid-air ingress is limited (AHDB gap screen before vents). The physical statement that venting cannot reduce humidity if outside absolute humidity is higher than the setpoint's absolute humidity is my own inference (see below), not a cited fact.

### Inferences
- For the cabinet: RH = f(absolute humidity, T). In a box that adds little moisture (meat drying adds some), the achievable RH floor ≈ RH_ambient x psat(T_amb)/psat(T_in) when ventilated heavily. With ambient 25 C / 85 % RH (~19.6 g/m3, dew point ~22.3 C), 60 % target requires T_in ≈ 28.5-29 C; with ambient 10 C / 40 %, 60 % is reached by throttling the fans to MIN speed (cabinet must not over-dry). These regimes should select a different action: cold/humid or dry -> modulate fan speed; warm/humid -> heater duty (min fan speed to avoid condensation) and accept a higher inside temperature.
- A "humidity influence on the vent setpoint" (AHDB) maps to: raise the fan/temperature threshold when RH is comfortably below target, drop it when RH is near target.

### Gaps
- No full-text source on controller behaviour in warm-humid ambient for heated enclosures; the Campen dehumidification paper (abstract only) addresses it for greenhouses at northern latitudes.

---

## 3. What "minimum ventilation" is and how it combines with heating

### Takeaway
Minimum ventilation = the continuous exhaust rate needed to remove the moisture (and odour/CO2 etc.) produced inside at the coldest conditions; supplemental heat is whatever is needed to hold the temperature setpoint at that rate. Preferred implementation: a small, continuously running fan sized for that rate; timers and low-speed variable-speed fans have known problems.

### Cited Findings
- Moisture-control rate worked example: 30 sows with litter produce 19 lb/day each = 570 lb/day; incoming air at 10 F has 0.09 lb/1000 ft3, exhaust at 70 F/80 % RH has 0.96 lb/1000 ft3; removal 0.87 lb/1000 ft3 so 455 cfm = 15 cfm per sow and litter. Heat removed by that ventilation at 70-10 F: 18 BTU/(1000 ft3 F) x 60 F x 455 cfm x 60 = 29,480 BTU/h. - [D7 AE-96 "For Moisture Control in Winter"](https://extension.purdue.edu/extmedia/ae/AE-96.html)
- Heat balance: heat from animals + supplemental heat = building loss + ventilation loss. Example 12-sow house at 70 F in / 10 F out: building loss 23,800 BTU/h, ventilation loss 15,600 (20 cfm/crate), animals 13,200 -> supplemental heat 26,200 BTU/h (2,200 per sow). Supplemental heat is needed only on very cold days when ventilation for moisture/odour exceeds that needed for heat removal. - [D7 AE-96 "Balancing Heat Production with Heat Loss"](https://extension.purdue.edu/extmedia/ae/AE-96.html)
- Minimum ventilation rate has a major effect on supplemental heat: raising it from 20 to 30 cfm per sow raises the heat need at 0 F from 1,300 to 2,020 BTU/h per sow and the outside temperature below which heat is needed from 38 F to 46 F. Lowering the heater thermostat from 70 F to 60 F cuts heat need at 0 F from 1,300 to 710 BTU/h per sow and the heat-on outside temperature from 38 F to 22 F. - [D6 E-1760 "Minimum Ventilation Rate", "Thermostat Setting"](https://sanweb.lib.msu.edu/DMC/extension_publications/E1760/e1760-1984.pdf)
- Implementation of the minimum: preferred is a small continuously running fan; alternatives are several small fans, a timer-controlled fan, or variable-speed fans. Timer: run the fan at least 70 % of the time; never on a pit fan; with a timer there is no fresh air when the fan is off. Variable-speed fans may move little or no air against wind at their slowest speed; operate above ~50 % rpm if possible and set the minimum rpm so that it provides the required minimum; check rpm regularly with a tachometer because it drifts. - [D6 E-1760 "Altering Minimum Ventilation Rate"](https://sanweb.lib.msu.edu/DMC/extension_publications/E1760/e1760-1984.pdf)
- Purdue: most variable-speed fans can go to only 10-20 % of rated capacity; timer example (run a 1000 cfm fan 20 % of the time) is allowed but "a better solution" is the best small single-speed fan with a damper stop so it never fully closes. Minimum fan ventilation is continuous; the moisture rate for a 20-sow total-slotted farrowing house is only 200 cfm. - [D7 AE-96 "Lowering the Ventilation Rate to Save Energy"](https://extension.purdue.edu/extmedia/ae/AE-96.html)
- Minnesota (calf barns): continuous exhaust of at least 4 air changes/h (max 30 in summer, normal winter 15); in heat-deficient buildings the amount of supplemental heat is that required to provide continuous exhaust at the minimum rate; thermostatic control should be on the heat source; heat added to the incoming air; no recirculation. Heat required (BTU/h) = minimum rate cfm x temperature difference F (1.08 factor omitted in source; e.g. 700 cfm x 60 F = 42,000 BTU/h, so they use ~1.0). - [D5 Bates & Anderson, principles 2 and 5, worked example](https://bovine-ojs-tamu.tdl.org/bovine/article/view/1881/1873) (note: source's rule of thumb is rounded, the textbook factor is ~1.08)
- Broilers: the cold-weather program is designed primarily for moisture removal using a minimum ventilation rate; 1 gal of propane burned gives 6.8 lb (0.8 gal) of water and consumes 850 ft3/h of fresh air; tightness check: 1 cfm per ft2 floor and 0.13-0.15 in. w.c. (curtain) or 0.20-0.22 in. (solid) static pressure or fuel use becomes excessive; stir fans cut fuel 10-25 % by breaking temperature stratification. - [D8 Moon 2024 pp. 2-3](https://extension.msstate.edu/sites/default/files/publications/P2749_web.pdf)
- Odour needs about 4 ACH, roughly twice the moisture rate, so many systems are designed on odour; producers often run at the moisture rate and raise it only before workers enter. - [D7 AE-96 "Controlling Odor"](https://extension.purdue.edu/extmedia/ae/AE-96.html)
- Pitfalls: with unvented (combustion) heaters, increase moisture-control rate by about 20 %; buildings relying on animal heat alone must be filled to capacity. - [D7 Table 4 footnote](https://extension.purdue.edu/extmedia/ae/AE-96.html), [D5 principle 4](https://bovine-ojs-tamu.tdl.org/bovine/article/view/1881/1873)
- Purdue notes there is "no reliable equipment for sensing and controlling humidity in the corrosive environment of a livestock building" (1980s), so a minimum level of ventilation at all times is the safeguard - [D7](https://extension.purdue.edu/extmedia/ae/AE-96.html). The cabinet has RH sensors, so a humidity-driven minimum is possible.

### Inferences
- Cabinet equivalence: the "min fan speed" requirement is the same as the livestock minimum-ventilation fan; the sources recommend operating a fan at not too low an rpm (E-1760: >50 % rpm), which is relevant to the user's constraint that every fan is always at least at its minimum speed. Practical rule: compute the minimum airflow from the moisture the meat releases (kg/h) divided by the permitted humidity ratio difference between box and ambient air.
- For small ventilation rates the heat needed is Q = 0.33 W per (m3/h * K) (equivalent to the BTU rule; D5/D7 use 18 BTU/1000 ft3 F = ~0.33 W/(m3/h K) after unit conversion, this conversion is mine).

### Gaps
- No source quantifies variable-speed fan behaviour for 40 mm/120 mm PC fans; the numbers (10-20 % of rated capacity, >50 % rpm advice) are for 1980s AC livestock fans.

---

## 4. Energy-optimal humidity control; quantified trade-offs

### Takeaway
The biggest quantified lever is the humidity setpoint (and making it dynamic): relaxing a fixed 80 % RH to a process-based RH saved 18 % annual heating energy; and a higher humidity setpoint always saves energy, with diminishing return above 90 %. Better insulation/airtightness shifts more of the energy to dehumidification (up to 40 %), because the free condensation dehumidification disappears.

### Cited Findings
- Korner chrysanthemum simulations (De Bilt reference year, 1-ha Venlo glasshouse, blueprint setpoints 18.5 C heating / 19.5 C vent): annual energy 1.34 GJ/m2/yr with fixed 80 % RH (practice 1.41-1.55). Process-based RH regime saved 18 % annual vs fixed 80 %; savings vs fixed set points: 31.6 % vs 70 %, 18.2 % vs 80 %, 1.9 % vs 90 %, -0.9 % vs 99 % (regular temperature control). Per 12-week crops: planted 1 Feb 416 -> 332 MJ/m2 (regular), planted 1 Mar 267 -> 205; 1 June 58 -> 55. Up to 27 % saving (TI) / 23 % (regular) for March planting, and up to 40 % with temperature integration vs blueprint with 80 % RH. Effect of RH set point is small between 90 % and 99 %. - [D1 ch. 3.2 Tables 3, 5, Fig. 3-4, Results](https://edepot.wur.nl/27517)
- Mechanism of saving: reduced ventilation in winter (e.g. January vent opening 4.3 % -> 0.2 %, December 5.5 % -> 0.2 %; CO2 up from ~520 to ~800 ppm). Weekly mean RH was only slightly higher in winter (instantaneous RH swung more, with condensation); no saving in summer. - [D1 ch. 3.2 Table 6, Fig. 5-7, Discussion](https://edepot.wur.nl/27517)
- The 12-week trial result in a real experiment: 23.5 % energy saving and 39 % higher dry yield for combined temperature integration + humidity regime, "less than expected from simulations" (and dynamic humidity was not harmful). One-sentence conclusion: "morning dehumidification with a minimum pipe temperature" is an example of energy-consuming practice that the regime shows is unnecessary because morning condensation does not harm if leaves dry within a time span. - [D1 General Discussion pp. 200-202](https://edepot.wur.nl/27517)
- Minimum pipe temperature is applied by ~80 % of Dutch growers (2000) to improve climate and keep vents shut longer for CO2 supply, and is listed among energy-increasing measures. - [D1 Table 3 (intro)](https://edepot.wur.nl/27517)
- De Zwart: dehumidification by window opening consumed 219-236 MJ/m2/yr (about 11 % of 2.0 GJ/m2 total) in the reference single-glass greenhouse (measured by comparing humidity setpoint 85 % vs 100 %); for HORTIPLUS 320, for double glass 380, for double-coated double glass 450 MJ/m2/yr (40 % of primary energy). For the HORTIPLUS case dehumidification took 38.3 MJ/kg (325 MJ/m2/yr). Therefore savings estimated from reduced cover heat loss alone are "(highly) over-estimated" because ventilation for humidity compensates. - [D2 ch. 6 (Table 6.4, Table 6.6, pp. 134-139) and ch. 7 (pp. 166-168)](https://edepot.wur.nl/195238)
- With a thermal screen the absolute dehumidification energy stays about the same (240 vs 220 MJ/m2/yr) but its relative share increases because total energy drops ~20 %. - [D2 ch. 6](https://edepot.wur.nl/195238)
- Sealing: leaks (slit of 1 cm in 20 % of vents) increased energy only 1.6 % (32 MJ/m2/yr); uncontrolled ventilation reduces the controlled dehumidification share. - [D2 Table 6.4](https://edepot.wur.nl/195238)
- Vanthoor: a larger gutter height gave a more stable (buffered) climate, less ventilation for humidity control and lower energy; the heating setpoint is the dominant energy lever in the high-tech house (relative sensitivity of energy to Tair_boil_on = 2.77). - [D3 sec. 4.4.3-4.4.4](https://edepot.wur.nl/170301)
- Livestock: lowering heater thermostat 70 -> 60 F saves 45 % of the supplemental heat at 0 F; minimum ventilation 20 -> 30 cfm/sow costs +55 % heat at 0 F. Stir fans saved 10-25 % of fuel in broilers. - [D6](https://sanweb.lib.msu.edu/DMC/extension_publications/E1760/e1760-1984.pdf), [D8](https://extension.msstate.edu/sites/default/files/publications/P2749_web.pdf)
- Abstract-level only (not relied on): heat exchanger ventilation vs ventilation+heating, heat-pump dehumidifiers (see list above).

### Inferences
- "Lowest possible inside temperature" for a given RH target: because sources show energy falls steeply as the RH target is relaxed up to ~90 %, and that humidity control is the dominant reason for both ventilation and heat in winter, the energy-optimal rule is to ventilate at the minimum needed for moisture and heat only when fan speed would otherwise have to exceed a limit. For the cabinet: first raise fan speed (cost: sensible heat loss, but heater idle if ambient is mild) up to the maximum, only then add heater duty (which raises T and lowers RH).
- Mixed regimes: in cold ambient the optimum is "just enough ventilation, heat to keep the temperature floor"; in warm humid ambient the optimum is "minimum fan speed, as little heat as reaches target RH". A simple monotone strategy (fan first when ambient dew point < target dew point inside, heater first otherwise) follows from the psychrometrics, not from a source.

### Gaps
- No full-text source gives the optimal switch between more ventilation vs more heat as a closed-form rule (the Campen et al. 2003 comparison and Amani review were not accessible in full).
- Direct per-kg-water energy costs for ventilation-with-heating are only given for HORTIPLUS (38.3 MJ/kg).

---

## 5. Model equations and parameter values (vapour and heat balance)

### Takeaway
Greenhouse models use lumped state equations: capacity x d(VP)/dt = sum of vapour fluxes (canopy transpiration, fog, ventilation exchange, condensation on cover) and capacity x dT/dt = sum of heat fluxes. The one-line livestock version is a steady moisture and heat balance.

### Cited Findings
- Vanthoor (2011), Eq. 2.10: cap_VPAir * d(VPAir)/dt = MV_CanAir + MV_PadAir + MV_FogAir + MV_BlowAir - MV_AirThScr - MV_AirTop - MV_AirOut - MV_AirOut_Pad - MV_AirMech [kg m-2 s-1]; top compartment Eq. 2.11: cap_VPTop d(VPTop)/dt = MV_AirTop - MV_TopCov,in - MV_TopOut. Pipe temperature Eq. 2.9 includes boiler heat flux and radiation exchanges. Transpiration by the Stanghellini (1987) model. - [D3 ch. 2 sec. 2.3.2.2](https://edepot.wur.nl/170301)
- De Zwart (1996) Eq. 5.35-5.36: H_air,net = sum of heat fluxes to the air; dT/dt = H_air,net/(rho_air c_p,air V_air) with constant rho_air = 1.20 kg/m3 and c_p,air = 1000 J/(kg K); canopy leaf heat capacity 1.2e3 J/(K m2 leaf) (Stanghellini 1987). - [D2 sec. 5.x](https://edepot.wur.nl/195238)
- Korner approximations: lambdaE ≈ 12 LAI/(3 + r_iH2O) * ... Eq. 3 (Penman-Monteith simplified: 12*LAI/(3+ri)·[Ic/(rb·...)] ...), crop temperature minus air: Tc - Tair = 0.006 Ic + 0.08 (Th - Tair) - 0.25 VPD/gamma for Ic >= 10 W/m2, and 0.16 (Th-Tair) - 0.1 VPD/gamma at night; dew point function (Eq. 5) and leaf wetness (Tc - Tdp < 1.5 K wet, >= 2 K dry). - [D1 ch. 3.2 Eq. 3-6](https://edepot.wur.nl/27517) (equation typesetting garbled in extraction; use the source for exact form)
- Livestock steady balance: moisture produced (kg/h) = Q (m3/h) x (w_in_box - w_ambient); heat: P_heater + P_internal = UA (Tin - Tout) + 0.33 Q (Tin - Tout) with 18 BTU/(1000 ft3 F) - [D7 AE-96 worked example](https://extension.purdue.edu/extmedia/ae/AE-96.html). Air moisture content at 70 F/80 % RH = 0.96 lb/1000 ft3, at 10 F: 0.09 (saturation approx.), and "1000 ft3 of air at 60 F, 80 % RH holds 0.66 lb vapour, dew point 54 F". - same source
- Vanthoor model validation: RRMSE below the 10 % threshold for temperature, vapour pressure and CO2 in almost all cases; exceptions: vapour pressure in Texas winter 10.0 %, summer 12.8 %, Arizona at lowest ventilation rate 19.8 %; underestimation at low ventilation (ventilation function ignored the vapour pressure difference). - [D3 ch. 2 sec. 2.4.1, Table 2.3](https://edepot.wur.nl/170301)

### Inferences
- The cabinet model: V dw/dt = m_evap - Q rho (w_in - w_amb)/(1) with w the humidity ratio; V dT/dt equation with P_heater and 0.33 Q. Two time constants: air exchange (V/Q, with 0.18 m3 and e.g. 30 m3/h ~ 22 s) vs the tray/meat/wall thermal and moisture buffer (minutes to hours). Greenhouse sources note buffer capacity smooths humidity (D3 gutter height).

### Gaps
- Parameter values for condensation on a small cabinet's wall, or for a moisture-releasing meat surface, are not in these sources.

---

## 6. Reported controller performance (RH error)

### Takeaway
Little hard controller-performance data was found in the open full texts: simulations only report average RH or energy; the livestock bulletins give practical bands (50-70 % RH).

### Cited Findings
- Korner regime: weekly mean RH close to the fixed-80 % case; instantaneous 5-min RH "fluctuated much more" with the dynamic regime, often reaching saturation/condensation (Fig. 6-7) by design (hard limits are leaf wetness hours, RH 93 % for 48 h). - [D1 ch. 3.2 Results](https://edepot.wur.nl/27517)
- Vanthoor model accuracy on RH/vapour pressure: RRMSE mostly <10 % (see Q5); the quoted measurement-box accuracy in the same section is 1.4 % (temperature), 2.8 % (RH) and 7.2 % (CO2) as RRMSE - context is the measurement error, not controller error. - [D3 ch. 2 discussion](https://edepot.wur.nl/170301)
- AHDB tomato nursery: "reasonable" overnight humidity but "things were a bit too close for comfort" -> minimum pipe floor added; numbers of RH error not given in text (graph only). - [D9](https://potatoes.ahdb.org.uk/knowledge-library/good-humidity-control-in-glasshouses-how-to-achieve-better-results)
- Livestock: target RH bands 50-70 % (swine, broiler); litter condition watched; no ± error figures. - [D6](https://sanweb.lib.msu.edu/DMC/extension_publications/E1760/e1760-1984.pdf), [D8](https://extension.msstate.edu/sites/default/files/publications/P2749_web.pdf)

### Gaps
- No ±RH% controller accuracy for any heated+ventilated enclosure was found in the full texts; the user's own sensors will have to establish it (the sensor accuracy figure, 2.8 % RRMSE, is not controller accuracy).
- Drying chambers / food storage rooms: I found no full-text source on humidity control with heat+ventilation in these (search focus was greenhouse and livestock); no claim made.

---

## Practical summary for the cabinet (inferences, not source claims)
1. Structure: two proportional channels combined with MAX (De Zwart) - humidity request drives fans, temperature/heat floor drives heater; heater deadband kept below the fans' temperature trip by 0.5-1 K (AHDB) / 4-6 F (E-1760).
2. Continuous minimum-speed fan sized for moisture (Purdue/E-1760); avoid timers; keep the 120 mm fans above a speed at which they truly move air (E-1760 >50 % rpm rule for AC fans, not validated for DC fans).
3. Dynamic RH setpoint (60 % day / 65 % night) is consistent with Korner's finding that relaxing a fixed RH target saves the largest share of energy, with saturation above ~90 % giving little further gain.
4. Raise the vent (fan) threshold when RH is comfortably below target (AHDB: +0.5 C per 5 % RH drop) so as not to waste heat/air; use an RH-dependent heat floor only when RH is within ~5 % of the limit (AHDB 75/85/90 % -> 25/35/40 C pipe table).
5. Separately handle warm-humid ambient (ventilation cannot help; only heating lowers RH) by thermal limits on inside temperature.
