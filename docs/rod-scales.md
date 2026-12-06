# Rod scales: weighing 3 rods continuously

Goal: measure how fast the meat dries at different places in the box (front by the glass, middle, back), minute by
minute. That is the evenness we actually care about; the humidity spread is only a stand-in. It also calibrates the
air-based water estimate (which read ~3× high on day 1).

## Layout

Each bar rests at both ends on a scale, so the two readings add up to the bar's full weight wherever the meat hangs.

**Power: the scales go on the main Grove bus, not on the mux.** The mux ports are fed from GPIO G38, which can only
supply a few mA (enough for sensors). Each scale draws roughly 10–15 mA at 5 V, so they hang off the spare (third)
port of the existing main Grove hub (AtomS3 → hub → relay, mux, **spare**), which carries USB 5 V. Their addresses
(0x30 and up) don't clash with the relay (0x26) or the mux (0x70).

```
 main Grove hub (spare port) ──50 cm── split hub ──┬──50 cm── left hubs ── scales at the left ends
                                                    └──50 cm── right hubs ── scales at the right ends
```

Each M5Stack hub has 1 input and 3 outputs. Per side: 3 bars → 1 hub (3 scales); 6 bars → 3 hubs chained
(2 scales + link, 2 scales + link, 2 scales). The scales' own 20 cm cables reach from a hub to the bars near it.

5 V budget: 12 scales ≈ 0.2 A on top of the AtomS3 and relay, inside the 1 A USB fuse (and less once the relay is
replaced by the MOSFET modules).

Check before buying: the scales' I2C pull-ups must go to 3.3 V, not 5 V (the ESP32 pins are not 5 V tolerant).
M5Stack units normally pull up to their own 3.3 V; confirm on the schematic / with the first unit on the spare AtomS3.

- **Mounting:** each scale (40 × 24 × 18 mm) screws onto a small aluminium angle or hardwood block on the side wall,
  in the bar's existing slot, with the M3 nuts that come with it. On top, a saddle (a short piece of aluminium angle
  turned into a V, or a block with a V-notch, held by the top M3 nut holes) carries the bar end.
- **The bar must touch only the two saddles.** Lift it 2–3 mm off the groove floor and leave 1–2 mm clearance at the
  groove sides, so it can't rest on the wood. The groove walls still stop it rolling out.
- Each scale sees about half a bar: ~0.8 kg of fresh meat plus half the bar's weight, well inside 5 kg (knocks when
  hanging the meat are fine).
- Hooks sliding along the bar shift weight between the two ends; the sum doesn't change.
- Keep the scales out of the drips (above the meat zone, at the walls). The electronics are open: wipe off spice dust;
  a 7th scale as a spare (€6) saves a wait if one corrodes.

## Setup (once)

1. **Addresses.** Every scale ships at 0x26, the relay unit's address. With the spare AtomS3-Lite and a small setup
   firmware (Claude provides it), plug in one scale at a time: it is moved to 0x30…0x35 (register 0xFF) and labelled
   L-front 0x30, L-mid 0x31, L-back 0x32, R-front 0x33, R-mid 0x34, R-back 0x35.
2. **Pull-up check** on the spare AtomS3 with the first scale (see above).
3. **Calibrate.** Empty bars in place: tare all six. Put a 1 kg weight (bag of sugar) on each saddle in turn: the
   firmware stores each scale's factor.

## Firmware and site (Claude)

- Read the six scales every few seconds; per bar = left + right − tare. Average over a minute, ignore jumps (meat
  being handled, door) and log `w_front`, `w_mid`, `w_back` (g) with each reading.
- Per bar: drying rate (g/h) and % loss since hanging. Evenness = spread of % loss between bars.
- Tare at session start with empty bars (button on the device page), so hanging the meat gives the start weight.
- The daily hand weighing of one row stays as a check on drift.
