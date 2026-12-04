# Chamber uniformity: airflow, inlet/outlet layout, heating, cold glass; implications for two extract fans

Note on geometry: per user correction, ALL holes are 120 mm diameter (2 floor inlets, 2 board holes, 3 holes in cabinet top under the 120 mm fans), not 130 mm. Nothing below depends on the 130 value.

## Documents read in full text (7) and how

Method honesty: items 1, 3, 4, 5 were downloaded as PDF/HTML and text-extracted, then read in the relevant parts (grep + targeted section reads, not every line of every page). Item 2 (Numberg thesis, 232 pp) was read as abstract, intro and literature review (ch. 1-2) only; the experimental chapters were NOT read. Items 6-7 were read through WebFetch page-extraction (a model summary of the full page, not my own line-by-line read); treat their numbers as less verified.

1. Putri, Putri, Lubis, "Analysis of Temperature and Airflow Distribution during Carrot Drying Using a Tray Dryer Based on CFD Simulation", J. Keteknikan Pertanian 13(4), 2025. https://journal.ipb.ac.id/jtep/article/download/66638/32116 . Sections: abstract, methods, 3.1 measurement, 3.2.1-3.2.6 six cases, 3.3 validation, conclusion.
2. Numberg, G.P., "An experimental and numerical investigation of mixed convection in rectangular enclosures", PhD thesis, McMaster, 1994. https://macsphere.mcmaster.ca/bitstream/11375/8780/1/fulltext.pdf . Sections: abstract, ch. 2 definitions of Ar/Ri and literature review (2.2). Results chapters not read.
3. Misha, Mat, Ruslan, Salleh, Sopian, "A Study of Drying Uniformity in a New Design of Tray Dryer", J. Adv. Res. Fluid Mech. Thermal Sci. 52(2), 2018, 129-138. https://semarakilmu.com.my/journals/index.php/fluid_mechanics_thermal_sciences/article/download/2990/1650/15314 . Sections: 1-3 (method, drying experiment, simulation, Tables 1-3).
4. Peng, Wang, Shen, Yang, "Optimized cabinet parameters for drying lithium-ion batteries based on coupled fluid-thermal field analysis", Frontiers in Physics, 2023. https://frontiersin.org/journals/physics/articles/10.3389/fphy.2023.1143477/pdf . Sections: 2 model, 3.1 results, 3.2 factors (inlet velocity, door gap), 4 conclusion.
5. Vouriot, Higton, Linden, Hughes, van Reeuwijk, Burridge, "Uniformly distributed floor sources of buoyancy can give rise to significant spatial inhomogeneities within rooms", Flow (Cambridge), 2023; arXiv 2302.01008. https://arxiv.org/pdf/2302.01008 . Sections: abstract, 1 intro, 3.1-3.2 results (inlet/outlet relative position).
6. Sileshi, Hassen, Adem, "Simulation of mixed-mode solar dryer with vertical air distribution channel", Heliyon 8(11):e11898, 2022. https://pmc.ncbi.nlm.nih.gov/articles/PMC9713333 . Sections 2.1-2.4, 3.1-3.2 (via WebFetch).
7. Seok, Kim, Kim, Kim, "Optimization of operating conditions for egg setters using CFD simulations", Poultry Science 104(12):105897, 2025. https://pmc.ncbi.nlm.nih.gov/articles/PMC12549547/ . Methods, results, conclusion (via WebFetch).

## Documents seen only as abstracts / search snippets (NOT read; do not rely on)
- Amanlou & Zomorodian 2010, J. Food Eng. 101:8-15 (fruit cabinet dryer, side plenum, 7 geometries) - abstract/citing papers only; full text paywalled.
- Darabi et al. 2015, J. Food Sci. Technol. (separate tray entrances; link.springer.com redirected to login) - snippet only.
- Gai et al. 2024, heat-pump cabinet dryer baffles, ANU repository (snippet: top inlet/middle outlet/4 deg baffle improved flow and temperature uniformity by 52.7% and 85.3% vs original) - not fetched.
- Misha et al. core.ac.uk tray dryer papers (235647882, 235641319, 480425262) - HTTP 403; only search snippets.
- Brecht et al. 2003 (incubator air speed/temperature gradients, adaptive airflow control, ~3% more readings in target) and Li et al. 2026 tunnel incubator (max 0.84 C within trolley) - snippets only.
- IEC 60068-3-5:2018 and 60068-3-7:2020 - table of contents/scope only; no uniformity limits or Weiss/Binder/ESPEC notes obtained.
- Fisher 1995 (Illinois), MIT stratification (Ar, mixing vs displacement), Rees & Haves (Ar 0.2-2 displacement) - snippets only.
- Mathioulakis 1998 - not found.

---

## Q1. Quantified effect of airflow rate on spatial temperature/humidity spread

### Takeaway
I found no study giving a clean table of spread vs total flow for a small cabinet. The evidence is qualitative-to-weak: higher flow generally improves uniformity in dryers with heated supply air, but one incubator CFD found the opposite (more wall loss, more uneven), and obstruction/recirculation can persist at higher flow.

### Cited Findings
- Carrot tray dryer CFD (50/60/70 C x 2 and 3 m/s): temperature and airflow were non-uniform, especially middle and upper sections; at 50 C raising flow 2 to 3 m/s did not fix it ("hot airflow remained suboptimal even at higher airflow velocities"); conclusion nevertheless says higher velocities gave more uniform temperature, best case 70 C/3 m/s, judged only visually from contours. The paper itself says no SD or CV was computed and that its 1.41-3.82% (temp) and 0.5-2.41% (velocity) errors are model validation, not uniformity. Lower trays remained poorly ventilated at all cases. - [Putri 2025 s3.2-3.3, conclusion](https://journal.ipb.ac.id/jtep/article/download/66638/32116)
- Battery drying cabinet: lowest temperature in the load rose monotonically with inlet velocity over 3.5, 4, 4.47, 5, 5.5 m/s; optimised case (5.5 m/s plus larger gaps) raised the coolest-point temperature by 10 K at 1800 s and 16 K at 2400 s vs basic. Velocity in the dead gap between trays was ~0.1 m/s (mean uy -0.13 m/s, SD 0.08) in the basic case, -1.5 m/s optimised. Metric was coolest-spot heating rate, not steady spread. - [Peng 2023 s3.1-3.2](https://frontiersin.org/journals/physics/articles/10.3389/fphy.2023.1143477/pdf)
- Solar dryer with vertical distribution channel, inlet 0.5 m/s: top vs bottom tray velocity deviation 0.01-0.02 m/s around mean ~0.11 m/s, and 2% RH variation between top and bottom trays (abstract); only one flow tested, so no flow-sensitivity. - [Sileshi 2022 s3.1](https://pmc.ncbi.nlm.nih.gov/articles/PMC9713333)
- Egg setter CFD (80/100/120 RPM fan): higher fan speed raised internal velocity but LOWERED mean temperature (e.g. 14 levels 37.81 / 35.27 / 32.38 C) and the authors report distribution became "more uneven" (attributed to wall heat loss); humidity rose with fan speed (e.g. 70.86 -> 73.76% RH). Paper concludes 80 RPM gave best temperature uniformity. Caveats: tables 7-9 contain identical numbers and validation settings are inconsistent in the text; fetched via page summary. - [Seok 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12549547/)
- Kenaf tray dryer: per-tray drying rate correlates with simulated mean velocity 2 cm above tray (R2 0.96, y = 2.705x - 0.235); final moisture ranged 14% (tray 4) to 39% (tray 18) under 1.5 m/s inlet; sheltered trays saw 0.15-0.27 m/s vs 0.8 m/s at best tray. So uniformity of local velocity, not total flow, set the moisture spread. - [Misha 2018 s3.1-3.2, Tables 1-3](https://semarakilmu.com.my/journals/index.php/fluid_mechanics_thermal_sciences/article/download/2990/1650/15314)

### Inferences
- In a closed chamber the controlled quantity that governs RH spread is local velocity over the product, which is a fraction of total throughput; more total flow helps only if it reaches stagnant zones.
- Where the supply air is hotter than the walls/ambient (as with heater pads plus a cold glass door), higher throughput increases heat loss/advected cooling asymmetry (egg setter result). Not directly transferable but a caution against assuming "max flow = max uniformity".

### Gaps
- No paper found with spread (max-min or SD) tabulated against flow rate for a closed cabinet of ~0.2 m3. No humidity-spread-vs-flow data except the 2% RH top/bottom (single flow) and the egg setter RH trend.

---

## Q2. Inlet/outlet placement, short-circuiting, obstructions over inlets

### Takeaway
Relative position of low inlet and high outlet matters even for "well-mixed" textbook cases; flow accelerates toward the outlet and leaves remote/low regions weakly ventilated. Direct evidence on trays covering floor inlets is absent; the closest are baffle/tray-arrangement studies.

### Cited Findings
- Heated-floor room with low inlet and high outlet: same bulk flow rate in both layouts, but with inlet and outlet at opposite ends a dead zone forms in the upper part of the room with significant horizontal variation (age-of-air analysis); single-ended layout gave full-room overturning. Cold inlet air forms a rising fountain near the inlet then a floor gravity current that is warmed by the floor. Authors: bulk-flow predictions fine, but average values mislead about local exposure. Small-scale experiments plus CFD, not a dryer. - [Vouriot 2023 abstract, s3.2](https://arxiv.org/pdf/2302.01008)
- Carrot tray dryer: vortices/recirculation from internal structure; velocity increases upward toward outlet (mean 1.96 m/s near outlet) and lower regions get weaker flow. - [Putri 2025 s3.2.1, 3.2.6](https://journal.ipb.ac.id/jtep/article/download/66638/32116)
- Kenaf dryer: staggered trays were used because in the existing layout the second column was blocked by the first (poor distribution); an inclined wall/baffle at the inlet pushed more air to top and bottom trays (highest velocities at trays 1 and 7); without the baffle less air reached the top tray. Outlet channel velocity 8.9 m/s vs trays 0.15-0.8 m/s shows flow concentrates at the exit. - [Misha 2018 s2, s3.2](https://semarakilmu.com.my/journals/index.php/fluid_mechanics_thermal_sciences/article/download/2990/1650/15314)
- Battery cabinet: skewed inlet gave an asymmetric temperature field (up to 70 K difference across one plane, left vs right); a free gap in front of the load gathers flow and drives it through the load; coolest zone sat where velocity was lowest. - [Peng 2023 s3.1-3.2](https://frontiersin.org/journals/physics/articles/10.3389/fphy.2023.1143477/pdf)
- Abstract-only (unread): baffle/inlet-outlet layout study reports top inlet/middle outlet/4 deg baffle best (+52.7% flow uniformity, +85.3% temperature uniformity) - Gai 2024 (ANU repository, not read).

### Inferences
- In our cabinet the inlet-over-board-hole geometry (floor hole directly under board hole, 120 mm each) invites a direct vertical jet/short-circuit path through the front of the chamber, particularly with trays 30 mm above the floor channelling air sideways; the studies show stagnant regions form away from the main inlet-outlet line (corners, upper back/left, near glass). Evidence for this specific layout is by analogy only.
- Obstruction over the inlet: no study found; the baffle results suggest a deflector that redirects jets sideways improves reach, which trays on blocks partly do.

### Gaps
- No full text found on short-circuiting quantification (fraction of flow bypassing the load) or trays directly over floor inlets.

---

## Q3. Buoyancy vs forced convection (Ar/Ri) regimes

### Takeaway
Literature threshold: buoyancy matters for Ri above ~0.1 and dominates above ~1 (Ar ~0.2 in one cavity). Real dryer papers mostly assume forced flow without computing Ri; I could not extract a velocity at which forced flow dominates for a cabinet like ours, but a simple estimate below is flagged as my own.

### Cited Findings
- Ar/Ri defined as buoyant/inertial force ratio; in one reviewed cavity study buoyancy dominated for Ar > ~0.2 and inertia below it; another found buoyancy significant for Ri > 0.1 and very strong for Ri > about 1. Numberg's own opposing-flow enclosure experiments (Re 800-1300, Gr up to 2.4e10) covered Ar ~0, 1, 10, 20; CFD (low-Re k-epsilon, Fluent) was adequate for isothermal and buoyancy-dominated cases but struggled at intermediate Ar, where prediction was momentum-dominated while experiments showed a balance. - [Numberg 1994 abstract, s2.2.1](https://macsphere.mcmaster.ca/bitstream/11375/8780/1/fulltext.pdf)
- Kenaf paper treats 1.5 m/s axial-fan flow as "high velocity and not influenced by temperature" so steady-state forced model used; natural flow depends on temperature gradients. - [Misha 2018 s3.2](https://semarakilmu.com.my/journals/index.php/fluid_mechanics_thermal_sciences/article/download/2990/1650/15314)
- Solar dryer modelled as natural convection, Ra = 1.95e10 (turbulent), velocity ~0.11 m/s over trays. - [Sileshi 2022 s2.2.2, 3.1](https://pmc.ncbi.nlm.nih.gov/articles/PMC9713333)
- Heated-floor room: where inflow is buoyancy-driven, flow is naturally forced by buoyancy and the room-scale circulation is coupled to it; distributed floor heat does not guarantee mixing. - [Vouriot 2023 s3.2](https://arxiv.org/pdf/2302.01008)
- Abstract-only: displacement ventilation Ar typically 0.2-2 (Rees & Haves, snippet).

### Inferences (own calculation, not from a source; verify)
- Ri = g*beta*dT*L / U^2. For L ~0.68 m, dT between hot floor pads and air ~10-20 K (beta ~3.3e-3 1/K): g*beta*dT*L ~ 0.22-0.44 m2/s2. Using the 120 mm inlet jet velocity U = Q/A: a 120 mm hole is 0.0113 m2, so U ~0.5 m/s needs ~20 m3/h... i.e. ~5.6 L/s through one hole is U=0.5; at a single-hole U ~1 m/s Ri ~0.2-0.4 (mixed), at U ~0.3 m/s Ri ~2.5-5 (buoyancy-dominated). So low-flow operation is likely buoyancy-dominated (heated-floor plume rising, cold glass falling), and forced jets only dominate when hole velocity is roughly >1 m/s. But bulk chamber velocity (U ~Q/(0.76x0.34) = 0.26 m2) is far lower than hole velocity, so buoyancy can still dominate away from the jets. Treat as order-of-magnitude.

### Gaps
- No cabinet-scale study provided a measured crossover velocity; Numberg experimental results chapters unread.

---

## Q4. Cold surfaces (glass) effect on uniformity

### Takeaway
I found no full-text study that quantifies glazing/cold-wall effect on uniformity in a dryer/incubator. Indirect: wall heat loss increases non-uniformity at higher flow (egg setter); in the kenaf dryer the wall U value 4 W/m2K was modelled but not isolated.

### Cited Findings
- Egg setter: higher fan speed gave lower mean temperature and "more uneven" distribution, attributed to heat loss through walls. - [Seok 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12549547/)
- Kenaf dryer chamber walls: hollow polycarbonate, modelled wall coefficient 4 W/m2K vs 34 C ambient, glass roof; no cold-wall sensitivity reported. - [Misha 2018 s2](https://semarakilmu.com.my/journals/index.php/fluid_mechanics_thermal_sciences/article/download/2990/1650/15314)
- Battery cabinet: coolest zones occur away from the heated/ventilated region, temperature decreasing from exterior to interior; walls modelled uniform thickness. - [Peng 2023 s3.1](https://frontiersin.org/journals/physics/articles/10.3389/fphy.2023.1143477/pdf)
- Search-snippet only: cold windows cause downdraught and larger vertical stratification (Vosa, Ferrantelli, Kurnitski, Aalto) - not read.

### Inferences
- Single glazing at the front doors will drive a downward boundary-layer flow onto the front-low sensor region (our front-low sensor is inside the glass); expect the front-low reading to be coolest/most humid-condensation-prone. This is physics reasoning, not from a read source.

### Gaps
- Magnitude of glass-induced temperature/RH gradient: not found in any fully read source. Needs a dedicated search (window downdraught papers) or on-device measurement.

---

## Q5. Uniformity metrics and acceptable values

### Takeaway
Papers use heterogeneous metrics (visual contours, coolest-point heating rate, per-tray mean velocity, % error vs experiment). No acceptable threshold for food chambers found; climate chamber standards were not obtained.

### Cited Findings
- Putri 2025 explicitly says uniformity should be assessed by SD or coefficient of variation, which it did not compute; validation error is not uniformity. - [Putri 2025 s3.3](https://journal.ipb.ac.id/jtep/article/download/66638/32116)
- Peng 2023 deliberately uses history of the lowest temperature in the load (heating rate) rather than steady-state homogeneity; also mean and SD of velocity over an 8x9 point array. - [Peng 2023 s4](https://frontiersin.org/journals/physics/articles/10.3389/fphy.2023.1143477/pdf)
- Misha 2018: per-tray mean velocity 2 cm above product and resulting final moisture spread (14-39% w.b.). - [Misha 2018 Table 1, 3](https://semarakilmu.com.my/journals/index.php/fluid_mechanics_thermal_sciences/article/download/2990/1650/15314)
- Vouriot 2023: scaled temperature/age of air relative to a well-mixed reference. - [Vouriot 2023 s3](https://arxiv.org/pdf/2302.01008)
- Snippet only: temperature uniformity index 0.99 (empty coffee dryer, IJACSA 2026); max within-trolley difference 0.84 C (Li 2026 incubator).

### Inferences
- For the controller, a practical metric is max-min (and SD) over the three sensors for T and absolute humidity, plus time-in-band; consistent with sensor set.

### Gaps
- IEC 60068-3-5 / Weiss/Binder/ESPEC uniformity definitions and limits: not obtained (only scope pages).

---

## Q6. Implications for the controller; asymmetric extraction (fan 1 back/low-power vs fan 2 top)

### Takeaway
No source tests two extract groups with different split. Weak evidence suggests (a) do not assume max total flow is best; (b) uniformity is set by where flow reaches stagnant zones, so changing the split to move the dominant outlet path should be tested by the on-device sensors rather than assumed; (c) low flow leaves buoyancy in charge, which favours stratification (hot/dry up, cooler/humid low front).

### Cited Findings
- Flow accelerates toward the outlet and lower/remote zones starve (Putri 2025); stagnant gap zone coincides with the coolest spot (Peng 2023); inlet-outlet relative horizontal position changes dead-zone location even at equal flow (Vouriot 2023). Sources as in Q2.
- Egg setter: fan speed has an optimum, not a maximum, for uniformity. - [Seok 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12549547/)
- Abstract-only: active/adaptive airflow-pattern control in incubators improved spatiotemporal temperature distribution only modestly (~3% more readings in range; Brecht 2003, not read).

### Inferences (hypotheses for the controller; not established by sources)
- Fan 2 (3x120 mm, top box, 3 top holes, strong draw) will pull air up through the two board holes above the floor inlets; the most direct path is floor inlet -> board hole through the trays' edges, so total flow raises the short-circuit fraction. Fan 1 (40 mm, back of plenum) draws along the plenum toward the back, biasing the board-hole flow and the back-high region where the back-high sensor sits. Raising fan 1 relative to fan 2 plausibly pulls more chamber air to the back/top-left; raising fan 2 favours front/centre. Use sensors: if back-high is hotter/drier than front-low, favour fan 1 share to move flow toward front? Direction cannot be settled from literature; run a short on-device step test and use spread (max-min of T and absolute humidity) as the objective.
- Suggested policy: minimise sensor spread subject to fan minimum; do not default to maximum flow; periodically alternate the split (analogous to semi-continuous/turning strategies that improved uniformity in Misha 2018 and Seok 2025) to average out persistent dead zones.

### Gaps
- No study of asymmetric extraction with two outlet groups. No quantitative data on a 40 mm plenum extract. Recommend validating with the project's own flow model (worker/public/flow.js) and sensor spreads.
