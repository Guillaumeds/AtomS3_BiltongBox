# Experiment/exploration schedule for a 6-day biltong run (staircase critique, DOE/EVOP/BO alternatives, analysis)

Note on provenance: web searches returned mostly summaries; I fetched no full papers. Everything under "Cited Findings" is what the search results stated. Numeric schedules and durations are my engineering inferences from the cabinet context and are in "Inferences". Items I could not source are in "Gaps".

## 1. Is the user's staircase (OFAT) good for identification?

### Takeaway
A one-way staircase confounds every factor with elapsed time (meat moisture falling, ambient day/night cycle), so effects of T, fan 1, fan 2 cannot be separated from drift. Fix: keep the exploration but randomise/block the order, and revisit a reference point regularly. Box's EVOP is the classic framework for small, safe changes made during normal production.

### Cited Findings
- EVOP (Box 1957) varies process variables in small increments during normal production so that each lot yields information, and limits the changes so that nonconforming output should not rise. — [Wikipedia EVOP](https://en.wikipedia.org/wiki/EVOP); [Box 1957 (RePEc)](https://ideas.repec.org/a/bla/jorssc/v6y1957i2p81-101.html); [Box 1957 PDF](https://www.Gwern.net/doc/statistics/decision/1957-box.pdf)
- A statistics text states EVOP is not a true optimisation procedure in the mathematical-optimisation sense, and Lowe (1974) notes it is not widely used. — [Lowe 1974 (RePEc)](https://ideas.repec.org/a/bla/jorssc/v23y1974i2p218-226.html); [Wiley/O'Reilly ch. 15](https://oreilly.com/library/view/statistical-methods-for/9780470590744/25_chap15.html)
- Time-varying (dynamic) DOE exists: Georgakis' dynamic response-surface / DoDE parameterises time-varying inputs, and noted that observations are correlated through process noise, a challenge for dynamic experiments. — [Georgakis (UConn)](https://iase-engr.media.uconn.edu/wp-content/uploads/sites/1687/2016/04/GEORGAKIS_@_UCONN.pdf); [Tufts thesis](https://dl.tufts.edu/concern/pdfs/3484zv59f)
- In ham/pork drying studies, air humidity changed drying kinetics more than temperature; air velocity had only minor effect. — [SINTEF/NTNU report](https://www.sintef.no/globalassets/project/drymeat/projectwork2_wp1.a3_report_internship_jasmin-raiser-ntnu.pdf)

### Inferences
- Staircase problems: (a) T up/fan up steps all occur later in the run, when moisture load is lower, so "needed more heat early" and "less later" look like factor effects; (b) your direction of search is one-way (only increasing), so hysteresis/thermal-mass lag looks like a model; (c) night/day ambient AH repeats with 24 h period and aliases with a monotonic ramp; (d) greedy rule "raise until RH ok" yields only points at the boundary of spec, i.e. no information about the interior or the trade-off curve.
- What to keep from it: small steps, safety-first, RH-driven reaction. What to change: randomise step order within blocks, and use a repeating reference point.
- Handling drift: (1) measure evaporation rate directly each step: E = Q_air x (AH_in_box_exit - AH_ambient) from the AH balance (needs a fan-flow vs PWM calibration, see Gaps); normalise E by remaining moisture (or by a smooth exponential/diffusion decay fitted to the reference points) so factor effects are ratios, not absolutes; (2) every 6th step return to a fixed reference setting (e.g. T = ambient+6 C, fan1 50 %, fan2 40 %); the reference responses form a drift curve to divide out; (3) include ambient AH and T as regression covariates (or block by day/night); (4) randomise order within day-blocks so time and factor are orthogonal; (5) put big/risky moves where meat load is highest and RH most forgiving only if safe.

### Gaps
- No source found quantifying biltong-specific drift of drying rate over 6 days; the Arnaud et al. 2021 two-compartment diffusion model could supply the decay shape (not fetched).

## 2. Alternatives: RSM/CCD, D-optimal, PRBS/multisine, EVOP, BO, extremum seeking, constraint-following

### Takeaway
Recommended hybrid: a feedback-constrained, blocked, randomised design in a 2-D plane (T setpoint x total airflow) plus a separate fan-split factor, run as steady-state dwells, with a reference point for drift correction; analyse with a grey-box model; use a GP/safe-BO or simple EVOP-style local search only for the last ~1.5 days. Dynamic PRBS/multisine is useful only for the short thermal time-constant identification (first hours), not the whole run.

### Cited Findings
- A 2-factor CCD has 4 factorial + 4 star (axial) + centre runs; NIST handbook example is 13 runs with 5 centre points; Penn State says 4-7 centre points typical. — [NIST handbook](https://itl.nist.gov/div898/handbook/pri/section3/pri3361.htm); [PSU STAT 503](https://online.stat.psu.edu/stat503/book/export/html/682)
- Safe BO: SafeOpt / "Bayesian optimization with safety constraints" model objective and constraints as Gaussian processes and only evaluate parameters that satisfy constraints with high probability, with high-probability guarantees. — [Berkenkamp et al. arXiv 1602.04450](https://arxiv.org/abs/1602.04450); [Springer ML 2023 version](https://link.springer.com/article/10.1007/s10994-021-06019-1); [quadrotor application](https://arxiv.org/abs/1509.01066)
- PRBS switching time can be bounded from the dominant time constant (e.g. Tsw <= 2.8 tau/alpha_s) and the low-frequency end from the 95 % settling time (beta_s=3); sequence period Ns*Tsw with Ns = 2^nr - 1; multisines are periodic with a sparse spectrum giving direct frequency-response estimates. — [Rivera et al. SYSID 2009 (ASU)](https://labs.engineering.asu.edu/csel/wp-content/uploads/sites/43/2019/04/SYSID_2009_ITSIE.pdf); [ASU multisine paper](https://labs.engineering.asu.edu/csel/wp-content/uploads/sites/43/2019/04/IFACminCFmultisinefinal.pdf)
- Real-time optimisation by modifier adaptation (Marchetti/Bonvin) corrects a model with measured constraint and gradient mismatch, reaching plant optimality at convergence despite structural model mismatch; extremum seeking obtains gradient by dither on inputs. — [Marchetti et al. review (EPFL)](https://infoscience.epfl.ch/record/186324/files/RTO_online_revised_II.pdf); [EPFL thesis](https://infoscience.epfl.ch/entities/publication/fb36fe32-28fd-4e09-a5c9-1b5e1ef2519d/thesisdetails)

### Inferences
- Evaluation of each option for this cabinet (2 slow, drifting, safety-bounded factors + 1 split factor; ~140 h; noise modest, 60 s sampling):
  - CCD/RSM: right idea for a quadratic response in (T, flow) but needs ~9-13 steady-state runs of equal conditions; drift is the issue, so run it in blocks (day-block) and add reference runs. Feasible: 13 runs x 90 min = ~20 h.
  - D-optimal: use when the region is constrained (RH spec boundary and T cap cut the square); choose ~20-25 candidate points from a grid of T x flow x split (3x3x3 = 27) with a quadratic+interaction model (10 terms, plus drift terms); D-optimal exchange picks the most informative subset. Preferred over a plain CCD because corners (low T + low flow) are out-of-spec/unsafe.
  - PRBS/multisine: gives dynamics, not steady-state optimum; too aggressive for meat in spec. Use one 3-4 h ternary PRBS on fan2 (Tsw ~ 10-15 min if tau ~ 10-20 min) for time constants. Moisture dynamics are slow, so the steady-state method dominates.
  - EVOP: matches "run production safely"; good as final phase with ~+-1 C and +-5 % steps, but slow convergence and noise-limited; fine as a local refinement.
  - Safe BO: strong fit as the engine for the last phase: objective = energy (heater W integrated) or T; constraints = RH in band and spread < limit; inputs = (T, fan1, fan2) plus covariates (meat-moisture proxy, ambient AH). Drift means use a time-aware kernel or fit on normalised responses. Only ~20-40 evaluations are available, which is a small, low-dimensional budget where GP-BO works.
  - Extremum seeking: needs slow dither relative to plant time constants (periods >> 1 h) and many cycles; too slow here. Not recommended.
  - Hill climbing along the constraint (RH loop closed): best conceptual match. Close the RH loop on one actuator (e.g. heater setpoint T) while stepping the other (airflow level); at each airflow level, steady-state T needed is the response, and the cost (heater W + fan W) vs spread is the objective. This turns the 2-D problem into 1-D searches and guarantees RH stays in spec by construction, which solves safe exploration. Caveat: RH loop via temperature is slow; use deadband and slow PI.
- Greenhouse analogy supports it: fan-driven ventilation removes moisture by exchanging with ambient air (like greenhouse vents), heating lowers RH (like minimum pipe temperature); the efficient point is where the sum of ventilation heat loss and heating is minimised.

### Gaps
- I did not find a published, directly comparable optimal-design study for a small food drying cabinet; the choices above are engineering judgement.
- Montgomery's and Box & Draper's texts were not directly accessed (only NIST/PSU summaries).

## 3. Step durations and settle detection

### Takeaway
Plan on ~90 min per dwell (about 3 x the slowest relevant time constant plus a ~30 min measurement window); only drop to ~45 min for airflow-only changes. Declare settled when |slope| of RH < 0.3 %RH per 10 min and T < 0.1 C per 10 min (inferred).

### Cited Findings
- Rule used in input design: PRBS/step test duration scaled by 95 % settling time T95 (here ~3 tau). — [Rivera et al. SYSID 2009](https://labs.engineering.asu.edu/csel/wp-content/uploads/sites/43/2019/04/SYSID_2009_ITSIE.pdf)
- Greenhouse practice reacts to humidity and temperature through setpoints with a deliberate offset between heating and ventilation setpoints (vent at least 0.2 C above heating) to stop heating and venting fighting. — [AHDB GrowSave](https://horticulture.ahdb.org.uk/knowledge-library/glasshouse-minimum-pipe-settings-in-practice)

### Inferences
- Time constants (to be verified in the first-hours step test): airflow/air-volume turnover 1-5 min (box volume / flow); air temperature with 120 W heater 5-15 min; cabinet wall/meat thermal mass 20-40 min; sensor/RH equilibrium ~2-5 min; moisture state (meat) days. So a steady-state reading needs ~3 x 20-30 = 60-90 min after a T step; fan-only changes settle ~20-30 min.
- Settle criteria: slope of linear fit over last 10 min < 0.3 %RH, < 0.1 C, < 0.05 g/m3 AH; or exponential-fit prediction within 1 %RH of asymptote (fit first-order to the transient and extrapolate: allows early step end). Use last 20-30 min mean as the datum (20-30 samples at 60 s; averages noise by ~sqrt(25)=5x).
- Budget: 144 h. Reserve day 0-0.5 for commissioning (conservative setting, step test), ~4 days exploration (~60 dwells at 90 min), ~1.5 days exploitation/confirmation at predicted optimum. Reference point every 6th dwell (~9 h) => ~10 reference visits to track drift and day/night.

### Gaps
- No sourced measurements of this cabinet's time constants; must be measured.

## 4. Constraint handling and safe exploration

### Takeaway
Never let the search choose RH-violating points; use the RH loop (or a conservative envelope with a trip-back rule) and expand outward from a known-safe point, as SafeOpt does.

### Cited Findings
- SafeOpt-type methods expand from a known safe seed set and only try points that satisfy constraints with high probability. — [Berkenkamp et al.](https://arxiv.org/abs/1602.04450)
- EVOP keeps changes small so output quality is not degraded. — [Wikipedia EVOP](https://en.wikipedia.org/wiki/EVOP)
- Humidity-linked minimum pipe temperature settings in greenhouses (about 25 C at 75 % RH rising to 40 C at 90-95 % RH) are a feedback form of the same constraint-following. — [AHDB](https://horticulture.ahdb.org.uk/knowledge-library/good-humidity-control-in-glasshouses-how-to-achieve-better-results)

### Inferences
- Define hard envelope: RH_in_spec band (the user's target), max T cap, max spread. Abort rule: if any sensor leaves the band by > X for > 20-30 min, revert to the last good point (or the reference point) and mark the candidate infeasible. Biltong tolerates short excursions; surface case-hardening (too dry/hot) and spoilage (too humid/cool for long) are the real risks, so cap total time outside band (e.g. < 2 h per day).
- Start with a known-safe seed (e.g. the staircase's top-of-range settings) and expand outward toward lower T / lower flow.
- Order exploration so that the first days (high water load, highest spoilage risk) use conservative points, and aggressive/low-energy points when moisture is lower (but then normalise by drift).

### Gaps
- The biltong spec numbers (target RH, max T, safe excursions) are not in my sources; use the project's own spec.

## 5. Post-run analysis, number of points

### Takeaway
Fit a grey-box heat + moisture balance to all 60 s data (not only steady points), with a quadratic steady-state regression as cross-check. About 25-40 well-spread steady-state dwells are sufficient for a 10-14-parameter model.

### Cited Findings
- Drying models for biltong: two-compartment diffusion (Arnaud et al. 2021, 25-55 C, 30-40 % RH); thin-layer kinetics; approximation-of-diffusion model fit best among five models in a UKZN study; Muga et al. found higher air velocity reduced IR/core temperature and drying rate in IR-assisted drying. — [Arnaud et al. 2021 (CIRAD)](https://publications.cirad.fr/une_notice.php?dk=606203); [Muga et al. PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC7889349); [UKZN](https://researchspace.ukzn.ac.za/items/ed5a3ff7-31d3-4e24-90da-3d355e2c0204)
- SINTEF dynamic ham drying model with kinetics depending on salt content. — [SINTEF IDS2014](https://www.sintef.no/globalassets/project/drymeat/ids2014_dynamicmodelandkineticsforconvectivedryingofhamwithdifferentsaltcontent_drymeat.pdf)
- Modifier adaptation corrects model gradients/constraints using plant measurements. — [Marchetti review](https://infoscience.epfl.ch/record/186324/files/RTO_online_revised_II.pdf)

### Inferences
- Grey-box model: C_air dT/dt = P_heat - UA(T - T_amb) - m_dot c_p (T - T_amb_in)...; moisture: V dAH/dt = m_dot (AH_amb - AH) + E(t); E = k(T, v, moisture) (AH_sat(T_meat) - AH); fan flow m_dot = a1 u1 + a2 u2 (calibrate; fan 1 and 2 may not sum linearly); spread = f(split, total flow). Fit parameters by nonlinear least squares on the whole series (~8,600 samples x 3 sensors x 2 channels), with weights, then validate by predicting held-out dwells.
- Steady-state regression: response y (RH, spread, power, E/E_ref) ~ quadratic in (T, flow) + split + covariates (ambient AH, reference-drift term); 10-12 parameters; 25-40 dwells gives >= 2-3 residual df per parameter; with ~10 reference revisits the drift term is well-determined. Replicated centre/reference points give pure-error estimate for lack-of-fit.
- Expected data quality: with 25-sample averages, RH repeatability ~ sensor noise/5 (about 0.2-0.5 %RH if sensor noise is 1-2 %RH); the dominant uncertainty will be drift and day-night ambient, not sensor noise. Spread (max-min of 3 sensors) has bias from sensor calibration offsets: do a 1 h zero-load/equalised-chamber comparison at start to correct inter-sensor offsets.
- The effect of "lowest T meeting RH" will be well-identified because with RH feedback the response is T itself at each flow level.

### Gaps
- No source on required sample sizes for dryer grey-box models; the 25-40 figure is a rule-of-thumb inference.

## 6. Literature on adaptive/optimising control of dryers, curing chambers, greenhouses

### Takeaway
Greenhouse heating-vs-ventilation for humidity is directly analogous and documented in practice; dryer/curing-chamber control literature found is mostly patents and kinetics studies; formal optimising-control for dryers (RTO/MPC) wasn't well covered by my searches.

### Cited Findings
- AHDB: holding night RH near 85 % instead of 90 % in a controlled greenhouse needed pipe temperature about 10 C higher; extra worst-case energy about 0.7 kWh/m2 (figures from ~2008-09). — [AHDB cost of humidity control](https://horticulture.ahdb.org.uk/knowledge-library/what-is-the-cost-of-humidity-control-in-your-glasshouse)
- AHDB: humidity-based setpoint adjustments converging heating and ventilation temperatures led to heating while vents open, a large energy penalty; keep vent setpoint at least 0.2 C above heating setpoint. — [AHDB](https://horticulture.ahdb.org.uk/knowledge-library/glasshouse-minimum-pipe-settings-in-practice)
- Curing patent: for ham/sausage, favour adjusting humidity over temperature to slow drying, and use outside air when ambient conditions suit, to save energy. — [US 4767629](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/4767629)
- Ripening review: ascending airflow in maturation cells can improve uniformity of weight loss; a jerky study found chamber modification for even airflow improved the energy balance. — [MDPI Eng. 6(3):53](https://mdpi.com/2413-4155/6/3/53)
- Modifier-adaptation RTO is a general framework for optimising uncertain plants with constraints. — [Marchetti et al.](https://infoscience.epfl.ch/record/186324/files/RTO_online_revised_II.pdf)

### Inferences
- Lesson to import: avoid the heater and the fan fighting (analogue of heating while vents open). In your box, a rising fan flow pulls cooler ambient air that the heater must re-warm; at some flow the heater cannot hold T, or draws energy for nothing. The optimum is likely at moderate flow with T slightly above ambient AH-driven requirement, and fan 2 raised only as far as needed for spread.
- Wageningen greenhouse papers (the user's suggested source) were not retrieved by my searches.

### Gaps
- No Wageningen paper, no safe-BO application to dryers, and no dryer RTO/MPC study retrieved; further searches needed ("greenhouse dehumidification ventilation heating optimal control Wageningen", "model predictive control dryer").

---

## Recommended schedule (inference summary)

| Phase | Time | Content |
|---|---|---|
| 0. Commission | 0-6 h | Safe seed point; sensor cross-check; short fan-2 PRBS/step set to get tau_air, tau_thermal; fan flow calibration |
| 1. Screening (blocked, randomised) | 6-48 h | ~16 dwells x 90 min: 2^3 factorial in (T, total flow, fan split) + centre, in 2 blocks (day/night), with RH loop closed by temperature so RH stays in spec; reference visit every 6th dwell |
| 2. Response surface | 48-110 h | D-optimal/CCD-augmented ~25 dwells over (T, flow) at best split(s); reference every 6th; spread measured at each |
| 3. Local refine / safe BO or EVOP | 110-136 h | ~10 dwells near the predicted optimum, +-1 C, +-5 % steps, GP/regression update |
| 4. Confirm | 136-144 h | Hold optimum, verify RH in spec and spread, compare predicted vs measured |

The staircase rule can survive as the safety/fall-back logic (when RH exceeds band: raise T by 1 C, then fan), but should not be the experiment plan.
