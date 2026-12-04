# Temperature and humidity homogeneity in a small ventilated heated cabinet (biltong box)

Research note. Web evidence on this exact geometry is thin; most numbers below are either (a) cited from adjacent literature or (b) my own back-of-envelope calculations, clearly labelled as Inferences. Calculation basis: chamber 0.76 x 0.68 x 0.34 m (V = 0.176 m3, horizontal cross-section 0.258 m2), 120 W heat into air, rho*cp = 1206 J/m3K, beta = 1/290 K, L = 0.68 m, two 120 mm openings (about 0.0113 m2 each, 0.0226 m2 total).

## 1. Mixed convection: buoyancy vs forced flow (Archimedes/Richardson), stratification

### Takeaway
Ar = g*beta*dT*L/U^2 is the right ratio, but published thresholds are inconsistent (about 0.1 forced-dominated, about 1 mixed, >>1 buoyancy-dominated). In this cabinet the bulk flow is almost certainly buoyancy-dominated or mixed at any realistic fan flow, so the heater plumes and the cold glass shape the pattern as much as the fans do.

### Cited Findings
- Rule of thumb: Ar << 1 forced convection dominates, Ar >> 1 natural convection dominates, Ar ~ 1 mixed — [Wikipedia: Combined forced and natural convection](https://en.wikipedia.org/wiki/Combined_forced_and_natural_convection)
- A CFD study of air-conditioned rooms with mixing air distribution derived a critical Archimedes number of 0.11 for separating forced from mixed convection (search-result summary; paper not opened) — [ETC proceedings paper 455](https://torroja.dmt.upm.es/congresos/etc_15/proceedings/documents/455.pdf)
- Ar alone does not determine the large-scale structures; the Rayleigh number also matters, and some authors use modified Ar (Gr/Re^2.5), so thresholds are not transferable between definitions — [Kuleuven preprint (Korner et al.)](https://lirias.kuleuven.be/bitstream/123456789/622407/1//2018_IJTS_KK_TvH_BB_Preprint.pdf) and [core.ac.uk 440774488](https://core.ac.uk/download/440774488.pdf) (from search summaries; not fully read)
- Fisher's ventilated-room experiments: mixed convection is bounded by forced limit (Nu ~ Re^0.8) and natural limit (Nu ~ Ra^0.25) — [AIVC airbase 11621](https://www.aivc.org/sites/default/files/airbase_11621.pdf)
- Displacement-type systems (supply low, extract high) with internal heat sources develop turbulent buoyant plumes and a stratified vertical temperature profile; a stratification height exists where plume volume flux equals supply flow, above which entrainment mixes the layer. Extended (area) sources entrain more and spread at larger angle than point sources — [Aalborg: Thermal Plumes in Ventilated Rooms](https://vbn.aau.dk/files/196889292/Thermal_Plumes_in_Ventilated_Rooms.pdf), [Aalborg: Temperature Distribution in a Displacement Ventilated Room](https://vbn.aau.dk/ws/files/197167244/Temperature_Distribution_in_a_Displacement_Ventilated_Room.pdf)
- Comfort-standard stratification limit (head-to-foot) is 3 K per ASHRAE 55-2010 (from search summary) — see search result [Aalborg/ASHRAE context above]; I did not open ASHRAE itself.

### Inferences
- Ar scaling for this box (my calc): with all heat P into air and bulk velocity U = Q/A, dT = P/(rho cp Q), so Ar = g*beta*L*P*A^2/(rho*cp*Q^3) ≈ 1.5e-4/Q^3 (Q in m3/s) for P = 120 W. Results: Q = 50 m3/h (0.0139 m3/s) -> dT 7.2 K, U 0.054 m/s, Ar ≈ 57; 100 m3/h -> dT 3.6 K, Ar ≈ 7; 200 m3/h -> dT 1.8 K, Ar ≈ 0.9; 400 m3/h -> dT 0.9 K, Ar ≈ 0.11. So forced flow dominates (Ar < 0.1–0.2) only at roughly 400 m3/h (about 2300 air changes/h, bulk 0.43 m/s), which three 120 mm fans working against a plenum and two 120 mm holes will not deliver. Ar goes as Q^-3: doubling flow cuts Ar by 8x.
- Inlet-jet view: at 50 m3/h the vent velocity is about 0.6 m/s; with local plume dT of 3–5 K above the trays, Ar_local ≈ 0.2–1, i.e. mixed. So at the vents forced flow is comparable with buoyancy, but across the open chamber buoyancy wins.
- Expect an upward-biased pattern: warm air rising off the trays through the middle (where meat hangs) toward the two top holes, cooler air lingering low and near the glass. Spread therefore is likely dominated by vertical stratification (top warmer than floor) plus front-low cold zone, consistent with the front-low / back-high sensor placement.
- Simplest bulk-mixing estimate: dT_air_rise = P/(rho cp Q) is an upper bound on inlet-to-outlet spread; actual in-chamber spread is typically a fraction of it if the flow is well mixed, and can exceed it where dead zones occur.

### Gaps
- No source found giving an Ar threshold for an enclosure of this size with floor heating plus top extraction; thresholds above come from room-scale studies. A small-scale CFD (the repo's flow.js) or smoke test would be needed.
- Heiselberg/Awbi correlations for plume or wall-jet behaviour were not retrieved.

## 2. Effect of airflow rate on spread; diminishing returns

### Takeaway
Raising Q lowers the air temperature rise as 1/Q, so spread falls steeply at first and then flattens once other contributors (glass heat loss, local plumes, tray surface temperature differences) dominate. Humidity spread follows temperature spread; moisture load adds a separate small AH gradient.

### Cited Findings
- A cabinet-dryer CFD study with top inlet, middle outlet and 4 degree baffle improved flow uniformity by 52.70 % and temperature uniformity by 85.32 % over the original layout — i.e. layout changes can beat raw flow increases — [Gai, Zhang, Wang 2024 (ANU repository)](https://openresearch-repository.anu.edu.au/entities/publication/b0413489-cc3b-46d3-a163-553813cd237e)
- A multi-tray cabinet dryer was reported with a uniform air velocity range of 0.82–1.9 m/s after optimising supply-fan position (search summary) — [Springer, s13197-013-0983-1](https://link.springer.com/article/10.1007/s13197-013-0983-1) (not fully read; attribution uncertain)
- Mixed-mode solar dryer CFD: tray velocities about 0.11 m/s mean, deviations 0.01–0.02 m/s, top-to-bottom RH variation about 2 %, trays about 5 K above ambient — [Heliyon 2022 CFD, PMC9713333](https://pmc.ncbi.nlm.nih.gov/articles/PMC9713333)
- Fan-forced vs natural-convection lab incubators (vendor-grade, not peer reviewed): natural convection spatial variation about ±0.5–0.8 °C at 37 °C when loaded; forced convection ≤ ±0.3 °C — [CASRAI guide](https://casrai.org/guides/what-is-a-bacterial-incubator)
- Mapping of a forced-air egg incubator found a front-to-back-left spread of 37.3–38.2 °C (0.9 K) and air speeds 0.6 m/s (front) to 1.8 m/s (near fan), i.e. uniformity is limited by obstruction by load even with a fan — [Auburn thesis](https://etd.auburn.edu/handle/10415/8866)
- A dry-aging guide: too much airflow dries the surface too fast, too little leaves humid dead zones (vendor/guide; qualitative) — [US patent 12601533 and related dry-ager material](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/12601533)

### Inferences
- Table of dT = 120 W / (1206 * Q): 30 m3/h -> 12 K; 50 -> 7.2 K; 100 -> 3.6 K; 200 -> 1.8 K; 400 -> 0.9 K. The marginal gain from doubling Q halves each time (7.2 -> 3.6 saves 3.6 K; 3.6 -> 1.8 saves 1.8 K). Beyond about 150–200 m3/h the bulk rise is below the glass- and plume-driven contribution (1–3 K observed), so returns diminish.
- But the heater is likely thermostat-limited: at 15–18 °C inside the actual average heater power is below 120 W, so real dT is smaller than the table; the table is a worst case.
- Biltong needs gentle air (surface drying). Higher Q at fixed set-point does not change AH spread much but raises evaporation rate; the right target is uniformity per unit airspeed, which favours distribution fixes (below) over simply more flow.

### Gaps
- No measured spread-versus-Q curve for a cabinet of this size was found. The Q-scaling above is calculation only; the user's sensors plus fan-speed logging could fit it.

## 3. Short-circuiting, dead zones, inlets under heated trays, glass door effects

### Takeaway
With inlets directly under heated trays and nearly floor-covering trays, air is forced to turn through a narrow gap and then rises; heated air tends to go straight up the mid region while corners and the glass door zone are poorly swept. The glass is a cold wall that cools adjacent air, makes it sink, and raises local RH.

### Cited Findings
- Single glazing U ≈ 4.8–5.8 W/m2K; 4 mm single glazing listed at 5.8; solid timber door 3 W/m2K — [Designing Buildings: Single glazing](https://www.designingbuildings.co.uk/wiki/Single_glazing), [Designing Buildings: U-values](https://www.designingbuildings.co.uk/wiki/U-values)
- Cold single glazing causes room air to fall; one planning document describes downdraught exceeding 2 m/s in the building context (qualitative, building scale) — [Camden planning document](https://camdocs.camden.gov.uk/CMWebDrawer/Record/2990877/file/document)
- Cabinet dryers: uneven airflow is the main cause of uneven drying; inlet/outlet position, baffles and tray spacing are the main levers, with flow parallel to the trays giving the best distribution in one study — [PMC / journal results via search](https://pmc.ncbi.nlm.nih.gov/articles/PMC9713333), [IPB journal](https://journal.ipb.ac.id/jtep/article/download/66638/32116)
- Dry-aging fridge patent feeds air from both sides and varies port size/number/spacing so the supply does not decay along the channel — [US 12601533](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/12601533)
- Fixed-bed dryers show preferred airflow channels develop; periodic reversal disrupts them — [IJABE peanut reversing dryer](https://ijabe.org/index.php/ijabe/article/download/6354/pdf)

### Inferences
- Glass heat loss (my calc): glass area up to 0.52 m2 (full door), U = 5.8, inside-outside 7 K -> about 21 W, around 18 % of 120 W heater power. The inner glass surface temperature sits at about 75 % of the way from air to outside temperature (Rsi 0.13 of total 0.172 m2K/W), so with outside 10 °C and inside 17 °C the glass is about 11.8 °C, i.e. 5 K colder than the air. A natural-convection boundary layer on a 0.68 m cold vertical surface at that dT gives roughly 0.1–0.2 m/s downflow (my estimate, not sourced). This plausibly causes the front-low cold, high-RH zone. Replacing or covering the glass (insulating film, foam panel except for a viewing strip, double glazing) cuts the cold wall dT by about 2–3x.
- Dead-zone candidates: far corners at the back-bottom and behind the meat where the downdraught from the glass would have to turn; below-tray void between 30 mm blocks; space between meat and the top board away from the two holes.
- The two top holes are at left/right halves; the middle between them (above the centre bar) is a stagnation region for extraction, so the central meat position may be a plume-and-stagnant zone.

### Gaps
- No source quantifying cold-wall downdraught velocity for small cabinets (Heiselberg formula not retrieved).
- No data on short-circuiting for floor-vent / top-hole pairs in cabinets this size; flow.js CFD in the repo is the available model.

## 4. Fan split (back 40 mm vs top 120 mm) and fan pressure capability

### Takeaway
The top 120 mm fans move far more air at low pressure; a 40 mm fan can give higher static pressure at low flow but only a small volume flow. A split determines where the plenum suction is strongest, i.e. which of the two holes is drawn on more. Uneven suction between the left and right holes unbalances the two floor-vent flows.

### Cited Findings
- DigiKey listings: 40 mm 12 VDC fans around 4–14 CFM; 120 mm 12 VDC fans about 72–120 CFM (airflow only, free-air) — [DigiKey datasheets (GlobalSpec)](https://datasheets.globalspec.com/ds/75/DigiKey/pg22)
- CUI CFM-40V series datasheet carries static-pressure vs flow curves for 40 mm fans (not read in detail) — [DigiKey datasheet list](https://datasheets.globalspec.com/ds/75/DigiKey/pg3)
- Example static-pressure ratings of PC-type fans: 70.4 Pa at 2600 rpm, 206 Pa at 11700 rpm (frame size unstated) — [Lubi Electronics](https://www.lubielectronics.com/products/9g1224h102)

### Inferences
- Free-air flow ratio 120 mm:40 mm is about 10:1 to 20:1 (e.g. 80 CFM vs 8 CFM = 136 vs 14 m3/h). Three 120 mm fans at 100% would be about 400 m3/h free-air, but through two 120 mm holes plus the box resistance the operating point will be much lower; the box is a low-resistance system (a few Pa), so large fans run near free-air flow and speed (PWM %) is the real knob.
- The 40 mm fan at the plenum back creates a local suction at one end; the nearer hole will be favoured, tilting flow towards the back. Because the three top fans draw from the plenum centre/top, they can even out the suction, so a weak back fan plus strong top fans is better balanced than the reverse.
- Practical rule: keep the two hole flows equal (within about 10 %); any inlet-side asymmetry has a flow/ dT penalty proportional to the imbalance.

### Gaps
- Actual fan curves of the specific fans used were not found; operating flow of the assembled box is unknown. The user should measure vent velocity with an anemometer or infer from dT.

## 5. Industrial and climate-chamber practice and uniformity specs

### Takeaway
Industrial dryers and chambers achieve uniformity with high air change rates, perforated distribution plates, baffles, directional guides, circulation fans and periodic flow reversal. Typical stated chamber uniformity is a few tenths of a K to ±2 K and ±2.5–3 %RH.

### Cited Findings
- Vendor chamber specs: temperature fluctuation ±0.5 °C, uniformity ±1.5 °C (up to ±2.0 °C for larger chambers), humidity ±3 %RH — [CVMS climatic brochure](https://issuu.com/digital-nyts/docs/cvms-climatic-testing-brochure_v7web_2_)
- TestEquity 101H: ±0.5 °C control tolerance, ±1.0 °C uniformity across working volume, ±3 %RH — [TestEquity 101H specs](https://www.testequity.com/101h-specs)
- Humidity uniformity quoted ±2.5 %RH by some chamber makers — [Directindustry catalogue](https://pdf.directindustry.com/pdf/guangdong-test-eq-equipment-co-ltd/altitude-climate-test-chambers/4594937-1119499.html)
- IEC 60068-3-5 (2018) defines temperature gradient as the maximum difference in mean temperature between measurement points in the effective space; sensors at each corner and centre (via patent quotation) — [USPTO patent 12674598](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/12674598); standard preview at [IEC 60068-3-5 preview](https://webstore.ansi.org/preview-pages/IEC/preview_iec60068-3-5%7Bed2.0%7Den.pdf)
- IEC 60068-3-6 covers humidity chambers incl. humidity gradient and fluctuation; PTB DKD-R 5-7 (2025) covers calibration, spatial temperature and humidity inhomogeneity — [IEC 60068-3-6 preview](https://www.vde-verlag.de/iec-normen/preview-pdf/info_iec60068-3-6{ed2.0.RLV}en.pdf), [PTB DKD-R 5-7](https://oar.ptb.de/files/download/550.20250403.pdf)
- Airflow reversal improved drying uniformity in peanuts (>40 % moisture) and barley (every 10 min) at an energy cost; in lumber kilns timing matters: first reversal critical, 3 h reversals reduced the largest moisture difference below 20 % while 4–8 h did not reduce the peak — [IJABE](https://ijabe.org/index.php/ijabe/article/download/6354/pdf), [Scion NZJFS](https://www.scionresearch.com/__data/assets/pdf_file/0007/59668/NZJFS2411994PANG83_103.pdf)
- Baffles/inlet-outlet layout optimisation reported 52.7 % flow-uniformity and 85.3 % temperature-uniformity gains — [Gai et al. 2024](https://openresearch-repository.anu.edu.au/entities/publication/b0413489-cc3b-46d3-a163-553813cd237e)
- Dry-aging units advertise 60–90 % RH, 0–25 °C control but publish no uniformity figures (vendor) — [Dry Ager catalog](https://cdn.shopify.com/s/files/1/1643/3881/files/DRYAGER_CATALOG.pdf)

### Inferences
- The user's observed 1–3 K spread is worse than a good climate chamber (about ±1 K means 2 K full range for ±1.0; the chamber figure is half-range) but typical for an uncontrolled-airflow cabinet; a realistic target is ±0.5–1 K (1–2 K max-min) and about ±3 % RH.
- Cheap, applicable measures: (1) perforated distribution (e.g. 20–30 % open-area) plate or slotted gap between the trays and floor to spread the inlet; (2) a baffle/skirt or foam lining on the glass side; (3) a small internal circulation fan inside the chamber that recirculates (breaks stratification without raising extract rate); (4) alternate which hole/fan dominates on a timer (a poor-man's reversal; true reversal would need reversible-flow design); (5) equalise both inlet branches.
- Note that spec "±x" values are half-ranges; max-min equals 2x.

### Gaps
- Dry-aging/biltong-specific uniformity specifications were not found. Full IEC 60068-3-5/-6 texts are paywalled; only previews and secondary quotations were read.

## 6. Spread metrics, and RH vs absolute humidity

### Takeaway
Judge homogeneity in temperature (K) and absolute humidity (g/kg or g/m3, or dew point). At constant moisture content, RH spread is a pure consequence of temperature spread, about 6–7 % of the RH value per K near 15–18 °C.

### Cited Findings
- Changing temperature changes RH even when absolute humidity is unchanged — [Wikipedia: Humidity](https://Www.Wikipedia.org/wiki/Humid)
- Vaisala: gases diffuse quickly so absolute humidity should be nearly constant in a space; temperature changes have a large effect on RH, so look at temperature first in a mapping study — [Vaisala: temperature vs humidity mapping](https://www.vaisala.com/en/blog/2015-04/temperature-vs-humidity-mapping-two-critical-differences), [Vaisala: Measuring RH in test chambers](https://vaisala.com/sites/default/files/documents/Measuring_RH_in_test_chambers.pdf)
- Standard uses: IEC gradient = max difference of the mean values between points; vendor specs use ± half-range, with separate "fluctuation" (time, at control sensor) and "uniformity" (space) figures — see section 5 sources ([TestEquity 101H](https://www.testequity.com/101h-specs))

### Inferences
- Rule: d(RH)/dT at constant AH ≈ RH x 6.5 %/K near 15 °C (saturation vapour pressure slope, my calc from Magnus relation; the search tool gave 3–7 %/K as a rough range). At 75 % RH: about 5 %RH per K. So the observed 1–3 K spread implies about 5–15 %RH spread from temperature alone, matching "several %" RH spread; this is evidence the moisture field is nearly uniform and the temperature field is the problem.
- Recommended metrics: (a) max-min and standard deviation of T over the three sensors, per time-average window (e.g. 10 min median) to exclude control cycling; (b) AH or dew point computed per sensor (Magnus) and reported as max-min in g/kg; (c) spatial spread kept separate from temporal fluctuation (the standards' split); (d) normalised: spread/(inlet-to-outlet dT) as a mixing-quality index (0 = perfectly mixed). With only three sensors treat results as a lower bound on true spatial spread.
- If AH spread between sensors is above about 0.3 g/kg (my guess), suspect a real moisture source/sink gradient (wet meat locally, dead zone) rather than temperature.

### Gaps
- No published tolerance for AH uniformity was found; standards specify RH gradient only.

## 7. CFD and experimental studies of small drying cabinets, dehydrators, incubators

### Takeaway
Many CFD studies show layout (inlet/outlet position, baffles, airflow direction parallel to trays) controls uniformity more than flow rate; validation typically gives R2 > 0.86–0.99 between CFD and measurement.

### Cited Findings
- Heat-pump cabinet dryer, nine layouts, best = top inlet, middle outlet, 4 degree baffle — [Gai et al. 2024](https://openresearch-repository.anu.edu.au/entities/publication/b0413489-cc3b-46d3-a163-553813cd237e); also [ANU researchportal](https://researchportalplus.anu.edu.au/en/publications/the-influence-of-various-layouts-of-internal-baffles-on-air-distr/)
- Cabinet dryer CFD validation: correlation > 0.86 for temperature and velocity (Amanlou & Zomorodian) and Darabi et al. 2015 comparison of two geometries — [Springer s13197-013-0983-1](https://link.springer.com/article/10.1007/s13197-013-0983-1)
- Solar dryer with vertical distribution channel: velocity deviation 0.01–0.02 m/s, RH variation about 2 % — [Heliyon 2022, PMC9713333](https://pmc.ncbi.nlm.nih.gov/articles/PMC9713333)
- Coffee cabinet dryer velocity uniformity index 0.84 across tray layers (2026, search summary) — [IJACSA paper 66 (thesai.org)](https://thesai.org/Downloads/Volume17No5/Paper_66-CFD_Based_Aerothermal_Design_Verification.pdf)
- Egg incubator mapping (Auburn) and Brecht et al. 2003 active airflow control improved spatiotemporal distribution — [Auburn thesis](https://etd.auburn.edu/handle/10415/8866), [FAO AGRIS record](https://agris.fao.org/search/en/records/65de33bb0f3e94b9e5cbde60)

### Inferences
- For this box, the relevant lessons: (1) distributed inlet and outlet; (2) airflow parallel to tray/meat surfaces; (3) validate any model against the three sensors (the repo already does); (4) consider an active control: log spread vs fan duty and adapt fan split.

### Gaps
- No CFD or measurement study of a small meat-curing/biltong cabinet with floor-heated trays and top-plenum extraction found. Most cited papers are tray dryers at 40–70 °C, where buoyancy is relatively stronger than at 15–18 °C but dT scales similarly. Several studies were only read as abstracts or search summaries; verify before quoting numbers.

## Quick settings guidance (synthesis of inferences, not cited)
- Increase total flow modestly (target about 100–200 m3/h, dT bulk of 2–4 K at full heater) rather than maximum; beyond that returns diminish and surface drying becomes too fast.
- Balance the two top-hole flows; run the back 40 mm fan low and rely on the top fans for the bulk draw.
- Reduce cold-glass effect (insulate/cover glass), since this is likely the largest single contributor to the front-low cold zone and its high RH.
- Spread the inlet flow with a perforated plate or gap under the trays; consider low-power internal circulation fan.
- Judge success in T (K) and AH (g/kg), not RH.
