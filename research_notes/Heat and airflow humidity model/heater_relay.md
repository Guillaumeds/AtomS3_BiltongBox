# Heater relay: minimum switching interval for mains-side SMPS switching, and best heater switching approach

Scope: M5Stack Unit 4Relay (U097) relay 1 switching 230 VAC live to a 12 V 10 A (120 W) SMPS feeding heater pads. Firmware currently enforces a 2-minute OFF-to-ON lockout "to protect contacts from PSU inrush".

## 1. Inrush of a 120-150 W SMPS, and why a hot restart is worse

### Takeaway
A 12 V 120-150 W Mean Well-class SMPS has a datasheet cold-start inrush of about 60 A at 230 VAC, lasting about a millisecond or so. Per-event energy is small but is the real contact stress. NTC limiters only work when cold, so a quick re-start can see the full capacitor charge with a weaker limiter.

### Cited Findings
- Mean Well LRS-150-12 spec: "INRUSH CURRENT (Typ.) COLD START 60A/230VAC"; AC current 1.7 A at 230 VAC; efficiency 88.5% (10 A, 12 V model per the column order I read; 12.5 A column is 87.5%) — [Mean Well LRS-150 datasheet (AU copy, 2025)](https://www.meanwellaustralia.com.au/sites/default/files/2025-05/MEAN%20WELL%20LRS-150%20DATA%20SHEET.pdf)
- Mean Well's own catalogue and other copies also give 60 A cold start at 230 VAC; an older SlideShare copy of an LRS-150 sheet shows 50 A, labelled max. Labels differ between revisions (typ. vs max.), so treat 50-60 A as the design number — [Mean Well catalogue p5](https://www.meanwell.com/catalog/product/files/basic-html/page5.html); [older copy](https://www.slideshare.net/slideshow/mean-well-rs150/14174205)
- Mean Well notes that switching the supply ON/OFF very quickly may increase the set-up time (cold-first-start test condition) — [Mean Well LRS-150 spec](https://www.meanwell.com/Upload/PDF/LRS-150/LRS-150-SPEC.PDF)
- An NTC limits inrush only while cold; if power is cycled off and quickly on again the NTC has not cooled and does not limit the inrush — [Wikipedia, Inrush current limiter](https://en.wikipedia.org/wiki/Inrush_current_limiter); [Digi-Key forum, Inrush Current](https://forum.digikey.com/t/inrush-current/679)
- Real-world measurement (Mornsun): a 10 A-rated relay at an SMPS input saw a closing surge up to 39.4 A (design target <=25 A, 70 A in a failure case where the NTC was bypassed) vs ~3 A steady. They traced the surge to input-filter inductor saturation, the large input capacitor, and PFC current clamp. They recommend AgSnO2 contacts for surge-current loads (AgNi suits resistive). Their failure was NOT due to cycle count (relay only switched at power-on) — [Mornsun failure analysis](https://mornsun-power.com/html/news-detail/blog-posts/423.html)
- Omron: inrush/steady ratio about 20-50x for capacitor loads, 10-15x incandescent, 5-10x motors — [Omron FAQ](https://www.ia.omron.com/support/faq/answer/36/faq02165/index.html)

### Inferences
- 60 A peak vs ~0.6-0.7 A steady (120 W / 230 V / ~0.88 efficiency ~ 0.6 A; PF-limited current somewhat higher) is a ~90-100x ratio, far above Omron's capacitor figure; this is why "10 A relay" ratings do not say much about suitability.
- The NTC thermal time constant is typically tens of seconds to minutes (not found in a source; typical of such parts). So a lockout of 2 min helps NTC cool partly, but I found no source quantifying NTC cool-down time for LRS-class supplies. Generic/cheap 12 V 10 A supplies may have a different (or no) limiter; measure or assume 50-60 A.
- Note also that the PSU's bulk capacitor bleed-down is fast (seconds), so a lockout of seconds, not minutes, is what matters for capacitor state; the NTC is the only slow element.

### Gaps
- No datasheet found giving the inrush pulse width or I²t for LRS-150-12 (Mean Well does not publish). No NTC cool-down time for these parts. The actual PSU model for the user's heater is unknown.

## 2. Relay ratings, life, and welding risk (Unit 4Relay / HF32F-class)

### Takeaway
U097 is rated AC 250 V/10 A or DC 28 V/10 A (16 A instantaneous); M5Stack does not publish the relay model or life. The closest manufacturer data (Hongfa HF32FV-G) gives 100,000 operations at 10 A 250 VAC resistive, and has no stated capacitive/inrush rating. Welding is an inrush-per-closure issue, not a time-interval issue.

### Cited Findings
- M5Stack Unit 4Relay: load capacity AC 250 V/10 A or DC 28 V/10 A; max instantaneous current 16 A; relay model and rated life not listed — [M5Stack docs, Unit 4Relay](https://docs.m5stack.com/en/unit/4relay); [RS listing / Mouser datasheet summary](https://www.mouser.com/datasheet/2/1117/M5Stack_08172021_U097-2515034.pdf)
- Hongfa HF32FV-G (related sugar-cube-size relay, not confirmed identical to "932-xxVDC-SL-AH"): contact materials AgNi, AgSnO2, AgCdO; mechanical endurance 1x10^7 OPS; electrical endurance 1x10^5 OPS at 10 A 250 VAC resistive (room temperature, 1 s on / 9 s off), 5x10^4 OPS at 85 C; operate time 8 ms max — [Hongfa HF32FV-G datasheet](https://macrogroup.ru/upload/iblock/a5b/q39aclr1qs7j9ldtdbsd54bont5n9hio/HF32FV_G_en.pdf)
- HF32F-G variants: -HS is AgCdO, -HST is AgSnO2; LCSC lists HF32F-G/012-HS as 10 A 250 VAC, 10 A 30 VDC — [Wiren Board wiki](https://wirenboard.com/wiki/Hongfa_HF32F-G); [LCSC](https://www.lcsc.com/product-detail/C53562.html)
- Inrush from lamp/capacitive/inverter loads causes contact wear, metal transfer and eventually welding; manufacturers advise a safety margin or inrush-limiting resistor — [Omron relay basics](https://components.omron.com/relay-basics/general-app); [Omron 2024](https://components.omron.com/eu-en/fresh-on-the-board/202408-solutions); [Panasonic guide](https://industry.panasonic.com/global/en/products/control/relay/vehicle/usersguide)
- Switching near zero-voltage reduces tack-welding on lamp/capacitive loads — [TE contact load life](https://www.te.com/en/products/relays-and-contactors/relays/intersection/contact-load-life-performance-enhancement.html)

### Inferences
- Rated 10 A resistive life does not transfer to a 60 A inrush load; actual life is probably well below 100k and no source quantifies it. Cheap Chinese relays on 4-relay boards may not match the Hongfa data (the part marking "932-xxVDC-SL-AH" was not found in any source).
- Welding stresses scale with per-closure peak current and contact bounce, so a time lockout only reduces welding via the NTC-hot effect, not by "resting the contacts".

### Gaps
- Could not identify "932-xxVDC-SL-AH" in any datasheet; no official capacitive/inrush rating for it. Omron's exact 10-20x capacitive guide wording not found.

## 3. Cycles per day and lifetime: 2-min vs 10-min vs time-proportioning

### Takeaway
Arithmetic (my calculation, using 1e5 ops as an optimistic ceiling): at one ON per 2 min the relay hits 1e5 ops in ~4.6 months; at 10-min cycling ~1.9 years; once per hour ~11 years. Fast time-proportioning on the mains relay is not viable.

### Cited Findings
- Reference endurance figure used: 1x10^5 OPS at 10 A 250 VAC resistive — [Hongfa HF32FV-G datasheet](https://macrogroup.ru/upload/iblock/a5b/q39aclr1qs7j9ldtdbsd54bont5n9hio/HF32FV_G_en.pdf)

### Inferences (calculation, 1e5 ops)
| Cycle period | ON events/day | Days to 1e5 | Years |
|---|---|---|---|
| 2 min | 720 | 139 | 0.38 |
| 10 min | 144 | 694 | 1.9 |
| 30 min | 48 | 2083 | 5.7 |
| 60 min | 24 | 4167 | 11.4 |
| 10 s PWM | 8640 | 11.6 | 0.03 |
- The 2-minute lockout is a minimum; a real heater duty cycle will be well below the maximum, so actual lifetime depends on the controller (hysteresis band). With hysteresis control of a thermally slow cabinet, a few to a few tens of cycles per hour is typical, so real cycles are probably 100-500/day; 2-min lockout does not materially change that.
- The inrush-derated life could be 10x shorter than the table.

### Gaps
- No source for inrush-derated electrical life.

## 4. Alternatives: DC-side switching, MOSFET/SSR, zero-cross SSR, inrush limiter

### Takeaway
Best approach: keep the SMPS powered (or switch it rarely), and switch the heater pad load on the 12 V DC side with a logic-level low-side MOSFET (or high-side) driven by PWM from the AtomS3. Avoids mains inrush entirely. Mechanical relay on DC is the worst option.

### Cited Findings
- DC is harder on mechanical contacts than AC: no zero crossing to extinguish arcs; material transfer is unidirectional (spike-and-crater); AC-rated contacts need DC derating — [TE contact arc phenomenon](https://www.te.com/usa-en/products/relays-and-contactors/relays/intersection/contact-arc-phenomenon.html); [Digi-Key forum, AC vs DC relay specs](https://forum.digikey.com/t/ac-vs-dc-relay-specifications-coil-ratings-contact-ratings-and-common-mistakes/37667)
- U097 DC rating is 28 V / 10 A, i.e. 12 V / 10 A resistive is within the nominal rating — [M5Stack docs](https://docs.m5stack.com/en/unit/4relay)
- Solid-state switching (MOSFET) replaces the relay in inrush-limiter circuits, with negligible drive losses and no contact welding — [patent text via search, US 6445165 / 6862201 family](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/6445165)

### Inferences
- A 12 V / ~10 A resistive pad (about 1.2 ohm) through a logic-level MOSFET (e.g. Rds(on) < 10 mOhm at 3.3 V gate, or use a 12 V gate driver / module) dissipates P = I²R ~ 1 W or less, needing a small heatsink at most. PWM at ~1-10 Hz (slow, thermally irrelevant) causes no wear and no audible clicking; low frequency also limits EMI. Pad is resistive; add a flyback diode only if wiring inductance matters; a TVS on the 12 V rail is cheap.
- Caveat: PSU must then stay energised continuously. SMPS idle draw is a fraction of a watt to ~0.5 W (not sourced; check datasheet). Keeping the mains relay for a safety cutoff only (e.g. thermal runaway / over-temp), switched rarely, keeps it as a failsafe. Add a hardware thermal cutout (thermal fuse / thermostat) in series regardless.
- A zero-cross SSR on the mains side (e.g. 25 A/ 230 V) avoids inrush spikes by turning on at zero voltage, but an SMPS capacitor input still sees a sharp edge; zero-cross SSR is regularly suggested for SMPS but no source verified here. SSRs leak and drop ~1 V, adding heat; they also fail short. Random-fire (non zero-cross) is worse. Not sourced.
- Inrush limiter alternative: series NTC (cold only; no help for fast restarts) or relay-bypassed NTC; unnecessary if the PSU stays on.

### Gaps
- No sourced datasheet comparisons for zero-cross SSR on SMPS loads, or MOSFET part recommendations; no PSU idle-power figure.

## 5. Recommendation

### Takeaway
A fixed 2-minute lockout is a weak, partly-justified guard: its only real benefit is letting the PSU's NTC cool; it does nothing for contact life per se. Best: eliminate mains switching for control (keep the PSU on; PWM the 12 V pad via a MOSFET). If the relay must stay, use a longer minimum cycle (about 10 min or hysteresis-driven) and an AgSnO2 relay.

### Cited Findings
- See sections 1-4; key sources: [Mean Well LRS-150 spec](https://www.meanwell.com/Upload/PDF/LRS-150/LRS-150-SPEC.PDF), [Hongfa HF32FV-G](https://macrogroup.ru/upload/iblock/a5b/q39aclr1qs7j9ldtdbsd54bont5n9hio/HF32FV_G_en.pdf), [Mornsun](https://mornsun-power.com/html/news-detail/blog-posts/423.html), [Omron FAQ](https://www.ia.omron.com/support/faq/answer/36/faq02165/index.html).

### Inferences
- Is a minimum interval needed? Short intervals (seconds) are the only case where hot-NTC inrush matters; there the PSU sees up to ~60 A repeatedly. Welding is a statistical wear-out risk driven by the number of closures with 50-60 A peaks, not a function of idle time. The user's doubt is reasonable: a 2-minute lockout is neither necessary nor sufficient. A modest 20-30 s minimum off-time (cap bleed + partial NTC cooling) plus a sensible control hysteresis (minimum on-time of a few minutes) gets most of the benefit; 2 min is conservative, 10 min is very conservative, and I have no source for any specific number.
- Preferred hardware: (1) PSU always on, logic-level MOSFET PWM on the 12 V side from the AtomS3 (proportional heating, no wear, finer control for the thermal/humidity model); (2) keep relay 1 as a rarely-toggled safety isolator; (3) if a mains relay must do control, choose an AgSnO2-contact part rated for inrush and keep cycles < ~50/day; (4) always add an independent thermal cutout.
- A fixed gap: the physical bench check is cheap: a mains clamp/CT scope reading of actual inrush for the actual PSU.

### Gaps
- Actual PSU model, NTC cool-down time, relay part identity and inrush-derated life are unknown; the above numbers are estimates.
