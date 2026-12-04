# Wiring Guide — Biltong Box & EV Car Logger

**Diagrams:** [`diagrams/biltong-box-wiring.png`](diagrams/biltong-box-wiring.png) · [`diagrams/ev-logger-wiring.png`](diagrams/ev-logger-wiring.png)

Every connection for both builds, worked out from the datasheets and schematics
(see `hardware-inventory.md` for part specs).
Rule for both builds: **no soldering.** Everything either plugs in, or two wires are joined
in a WAGO lever connector (written **W#** below).

---

## 0. Shopping-cart review (Mouser cart of 30 Nov 2026)

| # | Item | Qty in cart | Verdict | Why |
|---|---|---|---|---|
| 1 | A103 Atomic CANBus base | 1 | ❌ **Remove** | One CAN bus is enough; the U085 on the CoreS3-SE reads it (§2.00) |
| 2 | A130 Atomic Port ABC base | 1 | ✅ Keep | Biltong Box: turns the AtomS3 header into 3 Grove ports |
| 3 | A034-C Grove cable 50 cm | 2 | ✅ Keep | Cut in half → 4 pigtails (3 needed + 1 spare) |
| 4 | BAT85S-TAP diode | 4 | ✅ Keep | 2 needed (fan PWM) + 2 spare. Vishay has issued an end-of-life notice, but it's in stock |
| 5 | WAGO 221-412 (2-way) | 10 | ❌ **Remove** | Not shipped to EU consumers; signal joints use 3M Scotchlok UY2 instead |
| 6 | WAGO 221-413 (3-way) | 2 | ❌ **Remove** | Not shipped to EU consumers; not needed |
| 7 | WAGO 221-415 (5-way) | 3 | ✅ Keep | W1 (12V+), W2 (0 V), 1 spare |
| 8 | DFR0884 12 V→5 V USB buck | 1 | ✅ Keep | Powers the Biltong AtomS3 from the fan supply (W1/W2) → USB-A→USB-C cable. ⚠ Fan supply must then be ≥ 2.5 A (B1) |
| 9 | Adafruit 4210 QT cable 100 mm | 3 | ➖ Optional | You already own 5× SparkFun PRT-17257 (500 mm), which is enough |
| 10 | Adafruit 5385 QT cable 400 mm | 2 | ➖ Optional | Same reason |
| 11 | U085 Unit CAN | 1 | ✅ **Keep** | EV logger CAN interface, Grove Port B of the CoreS3-SE. Isolated CA-IS3050G |
| 14 | SparkFun CAB-10087 OBD-II → DB9 | 1 | ✅ Keep | Car-CAN on OBD pins 6/14 → DB9 pins 3/5 |
| 16 | Adafruit 5385 STEMMA QT cable 400 mm | 2 | ✅ Keep | Replaces the 500 mm Qwiic cable used on the oil tank. Use it on a NEAR sensor (port 2); the far run uses 2 × 500 mm = 1.0 m. One spare |
| 15 | Industrial microSD 16 GB (e.g. SanDisk 467-SDSDQAF3-016G-I, −25…+85 °C; check stock) | 1 | ✅ **Add** | Survives a hot car; ≤ 16 GB is the CoreS3-SE limit |
| 13 | **K128-SE CoreS3-SE** | 1 | ✅ Keep | EV logger controller: microSD (≤ 16 GB), 16 MB flash, screen, 3 Grove ports. End-of-life but in stock; the full CoreS3 (K128) is a drop-in replacement |
| 12 | K148 PowerHub Kit (with battery) | 1 | ❌ **Remove** | A spare AtomS3-Lite + the vLinker over Bluetooth does the same job (§2.00). No Li-ion battery in a hot car |

Removing #1, #9, #10 and #12 saves about **€57.37**; adding #13 costs about €35.

**Missing — add these**

| For | Item | Where | Why |
|---|---|---|---|
| Biltong | 2× **4-pin PWM fan extension cable** (male ↔ female) | Amazon / PC shop | The Corsair RS120 fans daisy-chain themselves, so **no splitters**. Cut each extension; keep the half whose connector the fan plugs into (the pin end) as a pigtail |
| Biltong | **USB-A → USB-C cable** | Any | DFR0884 → AtomS3 |
| Biltong | **3M Scotchlok UY2** gel-filled connectors (pack, ≥ 7 needed) | Amazon / electrical shop | Signal joints W3, W6–W11 |
| Biltong | **12 V ≥ 2.5 A supply** for fans + DFR0884 (replaces the 1.42 A one) | Any | 1.42 A is too small once the Atom is on it |
| Biltong | **Thermal cut-off**, DC-rated above the heater current (e.g. 70 °C bimetal), + **inline blade-fuse holder** for the heater circuit | Electrical / car-parts shop | Hardware safety. If the firmware hangs, the relay stays latched ON |
| EV (PowerHub only — not needed) | **M5Stack A146-B PwrCAN cable** (2 × 50 cm, XT30(2+2) female) | Mouser 170-A146-B | Mates with the PowerHub CAN connector. Red = V, Black = GND, White = CAN-L, Green = CAN-H |
| EV | **DB9 male → screw-terminal adapter** | Amazon | DB9 end of the CAB-10087 becomes screw terminals: nothing to solder or cap |
| EV | **USB-C car charger** for the 12 V socket (≥ 1 A) + USB-C cable | Any | Powers the CoreS3-SE logger |

---

## 1. Biltong Box

### 1.1 What goes where (overview)

Three separate supplies. Their 0 V sides only meet where noted.

```
 FAN SUPPLY 12 V 1.42 A (own) ──► W1 (12V+) / W2 (0V)
        ├─► Fan pigtail 1 → RS120 #1 ⇒ RS120 #2           (PWM ch 1)
        ├─► Fan pigtail 2 → RS120 #3 ⇒ 40 mm fan           (PWM ch 2, 40 mm plugs into #3's daisy-chain plug)
        └─  W2 also takes Port B black  ◄── the ONLY link between the fan 0 V and the Atom 0 V (required)

 HEATER SUPPLY 12 V 10 A (own) ──► fuse ─► thermal cut-off ─► Relay COM … NO ─► heater pads (§1.5)

 FAN SUPPLY W1/W2 ──► DFR0884 12 V→5 V ──USB-A→USB-C cable──► AtomS3-Lite USB-C
 ┌───────────────────────────── AtomS3-Lite ──────────────────────────────┐
 │  own Grove port (G2=SDA, G1=SCL)                         USB-C (power)  │
 └───────┬───────────────────────────────────────────────────────────────┘
         │  (AtomS3 sits on top of the A130 base)
 ┌───────┴──────────────── A130 Port ABC Base ──────────────────────────────┐
 │  Port A: G38 yellow / G39 white   Port B: G7 / G8   Port C: G5 / G6        │
 └──────────────────────────────────────────────────────────────────────────┘
```

### 1.2 Sensors and relays (all plug-in, one cut wire)

```
AtomS3 Grove ──(hub's cable)──► Grove HUB U006
                                  ├──(relay's cable)──► 4Relay Unit (I2C 0x26) ──► mains loads (§1.5)
                                  ├──► Adafruit 4528 Grove→QT cable ──► PCA9548 mux (0x70)
                                  │        └─ its RED wire is CUT (see §1.4)
                                  └──► (spare)

PCA9548 mux  (set the "Vlogic" switch to 3V)
  port 0 ──PRT-17257 500 mm──► SHT41 #1
  port 1 ──PRT-17257 500 mm──► SHT41 #2
  port 2 ──PRT-17257 500 mm──► SHT41 #3
  port 3 ──PRT-17257──► Qwiic Adapter ──PRT-17257──► SHT41 #4 (far, ~1 m)
  ports 4–7: empty

Each SHT41 uses ONE of its two connectors. Never chain one SHT41 into another.
```

### 1.3 Fans (Port B, Port C and Port A white)

Fans: **Corsair RS120** (CO-9050193-WW), 12 V, rated 0.4 A each, 2100 rpm, built-in daisy-chain plugs.
Per channel: fan 1's 4-pin plug goes into the pigtail; fan 2 plugs into fan 1's daisy-chain plug.
Pigtail = a 4-pin fan extension cable, cut. Before cutting, label the 4 wires by pin position:
pin 1 = GND, pin 2 = +12 V, pin 3 = tach, pin 4 = PWM (next to the plastic key). Colours vary by brand.

```
Pigtail 1 ◄── Fan 1 plug ── Fan 1 ══daisy-chain══ Fan 2
Pigtail 2 ◄── Fan 3 plug ── Fan 3 ══daisy-chain══ Fan 4
```

```
Port B yellow G7 ── W6 ──|◄── W7 ── Pigtail 1 PWM (pin 4)
                          ↑ BAT85 diode: striped end ( | ) toward the ESP32 side
Port B white  G8 ── W8 ── Pigtail 1 TACH (pin 3)
Port B black GND ── W2 (GND, 5-way)
Port B red    5V ── W5 (5V park, never used)

Port C yellow G5 ── W9 ──|◄── W10 ── Pigtail 2 PWM (pin 4)
Port A white G39 ── W11 ───────────── Pigtail 2 TACH (pin 3)

Pigtail 1 & 2  +12 V (pin 2) ── W1 (12V+)
Pigtail 1 & 2  GND   (pin 1) ── W2 (GND)
```

### 1.4 3.3 V feed for the sensors (Port A yellow)

The AtomS3's 3V3 pin is covered by the base. GPIO **G38 is driven HIGH** and used as a
3.3 V supply for the mux and the four SHT41 boards (a few mA in total). **No buck converter is needed:**
every board has its own 3.3 V regulator; G38 only sets the I2C pull-up level to 3.3 V instead of 5 V.

```
Adafruit 4528 cable: cut ONLY the red wire, about 3 cm from the Grove end.
   long red end (goes to mux)  ──► W3 (Scotchlok UY2) ◄── Port A yellow G38
   short red end (Grove 5 V)   ──► cut short and taped   ← never connect it to anything else
Port A/B/C red 5V, Port A black, Port C black, Port C white (G6, spare) ──► each cut short and taped
```

The SEN0211 current clamp is **not** part of this build: it's in use on the oil-tank monitor.

### 1.5 Heater pads (12 V 10 A, supply switched on its 230 V side)

```
Mains L ──► Relay 1 COM … NO ──► heater PSU L      (relay switches the PSU on/off)
Mains N ───────────────────────► heater PSU N
Mains PE ──────────────────────► heater PSU PE (earth)
Heater PSU 12V+ ──► 15 A fuse ──► thermal cut-off (≥ 15 A, e.g. KSD301 16 A, 70 °C N/C) ──► heater pads +
Heater PSU 0V   ─────────────────────────────────────────────────────────────────────► heater pads −
```

- **Fitted PSU:** generic 12 V 30 A (360 W) fan-cooled LED supply ("tempo di saldi", no datasheet, no inrush figure).
  It runs at about a third of its rating for the 120 W pads. Mount it outside the cabinet (the cabinet air is humid).
- **Relay load:** the PSU's mains input is only ~0.6 A AC at 120 W, well inside 250 V / 10 A.
- ⚠ **Inrush:** a switch-mode PSU draws a short current spike (often 30–60 A for under 1 ms) each time
  it's switched on. That's above the relay's 16 A instantaneous rating, and over many cycles it can weld the contacts shut,
  leaving the heater stuck ON. Check the PSU datasheet's "inrush / cold start current". If it's over ~16 A, fit an
  **NTC inrush limiter** (e.g. 5 Ω, ≥ 3 A) in series with the relay's mains output, joined with WAGOs. Keep switching
  infrequent (firmware minimum on/off time of a few minutes, which also suits a slow heater).
- **Thermal cut-off is essential** for the same reason, and it must sit at the pads in the 12 V line (rated ≥ 15 A).
- **PSU at 100 %:** 10 A of pads on a 10 A supply runs it flat out. Check the pads' real current; a 12.5 A+ supply
  would run cooler and last longer.
- **12 V heater wiring:** ≥ 1.5 mm² (2.5 mm² better) from PSU → fuse → cut-off → pads. Mains joins: WAGO 221-412/413 (450 V / 32 A).
- Find the relay COM/NO pin pairs with a continuity tester before wiring. Mains wiring checked by a competent person.

### 1.6 Every connection checked

| # | From → To | Method | Engineering check |
|---|---|---|---|
| B1 | Fan PSU 12 V 1.42 A (own) → W1 / W2 | WAGO 221-415 (cut DC lead) | ⚠ Load: 3 × RS120 at 0.4 A **rated maximum** = 1.2 A + 40 mm fan (~0.05–0.15 A) ≈ 1.3 A of 1.42 A. Real running current is usually well below the rating, but **measure it** (§1.7). If the supply cuts out when all fans start at 100 %, use a 12 V 2 A supply instead. No extra fuse needed: a 1.42 A supply can't overheat the wiring |
| B1b | Heater PSU 12V+ → fuse → thermal cut-off → relay → pads | Screw plugs / WAGO | ✅ **Fuse required** here: a 10 A supply can overheat thin wire. Size the fuse to the heater wire. Thermal cut-off DC-rated above the heater current |
| B4 | W1/W2 → DFR0884 → AtomS3 USB-C | WAGO + USB-A→C cable | ✅ 5 V. Peak ≈ 0.75 A at 5 V ≈ 0.4 A from 12 V. ⚠ With the DFR0884 on it the fan supply carries ≈ 1.7 A: **use a 12 V ≥ 2.5 A fan supply** (1.42 A is too small). The heater supply can't be used: its mains side is switched off by the relay |
| B5 | AtomS3 on A130 | Plug | ✅ A130 lists AtomS3-Lite as supported. Port A = G38/G39, B = G7/G8, C = G5/G6. **Confirmed:** M5Stack's own A130 example photo shows a unit plugged into the Atom's own Grove port (bottom end, next to USB-C) while seated |
| B6 | AtomS3 Grove → HUB | HUB's Grove cable | ✅ I2C SDA=G2, SCL=G1. HUB is passive |
| B7 | HUB → 4Relay | Relay's Grove cable | ✅ 0x26. STM32 I2C pins are 5 V tolerant. Relay coils on 5 V |
| B8 | HUB → 4528 → mux | Plug (red cut, §1.4) | ✅ With the red wire on G38 (3.3 V), the mux's 10 kΩ pull-ups go to 3.3 V, not 5 V. **This was the critical fix.** The mux pull-ups are then the only bus pull-ups, so the relay needs G38 HIGH too |
| B9 | Mux Vlogic switch → "3V" | Switch | ✅ Downstream ports at ~3.2 V |
| B10 | Mux ports 0–3 → SHT41 #1–#4 | QT cables | ✅ One 0x44 per port, no conflicts. SHT41 pull-ups go to ~3.2 V |
| B11 | Far SHT41 via Qwiic Adapter | 2× 500 mm | ✅ ~1 m with 10 kΩ pull-ups. OK at 100 kHz; drop to 50 kHz if reads fail |
| B12 | G38 → W3 → mux V+ | Scotchlok UY2 | ✅ Load a few mA, within GPIO limits. Use the strongest drive setting. About 100 µF of board capacitors charge in a few ms at switch-on (brief, self-limited). Turn G38 on at boot **before** starting I2C |
| B13 | Grove-side red stub, Port A/B/C red | Cut short + tape | ✅ Unused 5 V ends insulated individually. **Never join them to W1 (12 V)** |
| B14 | G7 / G5 → BAT85 → pigtail PWM | 2× 221-412 per channel | ✅ ESP32 LOW → diode pulls fan PWM to ~0.3 V (fan reads LOW). ESP32 HIGH → diode blocks, fan's own pull-up (≤ 5.25 V) makes HIGH. No voltage above 3.3 V reaches the ESP32. Diode rated 30 V, leakage 2 µA, ~10 pF (fine at 25 kHz). Worst case sink current: 2 daisy-chained fans × 5 mA (Intel 4-pin spec maximum) = 10 mA, well within the ESP32's sink rating; fan then sees ≈ 0.5–0.6 V, under its 0.8 V LOW threshold. If the controller is off, fans run at 100 % — fails safe |
| B15 | G8 / G39 → pigtail TACH | 221-412 | ✅ Fan tach is open-collector; ESP32 internal pull-up to 3.3 V. A daisy-chain reports one fan's speed per channel. **Check first** (§1.7 step 3) |
| B16 | Port B black → W2 | WAGO | ✅ **Essential now:** the Atom (USB adapter) and the fans (fan PSU) are on separate supplies, and this wire is the only common 0 V for the PWM/tach signals. Safe to join: both supplies have isolated (SELV) outputs |
| B17 | Pigtail +12 V / GND → W1 / W2 | WAGO | ✅ Fans powered directly from the fan PSU. ≤ 0.8 A through each pigtail and daisy-chain plug: fine for 4-pin fan connectors. The 40 mm fan plugs into RS120 #3's daisy-chain plug: if it's a 4-pin fan it's speed-controlled with ch 2; a 3-pin fan fits too but runs at full speed |
| B17b | 0 % PWM | Firmware | ✅ RS120 has a **Zero RPM mode**: fans stop at low duty, so no relay is needed to switch them off |
| B19 | Unused Port A/C black, Port C white (G6) | Cut short + tape | ✅ Nothing bare left loose |
| B20 | Relay 1 → heater PSU mains L | Screw plugs | ✅ ~0.6 A AC continuous. ⚠ PSU inrush can exceed the relay's 16 A peak: check the datasheet, add an NTC limiter if needed (§1.5) |
| B21 | 12 V heater line: fuse 15 A → thermal cut-off ≥ 15 A → pads | WAGO / screw | ✅ Cut-off is the hardware backstop if a relay welds or the firmware hangs. Heater on/off is confirmed by the SHT41 temperatures rising |

**Joints (Biltong):** W1 (12V+) and W2 (0 V) = WAGO 221-415 from the Mouser basket (they carry ~1.7 A; one spare). W3, W6/W7, W9/W10 and W8/W11 = **3M Scotchlok UY2** gel-filled connectors (7; push wires in, squeeze with pliers; fit 19–26 AWG including diode legs; seal out humidity). Unused wire ends (4× red 5 V, Port A/C black, Port C white) = cut short and wrapped in tape, no connector. Twist-and-tape is **not** used for joints: thin wires loosen and corrode in a warm, humid box.
**Heater joins are extra** (fuse holder, thermal cut-off, pad wires): use 221-412/413 bought locally, rated 32 A.

**Thin wires in WAGOs:** Grove, Qwiic and diode legs are at or below the 0.14–0.2 mm² minimum.
Strip **22 mm**, fold the bare end back on itself so it's doubled to 11 mm, insert fully, then tug-test.
Diode legs: bend the last 11 mm back onto itself the same way.

### 1.7 Bring-up order (do it in this order)

1. **Relay contacts:** with nothing powered, use a continuity tester to find the COM/NO pin pairs on each HT3.96 terminal.
2. **Fan supply only:** fan PSU → W1/W2 → pigtails with all 4 fans. Fans should spin at full speed (PWM floating = 100 %).
   **Measure the total current** with a meter in series (or a clamp meter on W1's lead): it must be comfortably under 1.42 A.
   Switch the supply off and on a few times. If the fans stutter or the supply cuts out at start-up, use a 12 V 2 A supply.
3. **Fan signal check, before connecting to the Atom:** with fans running, measure each pigtail's
   - PWM wire to GND: expect **3.3–5.25 V**.
   - TACH wire to GND: expect it to float near 0 V. If it sits at **5 V or 12 V**, that fan has its own pull-up. **Don't connect it to the ESP32**; tell me.
4. **AtomS3 alone on USB:** flash the firmware. Measure G38 (Port A yellow) = **~3.2 V**.
5. **I2C scan:** expect 0x26 and 0x70. With mux port n opened, expect 0x44 on each of ports 0–3.
6. **Fans to the Atom:** connect W6–W11. PWM 30 %/60 %/100 % should change speed, and tach should read sensible RPM (2 pulses per revolution).
7. **Heater last:** mains → relay → PSU → fuse → cut-off → pads, in an enclosure, checked by a competent person. Switch it with the relay a few times and confirm the SHT41s see the temperature rise.

### 1.8 Firmware pin map (Biltong)

| Function | Pin / address | Setting |
|---|---|---|
| I2C | SDA G2, SCL G1 | 100 kHz, internal pull-ups on |
| Sensor-branch 3.3 V | G38 | Output HIGH, strongest drive. Set **before** I2C init, wait 50 ms |
| Fan PWM ch 1 (fans 1+2) | G7 | 25 kHz. Not inverted (duty = speed) |
| Fan PWM ch 2 (fans 3+4) | G5 | 25 kHz |
| Fan tach ch 1 / ch 2 | G8 / G39 | Pulse counter, internal pull-up, 2 pulses/rev |
| Spare | G6 | Unused (capped) |
| Relays | I2C 0x26 | Reg 0x11: bit 0 = relay 1 … bit 3 = relay 4 (confirmed on the hardware) |
| Mux | I2C 0x70 | Write `1<<n` to select port n (0–3) |
| SHT41 | I2C 0x44 behind mux | 0xFD high-precision read |

---

## 2. EV Car Logger

### 2.00 Recommended build: CoreS3-SE + U085 CAN unit + GPS + microSD (one CAN bus: Car-CAN)

One CAN connection is enough (§2.2b): the logger listens to Car-CAN broadcasts and polls the battery
controller through the car's gateway. It logs to microSD.

```
 Car 12 V socket ──► USB-C car charger ──USB-C cable──► CoreS3-SE (industrial microSD inside)
                                                         ├─ Port B (black Grove) ──(U085 cable)──► U085 Unit CAN
                                                         └─ Port C (blue Grove)  ──(U190 cable)──► U190 GPS ──► antenna on dash

 Car OBD-II ──► SparkFun CAB-10087 ──► DB9 screw adapter        U085 screw plug (HT3.96)
                                         pin 3 (CAN-H, OBD 6)  ──► pin 4  CAN_H
                                         pin 5 (CAN-L, OBD 14) ──► pin 3  CAN_L
                                                                   pin 2  (not connected)
                                         pin 1 (sig GND, OBD 5) ─► pin 1  GND/shield
                                         pin 9 (+12 V, OBD 16)  ── LEAVE EMPTY
             (twist the CAN-H/CAN-L pair; a spare Grove pigtail works as the wire.
              Do NOT fit the 120 Ω resistor that comes with the U085.)
```

| # | Connection | Check |
|---|---|---|
| L1 | Car socket → USB-C charger → CoreS3-SE | ✅ 5 V. CoreS3-SE ~0.17 A. Grove ports supply up to 0.68 A on USB power: U085 + GPS ≈ 0.1–0.15 A. Socket live only with the car on: no 12 V battery drain. No internal battery, so the logger stops with the car |
| L2 | U085 → Port B | ✅ Plug-in. Yellow = CAN TX = **G9**, White = CAN RX = **G8**. U085 logic side runs at 3.3 V, safe for the ESP32 |
| L3 | U190 → Port C | ✅ Plug-in. G17 TX → GPS RX, G18 RX ← GPS TX. 115200 8N1 |
| L4 | U085 → car | ✅ Isolated CA-IS3050G with fuses, TVS and gas discharge protection. No termination fitted: correct, the car bus is already terminated. Terminal pin 1 to OBD pin 5 |
| L5 | OBD pins | ✅ CAB-10087 maps OBD 6→DB9 3 (CAN-H), 14→5 (CAN-L), 5→1 (signal GND). DB9 pin 9 (OBD 16, always-on 12 V) stays empty |
| L6 | Storage | ✅ microSD ≤ 16 GB: hundreds of hours of raw CAN frames, or years of decoded data. Close and reopen the log file every few seconds so a power cut at switch-off loses almost nothing |

**Firmware:**
- Call `M5.Power.setExtOutput(true)` first. The Grove ports' 5 V is switched by the power chip.
- TWAI on TX=G9, RX=G8, 500 kbit/s, 11-bit IDs. Start in **listen-only** and log every frame to SD.
- Then poll the battery controller (0x79B → 0x7BB, ISO-TP) 5–10 times a second for pack current, voltage and charge level.
- GPS on UART TX=G17 / RX=G18. The RTC (BM8563) keeps time between trips; set it from GPS.

The vLinker stays useful for phone diagnostics. The car has one OBD port, so use one or the other.
The PowerHub sections below (2.0–2.3) are kept for reference only.

There are two ways to get the car's data. **Option A needs no wiring into the car at all** and is recommended.

### 2.0 Option A — vLinker iCar Pro 2S Bluetooth OBD adapter (recommended)

```
 Car OBD-II port ──► vLinker iCar Pro 2S (plugs straight in, stays there)
                          ┊  Bluetooth Low Energy (ELM327 commands)
                          ┊
 PowerHub (ESP32-S3) ◄────┘    no cable between them

 Car 12 V accessory socket ──► 12V-plug → 5.5×2.1 mm lead (fused) ──► PowerHub "DC 9–20 V" jack
 U190 GPS unit ──(its Grove cable)──► PowerHub PORT.UART (blue Grove port)
 GPS SMA antenna (1 m lead) ──► U190; antenna on the dash, under the windscreen
 PowerHub's own Wi-Fi/BLE antenna (SMA) ──► screwed on (needed for the BLE link)
```

| # | Connection | Check |
|---|---|---|
| A1 | vLinker → OBD-II | ✅ Commercial adapter with its own protection. Sleeps at ~3 mA when the car is off, so it can stay plugged in |
| A2 | vLinker ⇄ PowerHub | ✅ ESP32-S3 supports BLE; the vLinker uses BLE 5.2 (that's how it works with iPhones). The firmware acts as a BLE client and sends ELM327 `AT`/OBD/UDS requests. Its EV features (headers, filters, flow control) cover EV-specific data such as state of charge and battery temperature |
| A3 | Limits | ⚠ Only one BLE connection at a time: close phone OBD apps while logging. Polled requests (roughly 10–20 values per second) rather than full raw-bus capture |

With Option A you do **not** need the A146-B cable, the CAB-10087 cable or the DB9 adapter.
E1 (power), E7 (GPS) and E8 (antenna) below still apply.

### 2.1 Option B — wired CAN (diagram)

```
 Car 12 V accessory socket ──► 12V-plug → 5.5×2.1 mm lead (fused) ──► PowerHub "DC 9–20 V" jack

 Car OBD-II port ──► SparkFun CAB-10087 (OBD-II → DB9) ──► DB9-male screw-terminal adapter
                                                              │
         DB9 pin 3 (CAN-H, OBD 6)  ── screw ── A146-B GREEN ──┤
         DB9 pin 5 (CAN-L, OBD 14) ── screw ── A146-B WHITE ──┤──► XT30(2+2) plug ──► PowerHub "PWR CAN"
         DB9 pin 1 (signal GND, OBD 5) ─ screw ─ A146-B BLACK ┤
         DB9 pin 9 (+12 V battery, OBD 16) ── LEAVE EMPTY     │
                                 A146-B RED (power) ── capped in a WAGO, NOT connected

 PowerHub "120 Ω" switch next to the CAN port ──► OFF

 U190 GPS unit ──(its Grove cable)──► PowerHub PORT.UART (blue Grove port)
 GPS SMA antenna (1 m lead) ──► U190; antenna on the dash, under the windscreen
```

If both ends of the A146-B are XT30 plugs, cut it in half: one half for this build, one spare.

### 2.2 Every connection checked

| # | From → To | Method | Engineering check |
|---|---|---|---|
| E1 | Car 12 V socket → PowerHub DC jack | Plug lead | ✅ Jack takes 9–20 V, centre-positive. Behind it: reverse-polarity diode, 1.5 A resettable fuse, and a buck converter rated to 55 V. The socket is usually only live with the car on, so it doesn't drain the 12 V battery; the internal battery covers the gaps |
| E2 | OBD-II → CAB-10087 → DB9 adapter | Plug + screw terminals | ✅ Cable maps OBD 6→DB9 3 (CAN-H), 14→5 (CAN-L), 5→1 (signal GND), 4→2 (chassis GND), 16→9 (+12 V). Pin 9 stays empty, so the car's always-on 12 V isn't connected |
| E3 | DB9 terminals → A146-B wires | Screw terminals | ✅ Green = H, White = L, Black = GND per M5Stack pin map. Twist green/white together. Signal wires are 26 AWG; fold them back before screwing them down |
| E4 | A146-B red | WAGO cap | ✅ The PowerHub can **output** ~12 V on this pin. It must not touch the car's 12 V |
| E5 | A146-B → PowerHub PWR CAN (XT30) | Plug | ✅ Transceiver SIT1044 (3.3 V logic), with 20 mA fuses and a TVS on CAN-H/L. Not isolated; its ground is shared with the car through E1 and E3, which is correct for CAN |
| E6 | 120 Ω switch OFF | Switch | ✅ The car's bus is already terminated at both ends. A third 120 Ω would load it to ~40 Ω and could upset the car's own CAN traffic |
| E7 | U190 → PowerHub Port C | Grove cable | ✅ U190 is designed for a Port C (UART) socket. 5 V, 41 mA; Port C can supply 300–600 mA. **Port C power is switched; enable it in firmware.** If no NMEA arrives, swap RX/TX in firmware |
| E8 | Antenna → U190 SMA | Screw | ✅ Active antenna, needs a sky view |

### 2.2b Target car: Nissan Leaf ZE0 (2010/2011) — is one CAN enough?

**Yes, for logging.** The Leaf has three CAN buses, all on the OBD-II port:

| Bus | OBD pins | Carries | Reached by our setup? |
|---|---|---|---|
| **Car-CAN** | 6 (H) / 14 (L) | General vehicle data **plus** diagnostic access to the battery controller (LBC) | ✅ CoreS3-SE + U085 (§2.00) |
| EV-CAN | 12 / 13 (sources disagree on which is H/L) | High-rate battery and drivetrain broadcasts (e.g. 0x1DB at 100 Hz) | ❌ Not needed |
| AV-CAN | 3 / 11 | Navigation and display screen | ❌ Not needed |

What Car-CAN gives you (CAN 11-bit, 500 kbit/s; the Leaf has **no** standard OBD-II PIDs):

- **Listening to Car-CAN** (the Gen-1 Leaf has no secure gateway):
  - 0x5B3: state of health and battery energy (GIDs × 80 Wh), 2 Hz
  - 0x5C5: odometer, 10 Hz
  - 0x284: wheel and vehicle speed
  - 0x292: 12 V battery voltage
- **Asking the battery controller** (request 0x79B, reply 0x7BB; the same method LeafSpy and OVMS use):
  - state of charge, pack voltage and current, Hx, Ah
  - all 96 cell-pair voltages
  - the 4 battery temperatures
  - polled a few times per second
- **GPS:** speed, position and altitude, as a cross-check.

**What only EV-CAN would add:** 100 Hz raw current/voltage, motor rpm and torque, and detailed charger frames.
That matters for drivetrain analysis, not for trip/battery logging. OVMS uses both buses because it also does
remote control and detailed charge reporting.
If you ever need EV-CAN, it needs a second CAN controller (ESP32-S3 has only one), e.g. the spare AtomS3-Lite
+ A103 CAN base, on pins 12/13 through a custom OBD pigtail.

⚠ **Adapter check:** LeafSpy's developer reports that many cheap ELM327 clones no longer work with the Leaf, and recommends
vLinker FD+/MC+/FS or LELink. The **iCar Pro 2S isn't on that list**. Test it early: with a phone app (Car Scanner, or LeafSpy Pro
if it connects), confirm you get battery data before writing firmware. Note that the first Leafs sold in late 2010 are model year 2011;
LeafSpy covers 2011+.

### 2.3 EV firmware pin map

| Function | Pin | Setting |
|---|---|---|
| CAN (TWAI) | TX G39, RX G40 | **Listen-only** to start. Bit rate is car-specific (OBD-II usually 500 kbit/s). Many EVs only answer OBD/UDS requests through a gateway, so you'll have to send requests: start read-only and test carefully |
| GPS UART | Port C: G1 / G2 | 115200 8N1, NMEA. Enable Port C power first |
| Free | Port A (red Grove): G15 / G16 | Spare |

### 2.4 EV warnings

- **Temperature:** the PowerHub (and the AtomS3) are rated **0–40 °C**. A parked car in sun goes well past that, and the kit includes a **Li-ion NP-F550 battery**. Mount it out of direct sun. Take it out of the car in hot weather, or remove the battery.
- The OBD-II port is the car's diagnostic bus. Plug in with the car off, and start in listen-only mode.

---

## 3. Parts used by the oil-tank monitor (other project, already built)

From `Guillaumeds/atoms3_oilheater`: **AtomS3-Lite #1**, **SEN0311 A02YYUW ultrasonic** (TX → G39), **SEN0211 current clamp**
(A → G8, on the boiler's live core), DS18B20 probes on G7. These are **not available** to the Biltong Box or the EV logger.

| AtomS3-Lite | Project |
|---|---|
| #1 | Oil-tank monitor |
| #2 | Biltong Box |
| #3 | Spare |

---

## 4. Summary of checks that could not be closed on paper

1. Fan PWM pull-up voltage and tach type: measure (§1.7 step 3).
2. Relay COM/NO pin pairs: continuity test (§1.7 step 1).
3. GPS RX/TX orientation: swap in firmware if there's no data.
4. Corsair daisy-chain tach: confirm one fan's RPM per channel (erratic or doubled readings mean both tachs are joined; ignore tach then).
5. Leaf (ZE0): Car-CAN 500 kbit/s on OBD 6/14, no secure gateway. Confirm by listening for 0x5B3/0x5C5 before polling 0x79B.
6. Heater PSU inrush current against the relay's 16 A peak rating (§1.5).
