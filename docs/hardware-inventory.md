# Biltong Box — Hardware Inventory (design inputs)

What has been bought, what each part really is electrically, and the system-level
constraints that follow. Use this as the input for wiring, firmware and enclosure design.

Legend for the **Source** notes:
**DS** = manufacturer datasheet / docs, **SCH** = read from the manufacturer's schematic,
**MOU** = Mouser product page, **EST** = estimate, needs measuring, **VERIFY** = conflicting or unconfirmed.

---

## 1. Purchased (Mouser order, invoice 92961191, shipped 10 Oct 2026)

| # | Mouser No | Mfr No | Part | Qty | Unit € | Ext € |
|---|---|---|---|---|---|---|
| 1 | 170-C124 | C124 | M5Stack **AtomS3-Lite** (ESP32-S3FN8 controller) | 3 | 7.15 | 21.45 |
| 2 | 170-U097 | U097 | M5Stack **Unit 4Relay** (I2C, 4× 10 A relays) | 1 | 11.14 | 11.14 |
| 3 | 170-U006 | U006 | M5Stack **1-to-3 Grove HUB** (passive) | 1 | 3.01 | 3.01 |
| 4 | 485-5626 | 5626 | Adafruit **PCA9548 8-channel STEMMA QT I2C mux** | 1 | 5.98 | 5.98 |
| 5 | 485-5776 | 5776 | Adafruit **SHT41** temp/RH breakout, STEMMA QT | 4 | 5.12 | 20.48 |
| 6 | 485-4528 | 4528 | Adafruit **Grove → STEMMA QT cable**, 100 mm | 1 | 1.68 | 1.68 |
| 7 | 474-PRT-17257 | PRT-17257 | SparkFun **Qwiic cable, flexible, 500 mm** | 5 | 2.37 | 11.85 |
| 8 | 474-DEV-14495 | DEV-14495 | SparkFun **Qwiic Adapter** (cable joiner / breakout) | 1 | 1.38 | 1.38 |
| 9 | 170-U190 | U190 | M5Stack **Unit GPS SMA** (GPS/BDS, UART) | 1 | 10.75 | 10.75 |
| 10 | 426-SEN0311 | SEN0311 | DFRobot **A02YYUW waterproof ultrasonic distance sensor** (UART) | 1 | 16.65 | 16.65 |
| 11 | 426-SEN0211 | SEN0211 | DFRobot **Gravity analog AC current sensor** (clamp probe + board) | 1 | 17.11 | 17.11 |
| 12 | 485-1956 | 1956 | Adafruit **premium male/male jumper wires**, 20 × 75 mm | 1 | 1.68 | 1.68 |
| | | | | | **Total** | **123.16** |

## 2. Owned, not from this order

| Item | Qty | Known | Unknown (to fill in) |
|---|---|---|---|
| Corsair **RS120** 120 mm PWM fan (CO-9050193-WW, white), driven as **2 channels × 2 fans** | 4 (triple pack bought; a 4th is needed) | 12 V DC, **0.4 A rated** (4.8 W), up to 2100 rpm, 72.8 CFM, 4.15 mmH₂O, 36 dBA, magnetic dome bearing. 4-pin PWM with **built-in daisy-chain plug**. **Zero RPM mode** (stops at low duty) | PWM pull-up voltage and tach type: measure (wiring guide §1.7) |
| vLinker **iCar Pro 2S** OBD-II adapter | 1 | Bluetooth 5.2 Low Energy, ELM327-compatible, EV/hybrid support (headers, filters, flow control), auto-sleep ~3 mA | BLE service UUIDs: discover in firmware |

## 3. Proposed in design discussion, **not yet bought**

> Superseded by the cart review in [`wiring-guide.md`](wiring-guide.md) §0, which also covers the EV logger parts.

| Item | Why it's needed | Status |
|---|---|---|
| M5Stack **A130 Atomic Port ABC Base** | Turns the AtomS3 header into 3 Grove ports (no Dupont on header) | Not bought |
| 2× Schottky diode (BAT85S-TAP or 1N5819-T) | Open-drain style fan PWM drive, keeps fan's 5 V pull-up off the ESP32 | Not bought |
| WAGO 221-412/413/415 lever connectors (~14) | Solder-free wire joins | Not bought |
| 12 V ≥ 2 A supply (e.g. Mean Well GE24I12-P1J + UK plug) + 2.1 mm jack-to-screw-terminal (Adafruit 368) | Fan power | Not bought |
| 2× 4-pin PWM fan extension cable (to cut into pigtails) | RS120 fans daisy-chain, so no splitters needed | Not bought |
| 3× spare Grove cables to cut (e.g. M5Stack A034-C) | Pigtails from Port A/B/C | Not bought |

---

## 4. Part details

### 4.1 M5Stack AtomS3-Lite (C124) — ×3

| Parameter | Value | Source |
|---|---|---|
| SoC | ESP32-S3FN8, dual-core Xtensa LX7 @ 240 MHz, 8 MB flash, no PSRAM | DS |
| Radio | Wi-Fi 802.11 b/g/n 2.4 GHz, BLE 5.0, built-in 3D antenna | DS/MOU |
| Supply | 5 V via USB-C. USB VBUS → **F1 6 V / 1 A PPTC polyfuse** → `VIN_5V` | SCH |
| 3.3 V rail | SY8089 buck (2 A IC; inductor L4 rated 1.2 A) → `VDD_3V3` | SCH |
| Operating temp | **0 … 40 °C** (keep it outside the hot drying zone) | DS |
| Size / weight | 24 × 24 × 9.5 mm, 5.3 g, M2 screw hole on back | DS |
| Onboard I/O | IR LED (G4), WS2812C-2020 RGB LED (G35), button (G41) | DS |
| Programming | USB-C native USB (CDC). Download mode: hold reset ~2 s until green LED, release | DS |
| Frameworks | Arduino (M5Unified), ESP-IDF, PlatformIO (`board = esp32-s3-devkitc-1`, `-DARDUINO_USB_CDC_ON_BOOT=1`), UiFlow2 | DS |

**Grove port (HY2.0-4P, J6)** — SCH

| Pin | Signal | M5 wire colour | Notes |
|---|---|---|---|
| 1 | GPIO1 | White | I2C **SCL** (M5 convention) |
| 2 | GPIO2 | Yellow | I2C **SDA** (M5 convention) |
| 3 | VIN_5V | Red | **5 V** (after the 1 A polyfuse), not 3.3 V |
| 4 | GND | Black | |

- ESD5Z3V3 TVS diodes on GPIO1/GPIO2. **No I2C pull-ups** on the AtomS3-Lite.
- Grove = 5 V power with 3.3 V logic. **ESP32-S3 pins are not 5 V tolerant.**
- Trust pin position, not wire colour: Seeed and Adafruit cables use different colours for the same positions.

**Bottom header (female 2.54 mm)** — SCH

| J3 pin | Signal | | J4 pin | Signal |
|---|---|---|---|---|
| 1 | 3V3 | | 1 | G39 |
| 2 | G5 | | 2 | G38 |
| 3 | G6 | | 3 | 5V (VIN_5V) |
| 4 | G7 | | 4 | GND |
| 5 | G8 | | | |

**GPIO capabilities relevant to this design**

| GPIO | Where | ADC | Notes |
|---|---|---|---|
| G1, G2 | Grove | ADC1 | Used for main I2C |
| G5, G6, G7, G8 | Header J3 | **ADC1** (CH4–CH7) | Only free ADC-capable pins. ADC1 works alongside Wi-Fi |
| G38, G39 | Header J4 | no | Digital only |

- Any free GPIO can be LEDC PWM (25 kHz OK), PCNT pulse counter (fan tach), UART RX/TX, or I2C via the GPIO matrix.
- ESP32-S3 has 2× I2C, 3× UART (USB-CDC is used for the console, so UART0 is free), 8-ch LEDC.

### 4.2 M5Stack Unit 4Relay (U097)

| Parameter | Value | Source |
|---|---|---|
| Controller | STM32F030F4P6 (3.3 V from XC6206 LDO). I2C pins PA9/PA10 are 5 V tolerant | DS/SCH |
| Interface | Grove HY2.0-4P: Black GND, Red 5V, Yellow SDA, White SCL | DS |
| I2C address | **0x26** (fixed) | DS |
| I2C pull-ups | **None on the board** | SCH |
| Relays | 4× mechanical, part marked `932-xxVDC-SL-AH`, **5 V coils** driven by SS8050 NPN with flyback diodes | SCH |
| Contact rating | AC 250 V / DC 28 V, **10 A** rated, 16 A instantaneous | DS |
| Contact form | 1× normally open per channel (SPST-NO). Each HT3.96-4P terminal has 2 pins per side for current sharing — confirm with a continuity test before wiring mains | SCH/VERIFY |
| Coil current | ~70–90 mA per relay, about 0.3–0.36 A with all four on. Measure | EST |
| Indicators | 4 LEDs, programmable or tied to relay state | DS |
| Size / weight | 112 × 23 × 18 mm, 40 g, 2 LEGO-compatible holes | DS |
| Included | 20 cm Grove cable, 4× HT3.96-4P plug terminals | DS |

Registers (I2C 0x26):

| Reg | Bit(s) | Function |
|---|---|---|
| 0x10 | 0 | LED sync mode: 0 = manual (LEDs set independently), 1 = auto (LED follows relay) |
| 0x11 | 7..4 | LEDs, probably the same order as the relays (bit 4 = LED 1; not needed in sync mode) (1 = on) |
| 0x11 | 3..0 | RELAY4..RELAY1 (**bit 0 = relay 1, bit 3 = relay 4**, confirmed on the hardware; 1 = on) |

Safety: mains wiring stays physically separated from the low-voltage wiring. Fuse every mains load.

### 4.3 M5Stack 1-to-3 Grove HUB (U006)

- Passive: four HY2.0-4P ports wired in parallel (1 in, 3 out). No isolation, no address translation.
- 32 × 24 × 12 mm, 17 g. Includes one Grove cable.
- Every device on it shares one I2C bus, so their addresses must all be different.

### 4.4 Adafruit PCA9548 8-channel STEMMA QT mux (5626)

Note: this is the **8-channel PCA9548**, not the 4-channel PCA9546 (that one is Adafruit 5664).

| Parameter | Value | Source |
|---|---|---|
| Chip | NXP PCA9548A (TCA9548A compatible, same libraries) | DS |
| Supply V+ | 3–5 V | DS |
| I2C address | **0x70** default; 0x70–0x77 via solder jumpers A0–A2 on the back | DS/SCH |
| Upstream connectors | **1 STEMMA QT** plus a 0.1" header (VIN, GND, SCL, SDA, RST). Header needs soldering | SCH |
| Downstream | 8 STEMMA QT ports (ch 0–7), each a separate I2C segment | DS |
| On-board regulator | AP2112K-3.3 (500 mA) fed from V+ | SCH |
| **Vlogic switch** | Selects `VCCIO` = V+ or the 3.3 V regulator. `VCCIO` powers the PCA9548 **and** the V+ pin of all 8 downstream ports | SCH |
| Upstream pull-ups | BSS138 level shifter. **10 kΩ to V+ on the host side**, 10 kΩ to VCCIO on the chip side | SCH |
| Downstream pull-ups | **None on the board**. Each segment relies on its device's pull-ups | SCH |
| Reset | RST pulled up 10 kΩ, active low. At power-up all channels are off | SCH/DS |
| Size | 40.6 × 20.2 × 4.8 mm | MOU |

Use: write one byte to 0x70. Bit *n* = 1 connects channel *n*; 0x00 disconnects all. Several channels can be on at once, but only if their devices don't share an address.

> ⚠ **Design-critical:** with V+ taken from a Grove port (5 V), the host-side SDA/SCL are pulled up to **5 V**,
> which then reaches the ESP32-S3. Feed this board's V+ from **3.3 V**. See §6.

### 4.5 Adafruit SHT41 breakout (5776) — ×4

Board (SCH):

| Parameter | Value |
|---|---|
| VIN | 3–5 V → AP2112K-3.3 regulator → SHT41. `3V` output pin can supply up to 100 mA |
| I2C | BSS138 level shifter. **10 kΩ to VIN on the connector side**, 10 kΩ to 3.3 V on the sensor side |
| Connectors | 2 STEMMA QT (pass-through for daisy-chaining; V+ passed straight through) plus a 0.1" header (VIN, 3V, GND, SCL, SDA). Header needs soldering |
| Address | **0x44, fixed**. Two SHT41s can never share one bus segment |
| Size | 25.5 × 17.6 × 4.8 mm |

Sensor (Sensirion SHT41, DS):

| Parameter | Value |
|---|---|
| Accuracy | ±0.2 °C typ, ±1.8 %RH typ |
| Range | −40 … 125 °C, 0 … 100 %RH |
| Sensor supply | 1.08–3.6 V (handled by the board regulator) |
| I2C | Up to 1 MHz. **Use 100 kHz here** because of the cable lengths |
| Measure commands | 0xFD high precision (≤ 8.3 ms), 0xF6 medium, 0xE0 low |
| Other commands | 0x94 soft reset, 0x89 serial number |
| Heater commands | 0x39 / 0x32 = 200 mW for 1 s / 0.1 s; 0x2F / 0x24 = 110 mW; 0x1E / 0x15 = 20 mW. Max ~10 % duty. Useful to dry the sensor after condensation |
| Reply format | 6 bytes: T_msb, T_lsb, CRC, RH_msb, RH_lsb, CRC (CRC-8, poly 0x31, init 0xFF) |
| Conversion | T [°C] = −45 + 175 · S_T / 65535; RH [%] = −6 + 125 · S_RH / 65535, clamped to 0–100 |

### 4.6 Adafruit Grove → STEMMA QT cable (4528)

- HY2.0-4P (Grove) female ↔ JST SH 1.0 mm 4-pin female, 100 mm. Straight-through by position (GND, V+, SDA, SCL).
- **Grove V+ (5 V on the AtomS3) passes straight onto the STEMMA QT red wire.** This is the wire to reroute to 3.3 V (§6).

### 4.7 SparkFun Qwiic cable, flexible 500 mm (PRT-17257) — ×5

Family drawing ACCA-1571 (PengLian for SparkFun):

| Parameter | Value |
|---|---|
| Connectors | JST SH 1.0 mm, SHR-04V-S housing, SSH-003T-P0.2-H crimp terminals, straight-through pin 1→1 |
| Wire | UL1571 **28 AWG** (7/0.127 mm tinned copper, ≈ 0.08 mm²), PVC, Ø 0.9 ± 0.15 mm |
| Colours | Black = GND, Red = 3.3 V / V+, Blue = SDA, Yellow = SCL |
| Electrical | Contact resistance ≤ 1 Ω; insulation ≥ 5 MΩ; tested at DC 300 V |
| This order | 500 mm "flexible" variant (malleable insulation). The drawing covers the 100/200 mm versions, so treat its electrical data as typical |

Planned use: 3 cables for SHT41 #1–#3 (one each from the mux), and 2 joined through the Qwiic Adapter for the far SHT41 #4 (1 m total).
28 AWG is **below the WAGO 221 minimum (0.14 mm²)**. If one is ever cut, fold the stripped end back to double it before clamping.

### 4.8 SparkFun Qwiic Adapter (DEV-14495)

- Passive: 2 Qwiic connectors on the same bus, plus 4 plated holes (GND, 3.3 V, SDA, SCL).
- **No pull-up resistors** on the board.
- Used as a cable-to-cable joiner (no soldering). The plated holes are only needed for adding pull-ups (that would mean soldering).

### 4.9 M5Stack Unit GPS SMA (U190)

| Parameter | Value | Source |
|---|---|---|
| GNSS chip | **AT6668** per Mouser description; one Mouser blurb says ATGM336H | MOU/VERIFY |
| Constellations | GPS, QZSS, BDS (BD2/BD3), Galileo, GLONASS; 50 channels | DS |
| Interface | Grove HY2.0-4P **PORT.C (UART)**: Black GND, Red 5V, Yellow UART_RX, White UART_TX (labels are from the host's side) | DS/VERIFY |
| UART | **115200 bps 8N1**, NMEA 0183 v4.1, up to 10 Hz | DS |
| Supply / current | 5 V. Standby 31.6 mA, operating **40.9 mA** | DS/MOU |
| Performance | Cold start 23 s, hot start 1 s. Sensitivity −162 dBm tracking, −160 dBm acquisition, −148 dBm cold start. < 1.5 m CEP50 | DS |
| Antenna | Active external SMA, 1 m lead, 1555–1580 MHz, ~30 dB gain | DS |
| Size / weight | 71.4 × 24 × 8 mm, 11.2 g | MOU |
| PPS output | Not documented | VERIFY |

- Needs **one UART RX pin** for the NMEA stream (plus TX only if you want to configure the module).
- Confirm the UART level is 3.3 V before connecting it to the ESP32.
- The antenna must see the sky. Plan a cable route out of the box.

### 4.10 DFRobot A02YYUW waterproof ultrasonic sensor (SEN0311)

| Parameter | Value | Source |
|---|---|---|
| Range | **3–450 cm** (flat target); blind zone 3 cm | DS |
| Beam | ~60° | DS |
| Response | ~100 ms | DS |
| Supply | 3.3–5 V. Average ≤ 8 mA, standby ≤ 5 mA | DS/MOU |
| Ingress / temp | IP67 probe; −15 … 60 °C | DS/MOU |
| Wires | VCC, GND, **TX** (UART out), **RX** (selects processed vs real-time output, not a data input) | DS |
| UART | **9600 bps**, 8N1, TTL | DS |
| Frame | 0xFF, Data_H, Data_L, SUM. Distance [mm] = Data_H·256 + Data_L. SUM = (0xFF + Data_H + Data_L) & 0xFF | DS (sister SKU)/VERIFY |
| Size / weight | 63.6 × 29.6 × 12.5 mm, ~62 g | MOU |

- **Power it from 3.3 V** so its TX high level can't exceed what the ESP32 tolerates. If it's run at 5 V, check the TX level first.
- Needs **one UART RX pin** on the ESP32. Its RX wire can be tied to a fixed level, so it needs no GPIO.

### 4.11 DFRobot Gravity analog AC current sensor (SEN0211)

| Parameter | Value | Source |
|---|---|---|
| Probe | Open (split-core) clamp, **0–20 A AC**, output 0–1 V AC, 3.5 mm jack | DS |
| Probe accuracy | ±1 %, non-linearity ≤ ±0.2 %; 50 Hz – 1 kHz | DS |
| Signal board | Gravity 3-pin analog: signal, VCC, GND | DS |
| Board supply | 3.3–5.5 V | DS/MOU |
| Analog output | **0.2–2.8 V DC** | DS |
| Board temp | −25 … 70 °C | MOU |

- Clamp around **one conductor** (live *or* neutral), never the whole mains cable.
- Needs **one ADC1 pin**: G5, G6, G7 or G8. Power the board from 3.3 V so its output stays within the ESP32 ADC range.
- Sample over at least one mains cycle (≥ 20 ms at 50 Hz), as the DFRobot example code does.
- Use: confirm the heater or lamp actually draws current when its relay is on.

### 4.12 Adafruit premium male/male jumper wires (1956)

- 20 pieces, 75 mm, 0.1" (2.54 mm) square male pins both ends.
- These plug directly into the AtomS3-Lite's **female** header, and into the sockets of a 4-pin fan connector.

---

## 5. System-level design inputs

### 5.1 I2C address map

| Bus segment | Device | Address |
|---|---|---|
| Main bus (AtomS3 Grove G2 SDA / G1 SCL) | Unit 4Relay | 0x26 |
| Main bus | PCA9548 mux | 0x70 |
| Mux ch 0–3 | SHT41 #1–#4 (one per channel) | 0x44 each |
| Mux ch 4–7 | spare | — |

Rules: never put an SHT41 on the main bus or two on one channel. Run the bus at 100 kHz.

### 5.2 Voltage domains

| Domain | Where | Notes |
|---|---|---|
| USB 5 V (after 1 A polyfuse) | AtomS3 Grove red, header 5V, relay coils, GPS | Total limited by the **1 A PPTC** |
| 3.3 V logic | All ESP32 GPIO | **Not 5 V tolerant.** Every pull-up seen by the ESP32 must go to ≤ 3.3 V |
| 3.3 V STEMMA branch | Mux V+ / SHT41s | Must be fed from 3.3 V, not Grove 5 V (§6) |
| 12 V | Fans | Separate supply. Its GND must be common with the ESP32 GND |
| Mains | Relay contacts, AC current probe | Keep isolated and separated from everything else |

### 5.3 5 V power budget (via AtomS3 USB-C, 1 A polyfuse)

| Load | Typical | Peak | Source |
|---|---|---|---|
| AtomS3-Lite (Wi-Fi active) | ~100 mA | ~350 mA (TX bursts) | EST |
| 4Relay, 4 coils on | — | ~300–360 mA | EST |
| GPS U190 | 41 mA | 41 mA | DS |
| Ultrasonic SEN0311 | ≤ 8 mA | ≤ 8 mA | DS |
| Mux + 4× SHT41 boards | ~3 mA | ~5 mA | EST |
| AC current board | few mA | few mA | EST |
| **Total** | ~0.2 A | **~0.75 A** | |

The peak is close to the 1 A polyfuse rating. Use a solid 5 V ≥ 2 A USB-C supply, and measure the relay coil current.

### 5.4 GPIO budget (one AtomS3-Lite)

Available: G1, G2 (Grove) and G5, G6, G7, G8, G38, G39 (header) — **8 pins**.

| Function | Pins | Constraint |
|---|---|---|
| Main I2C (relay + mux) | 2 | G2 SDA, G1 SCL (Grove) |
| Fan PWM, 2 channels | 2 | Any pin |
| Fan tach, 2 channels | 2 | Optional |
| GPS UART RX | 1 | Any pin |
| Ultrasonic UART RX | 1 | Any pin |
| AC current analog | 1 | **ADC1 only: G5–G8** |
| 3.3 V supply for mux/SHT41 branch from a GPIO | 1 | Only if the 3V3 header pin can't be used (§6) |
| **Total** | **9–10** | **More than the 8 available** |

Decide: drop fan tach, or split functions across a second AtomS3-Lite (3 were bought), or add an I2C GPIO expander.

### 5.5 Connector and colour conventions

| System | Pin order | Colours |
|---|---|---|
| M5 Grove HY2.0-4P | 1 = SCL/G1, 2 = SDA/G2, 3 = 5V, 4 = GND | M5: White, Yellow, Red, Black |
| STEMMA QT / Qwiic (JST SH 1.0 mm) | GND, V+, SDA, SCL | Black, Red, Blue, Yellow |
| PC fan 4-pin | 1 = GND, 2 = +12 V, 3 = Tach, 4 = PWM (next to the key) | Colours vary by brand. Go by position |

### 5.6 Environmental limits

| Part | Operating range |
|---|---|
| AtomS3-Lite | **0 … 40 °C** (most restrictive: mount outside the drying chamber) |
| SHT41 | −40 … 125 °C |
| SEN0311 | −15 … 60 °C |
| SEN0211 board | −25 … 70 °C |

---

## 6. Open design issues

1. **5 V on the I2C pull-ups.** The mux's and SHT41's host-side pull-ups go to whatever feeds V+. On Grove that is 5 V, which is above the ESP32-S3 limit. Fix: feed the STEMMA branch from 3.3 V, using either:
   - the AtomS3 **3V3 header pin** — cut the red wire of cable 4528 and join it to a male jumper (1956) plugged into J3 pin 1; or
   - a GPIO driven high (needed if the A130 base covers the header).

   Set the mux **Vlogic switch to 3V**.
2. **GPIO budget** exceeds 8 pins (§5.4). Decide what moves to a second AtomS3-Lite or gets dropped.
3. **Fan PWM drive.** The fans pull their PWM input up internally, possibly to 5 V. Drive through a Schottky diode (cathode toward the ESP32) or measure the pull-up voltage first.
4. **Fans:** Corsair RS120, 0.4 A each → 12 V supply ≥ 3 A. PWM pull-up voltage and tach type still to measure.
5. **Relay coil current** is estimated, not measured. Affects the 5 V budget (§5.3).
6. **Far SHT41 (1 m Qwiic run).** It has only the SHT41 board's 10 kΩ pull-ups. Keep it at 100 kHz, or lower if reads fail.
7. **GPS and ultrasonic UART levels and pin labels** need confirming on the bench before connecting to the ESP32.
8. **Items still to buy** (§3).

## 7. References

- M5Stack AtomS3-Lite datasheet and schematic (C124), docs.m5stack.com
- M5Stack Unit 4Relay datasheet and schematic (U097), docs.m5stack.com
- M5Stack Unit GPS SMA (U190): https://docs.m5stack.com/en/unit/Unit_GPS_SMA
- M5Stack Atomic Port ABC Base (A130), pin map for AtomS3: https://docs.m5stack.com/en/atom/AtomPortABC
- Adafruit PCA9548 guide: https://learn.adafruit.com/adafruit-pca9548-8-channel-stemma-qt-qwiic-i2c-multiplexer
- Adafruit PCA9548 schematic: https://github.com/adafruit/Adafruit-PCA9548-PCB
- Adafruit SHT4x guide: https://learn.adafruit.com/adafruit-sht40-temperature-humidity-sensor
- Adafruit SHT4x schematic: https://github.com/adafruit/Adafruit-SHT40-PCB
- SparkFun Qwiic Adapter: https://www.sparkfun.com/sparkfun-qwiic-adapter.html
- SparkFun / PengLian cable drawing ACCA-1571 (SHR-04 to SHR-04, 28 AWG)
- DFRobot A02YYUW (SEN0311): https://wiki.dfrobot.com/_A02YYUW_Waterproof_Ultrasonic_Sensor_SKU_SEN0311
- DFRobot Gravity AC current sensor (SEN0211): https://wiki.dfrobot.com/sen0211/
- Sensirion SHT4x datasheet (sensirion.com)

## 7. Planned upgrade (Dec 2026): more sensors, door switch, LEDs, MOSFET heater

Everything plugs into the free mux ports 4–7; nothing new is wired into the control box. **No soldering**: STEMMA QT/Qwiic plugs, push-in latch terminals, screw terminals, crimped spade connectors. Mouser numbers marked ✓ were
seen on Mouser; the others follow Mouser's pattern and must be checked when ordering.

| Qty | Mouser No | Part | Use |
|---|---|---|---|
| 3 | 485-5665 (check) | Adafruit SHT45 STEMMA QT | Top-front by the glass (mux 4), bottom-back (mux 5), exhaust in the top fan box (mux 6) |
| 3 | 485-5385 ✓ (bought before) | STEMMA QT cable 400 mm | Mux → new sensors (join with 474-DEV-14495 + 474-PRT-17257 500 mm if longer) |
| 1 | 485-4401 ✓ | STEMMA QT cable 200 mm | Mux 7 → GPIO board |
| 1 | 474-DEV-17047 (check) | SparkFun Qwiic GPIO (TCA9534, 8 I/O on push-in latch terminals, address 0x27) | Door input + heater and LED outputs, **no soldering**. Push-pull outputs drive 3.3 V high, which the MOSFET modules need (the PCF8574 can't; the Adafruit MCP23017 would need soldered headers) |
| 1 | 426-FIT0896 (check) | DFRobot Gravity PH2.0 3-pin → DuPont cable pack (digital, 30 cm) | MOSFET module control input → GPIO latch terminals (cut off the DuPont end and strip if it doesn't hold) |
| 1 | 485-375 ✓ | Adafruit magnetic door contact (reed, NO) | Door → MCP23017 input (internal pull-up) |
| 2 | 426-DFR0457 (check) | DFRobot Gravity MOSFET power controller (5–36 V, up to 20 A, control 3.3–10 V, PWM ≤ 1 kHz) | Heater pads (≈10 A at 12 V, heat sink advised above 10 A) and the LED strip |
| 1 | search "2455RP" | Honeywell 2455RP bimetal thermostat, NC, opens 50 °C, 10 A (or similar) | Hardware over-temperature cut-out on the trays, in series with the heater (6.3 mm tabs: insulated crimp spade connectors) |
| – | local | 12 V LED strip | Lights when the door opens |

Heater on the 12 V side: the PSU stays on, the MOSFET switches the pads. The firmware pulses it about once a second,
so the trays get steady proportional heat (the most even state seen in run 1). GPIO board address 0x27 (the relay unit is 0x26, the mux 0x70: no clash). Avoid PCA9685 boards:
their all-call address is 0x70, the mux's.
