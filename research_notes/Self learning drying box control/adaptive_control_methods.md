# Adaptive and self-learning control methods for an ESP32-S3 drying cabinet

Scope: ~0.2 m3 biltong cabinet; heater (relay, min 2 min between switches) + 2 PWM extract fans; 3 inside SHT41 + 1 ambient.
User inputs: target RH, max T, min fan speeds. Goal: hold RH, adapt to ambient, learn actuator mix minimising sensor spread.
Note on sourcing: only a few pages were fetched in this pass (ESPHome PID docs, TinyMPC paper listing, ESC patent listings). Items marked [background] come from standard textbook knowledge with a canonical reference, not a fetched page. The report writer should treat these as well established but not re-verified here.

## Extremum seeking control (ESC) for minimising measured spread

### Takeaway
Perturbation-based ESC is model-free and needs only a scalar cost J (for example the weighted T/RH spread across the 3 sensors). It fits an outer loop that tunes the fan1/fan2 ratio, but on a plant with minute-scale time constants the dither period has to be 3-10x the dominant time constant. That puts convergence at several hours per parameter, so a 1-2 parameter ESC is practical and anything wider is slow.

### Cited Findings
- ESC is described as a non-model-based strategy: a dither perturbs an input, the gradient of the performance signal is estimated, and an integrator drives the gradient to zero. Patents describe both periodic-dither and stochastic-dither variants, the latter with recursive gradient estimation — [US10845070 (USPTO)](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/10845070), [US11460822 self-perturbing ESC](https://patents.google.com/patent/US11460822)
- Industrial HVAC uses ESC for air handling units, chilled-water condenser setpoints and VRF. For multivariable problems, several single-variable ESCs are recommended over one centralised multivariable ESC because the latter is "difficult to implement, configure, and troubleshoot" — [US10365001](https://patents.google.com/patent/US10365001)
- Other patented ESC variants add reset on abrupt plant change ([US8200344](https://patents.google.com/patent/US8200344)), saturation constraints ([US11408631](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/11408631)) and noise-adaptive gain ([US11686480](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/11686480)). All of these apply directly here: door openings are abrupt changes, the min fan speed is a saturation, and SHT41 noise is about ±0.1 °C / ±1-2 %RH.
- [background] Classic sinusoidal ESC (Ariyur & Krstić, *Real-Time Optimization by Extremum-Seeking Control*, Wiley 2003; https://onlinelibrary.wiley.com/doi/book/10.1002/0471669784):
  - Input: θ(t) = θ̂(t) + a·sin(ωt).
  - Demodulation: J is high-pass filtered (corner ω_h < ω), then ξ = HPF[J]·sin(ωt).
  - Update: θ̂̇ = −k·ξ, so the averaged update is θ̂̇ ≈ −(k·a/2)·∂J/∂θ.
  - Time-scale separation: plant ≫ dither ≫ adaptation. ω must be well below the plant bandwidth 1/τ.
  - Multi-parameter ESC needs distinct dither frequencies (ω_i ≠ ω_j, and ω_i ≠ ω_j ± ω_k), which slows the slowest channel further.
- [background, derived] Numbers for this cabinet, assuming the fan-to-spread time constant is τ ≈ 3-5 min:
  - Dither period: 20-40 min (ω ≈ 2π/1800 s).
  - Amplitude: about ±10 % fan duty, enough to beat sensor noise on J.
  - Convergence: about 5-10 dither periods, so 3-6 h per parameter. That is acceptable for a 2-4 day drying session.
  - The heater cannot be dithered faster than the 2 min relay limit allows, so dither only the fans and keep the heater on the RH/T loop.
- [background] Alternatives that suit slow, noisy plants:
  - Discrete "step-and-compare" or Newton-like ESC: hold each setting for N·τ, then fit a quadratic to the last 3-5 points.
  - Least-squares gradient ESC.
  - Both are often more sample-efficient than sinusoidal dither when each evaluation costs 10-20 min.
- Compute: negligible (a few floats, about 100 B of RAM). It can be written as an ESPHome `interval:` lambda with `globals`.

## Self-tuning PID, relay autotune, slow PWM of the relay heater

### Takeaway
ESPHome's `climate: pid` already provides relay (Åström–Hägglund) autotune, a deadband with reduced gains, integral clamps and runtime gain changes. Paired with a `slow_pwm` output (period ≥ 4 min, so each edge is ≥ 2 min apart), it is the lowest-risk inner loop for the heater. Fans can be run by a second PID or a simple law, with RH as the controlled variable.

### Cited Findings
- **How ESPHome autotune works:**
  - It is relay autotuning, an adaptation of Ziegler–Nichols. It drives the output between full and off, measures the period and amplitude of the resulting oscillation, and needs ≥ 3 cycles (about 6 setpoint crossings).
  - The setpoint must be reachable (above ambient when heating). External heat sources ruin the result.
  - Settings: `noiseband` (default 0.25), `positive_output`/`negative_output`. The result recommends a rerun when the oscillation is asymmetric.
  - — [ESPHome PID climate](https://esphome.io/components/climate/pid/)
- **What ESPHome PID needs from the output and sensor:**
  - A float output, for example Sigma-Delta or Slow PWM.
  - A short sensor update interval, because the PID update rate follows the sensor.
  - `output_averaging_samples` for noisy inputs.
  - Anti-windup via `min_integral`/`max_integral`, and `starting_integral_term` to prime the integral after reboot.
  - Deadband (`threshold_high/low`) with `ki_multiplier` around 0.05 as a starting point.
  - Runtime actions `set_control_parameters` etc., which are lost on reboot unless stored. Gains learned online should therefore be persisted with `globals: restore_value`.
  - The page does not state a minimum slow_pwm period.
  - — [ESPHome PID climate](https://esphome.io/components/climate/pid/)
- **Relay autotune formulas** [background] (Åström & Hägglund 1984, *Automatica* 20(5), https://doi.org/10.1016/0005-1098(84)90014-1):
  - Ultimate gain: Ku = 4d/(π·a), where d is the relay amplitude and a the oscillation amplitude.
  - Ultimate period Pu is measured directly.
  - Ziegler–Nichols PID: Kp = 0.6Ku, Ti = Pu/2, Td = Pu/8.
  - For slow thermal plants, more conservative rules (Tyreus–Luyben: Kp = Ku/3.2, Ti = 2.2Pu) give less overshoot.
- **Applying it here:**
  - With a 2 min minimum switch, the autotune relay itself respects the constraint only if the noiseband is wide enough that half-cycles exceed 2 min. Heater pads under steel trays are slow, so this is likely.
  - Time-proportioning: duty u ∈ [0,1] maps to on-time u·P within period P. With P = 10 min, resolution is 1/5 and switching stays ≤ every 2 min. Clamp u to 0 or 1 when u·P < 2 min or (1−u)·P < 2 min.
- **Gain scheduling** [background]: store PID gains indexed by ambient T/RH band or drying phase (early high moisture vs late). Interpolate between bands. Cheap, and robust when each band is autotuned once.
- **Adapting to ambient:** feedforward from the ambient sensor reduces the integrator burden. Examples: heater bias ∝ (T_set − T_amb), and fan bias from the ambient absolute-humidity deficit.

## MPC with online system identification (RLS, ARX/FOPDT)

### Takeaway
A 2-3 state linear model identified by recursive least squares with forgetting (λ ≈ 0.98-0.995 per sample at 1 min sampling) is cheap on an ESP32-S3. MPC at this scale is most practical as an enumerated grid search over a few discrete actions:
- heater on/off, respecting the dwell constraint;
- fan1 × fan2 duty levels, about 5×5;
- over a 30-60 min horizon at 5 min steps.

That is about 25-50 actions × a few-step rollouts, i.e. microseconds to milliseconds. QP solvers like TinyMPC also fit, but are unnecessary.

### Cited Findings
- TinyMPC is an ADMM-based convex MPC solver for microcontrollers. It precomputes and caches factorisations, runs nearly 10× faster than OSQP, and was demonstrated on a 27 g Crazyflie (STM32-class MCU) — [TinyMPC, arXiv 2310.16985](https://arxiv.org/abs/2310.16985); [CMU RI publication](https://www.ri.cmu.edu/publications/model-predictive-control-on-resource-constrained-microcontrollers)
- [background] RLS with forgetting (Ljung, *System Identification*, 1999; Åström & Wittenmark, *Adaptive Control*, 2nd ed., Dover 2008):
  - Regressor φ_k = [y_{k−1}, u_{k−1}, …, T_amb, AH_amb].
  - Gain: K = Pφ/(λ + φᵀPφ).
  - Parameter update: θ ← θ + K(y − φᵀθ).
  - Covariance update: P ← (P − KφᵀP)/λ.
  - Memory: for 6 parameters, P is 36 floats. Use covariance resetting or directional forgetting to avoid wind-up of P when excitation is poor. Normal steady operation is poorly excited, which argues for the ESC/dither providing excitation.
- [background] FOPDT, per output: τ·ẏ = −y + K·u(t−L). Suggested models:
  - Mean RH and mean T: inputs heater duty, total fan flow, ambient.
  - Spread: inputs fan ratio.
  - The project's worker already has a physics model (`worker/src/model.js`) and a calibrated flow model. These could provide priors or a sim for the MCU-side identification.
- Constraints are easy to encode in enumeration:
  - heater dwell ≥ 2 min;
  - T ≤ T_max as a hard filter;
  - fan ≥ user min.

  Cost J = w1(RH̄ − RH*)² + w2·spread_T² + w3·spread_RH² + w4·energy.

## Bayesian optimisation, bandits, Thompson sampling, safe BO

### Takeaway
Choosing the fan-ratio setpoint is a 1-D (or 2-D, with total flow) noisy black-box optimisation with expensive evaluations of about 20-30 min each. BO with a small GP, or a discretised Thompson-sampling bandit over about 10 ratio arms, finds a good ratio in roughly 10-30 evaluations, i.e. 4-12 h. That is usually more sample-efficient than sinusoidal ESC.

A small GP (≤ 50 points) costs an O(n³) Cholesky: 50³ ≈ 125 k flops, trivial on an S3. Safe BO (SafeOpt) can keep T ≤ T_max by only sampling where the constraint GP's upper bound is safe.

### Cited Findings
- [background] GP-UCB / BO: choose x = argmax μ(x) − β·σ(x) for minimisation. (Srinivas et al. 2010, https://arxiv.org/abs/0912.3995)
- [background] SafeOpt: safe BO for constrained tuning, demonstrated on controller tuning. (Sui et al. 2015, https://proceedings.mlr.press/v37/sui15.html; Berkenkamp et al. 2016, https://arxiv.org/abs/1509.01066)
- [background] Thompson sampling with Gaussian arms: per arm, keep the mean and count; sample from the posterior N(μ_i, σ²/n_i); pick the minimum.
  - About 10 arms × 2 floats of memory.
  - Non-stationarity (drying progress, ambient changes) is handled with discounted or sliding-window TS.
  - Contextual bandits (context = ambient T/RH bin, drying phase) learn a ratio per context.
- Practical caveat: each evaluation must discard a settling transient of about 1-2τ after a change and average J over the rest.
- Not verified in this pass: specific papers on BO for greenhouse or drying-cabinet fan control. The report writer should not claim published precedent beyond generic building/HVAC controller tuning.

## Reinforcement learning on microcontrollers

### Takeaway
Model-free RL (tabular Q-learning, DQN) needs on the order of 10³-10⁵ transitions. With 5-10 min decision steps on a plant with 10-30 min time constants, that is weeks to years of real operation, so it is impractical on hardware alone.

Viable route: train offline against a calibrated simulator (this repo already has one in the worker) and deploy a small policy (a lookup table or tiny MLP, under 10 KB) to the ESP32. Even then, a simpler MPC or ESC over the same model usually matches it with far less complexity.

### Cited Findings
- [background] Tabular Q-learning: Q(s,a) ← Q + α[r + γ·max_a' Q(s',a') − Q].
  - Example size: 5 RH-error bins × 5 spread bins × 3 ambient bins × 2 heater × 9 fan combinations gives about 675 entries, roughly 3 KB.
  - Convergence typically needs many visits per (s,a): about 10 visits × 675 ≈ 7 k steps, which at 5 min is about 23 days.
- [background] Building-control RL literature reports that model-free RL needs long training, so simulation pre-training is common. Review: Wang & Hong 2020, *Applied Energy* 269, https://doi.org/10.1016/j.apenergy.2020.115036
- [background] TinyML (TensorFlow Lite Micro, ESP-DL) can run an inference-only policy network on the ESP32-S3, which has vector instructions. Inference is trivial; on-device training is not recommended.

## Cascaded and hierarchical architecture, anti-windup, constraints

### Takeaway
Recommended architecture: time-scale separated layers.
- **Layer 0, safety, instantaneous:** T ≤ T_max cutoff, heater relay dwell interlock, fan minimums, sensor-fault fallback.
- **Layer 1, about 10 s-1 min:** RH loop (PI) acting mainly on total fan flow, and a T loop (PID via ESPHome `climate: pid`, slow_pwm period 5-10 min) acting on the heater, with T_set chosen below T_max to support RH removal. Feedforward from ambient.
- **Layer 2, 30 min-hours:** learning outer loop. ESC, a TS bandit or BO adjusts the fan1:fan2 ratio, the heater bias and possibly T_set to minimise sensor spread, under the RH-hold constraint. Results are persisted in `globals` with restore_value, or uploaded to the worker as the project's existing `/api/ingest` plan.
- **Optional:** RLS identification running in the background, feeding gain scheduling or a grid-search MPC that replaces layer 1 later.

### Cited Findings
- ESPHome PID supplies the integral clamps (anti-windup), the deadband and runtime gain setting needed for layer 1 — [ESPHome PID climate](https://esphome.io/components/climate/pid/)
- ESC patents cover the constraint and reset handling needed for layer 2 under saturation and abrupt disturbances — [US11408631](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/11408631), [US8200344](https://patents.google.com/patent/US8200344)
- [background] Anti-windup:
  - Conditional integration or back-calculation (Åström & Hägglund, *Advanced PID Control*, ISA 2006).
  - Conditional integration is required when the fan is pinned at the user minimum, or when the heater is locked out by the dwell timer.
  - The outer learner must freeze while the inner loops are saturated, so that it does not learn from constraint-dominated data.

### Comparison summary

| Method | Learns | Convergence (this plant) | RAM/CPU | Robustness | Fit |
|---|---|---|---|---|---|
| ESPHome PID + relay autotune | heater gains | 1-3 h one-off | trivial, built in | high | inner T loop |
| Gain scheduling + feedforward | ambient adaptation | immediate after tables | trivial | high | inner loops |
| Sinusoidal ESC | fan ratio (1-2 params) | 3-6 h per param | ~100 B | medium (noise, drift) | outer loop |
| Step/quadratic ESC, TS bandit | fan ratio per context | 4-12 h | <1 KB | good | outer loop (preferred) |
| GP BO / SafeOpt | ratio + T_set | 10-30 evaluations | ~10-20 KB | good, safe variant | outer loop |
| RLS + grid MPC | model + all actuators | model in 1-2 days | ~1-2 KB, ms | medium (excitation) | later upgrade |
| Tabular/deep RL | policy | weeks on hardware | 3 KB-100 KB | low unless sim-trained | not recommended on-device |
