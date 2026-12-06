# Rod scales: weighing 3 rods continuously

Goal: measure how fast the meat dries at different places in the box (front by the glass, middle, back), minute by
minute. That is the evenness we actually care about; the humidity spread is only a stand-in. It also calibrates the
air-based water estimate (which read ~3× high on day 1).

## Layout

The 3 bars run left to right at the same height (front ≈ 2 cm behind the glass, middle, back; see `GEO.barZ` in
`worker/public/flow.js`). Each bar rests at both ends on a scale, so the two readings add up to the bar's full
weight wherever the meat hangs.

```
 left wall                                   right wall
 [hub L]─┬─ scale L-front ══ front bar ══ scale R-front ─┬─[hub R]
         ├─ scale L-mid   ══ mid bar   ══ scale R-mid   ─┤
         └─ scale L-back  ══ back bar  ══ scale R-back  ─┘
   │                                                        │
 100 mm Grove→STEMMA + Qwiic Adapter + 500 mm Qwiic        same
   │                                                        │
 GPIO board's 2nd Qwiic port (mux 7)        bottom-back SHT41's 2nd port (mux 5)
```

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
2. **Power check.** The scales are made for 5 V; the mux ports give 3.3 V. Try the first scale on the box before
   fitting all six. Fallback: feed the hubs from the AtomS3's own 5 V Grove port.
3. **Calibrate.** Empty bars in place: tare all six. Put a 1 kg weight (bag of sugar) on each saddle in turn: the
   firmware stores each scale's factor.

## Firmware and site (Claude)

- Read the six scales every few seconds; per bar = left + right − tare. Average over a minute, ignore jumps (meat
  being handled, door) and log `w_front`, `w_mid`, `w_back` (g) with each reading.
- Per bar: drying rate (g/h) and % loss since hanging. Evenness = spread of % loss between bars.
- Tare at session start with empty bars (button on the device page), so hanging the meat gives the start weight.
- The daily hand weighing of one row stays as a check on drift.
