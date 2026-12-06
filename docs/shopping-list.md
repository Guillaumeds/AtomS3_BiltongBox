# Shopping list: box upgrade (Dec 2026), Mouser Ireland

Basket as built on the phone, 6 Dec 2026 (prices ex VAT, from the basket). Free shipping from €80.
Use the links on the laptop to rebuild it.

| # | Qty | Mouser No | Part | Unit € | Link |
|---|---|---|---|---|---|
| 1 | 1 | 485-5665 | Adafruit SHT45 sensor, STEMMA QT (glass spot + calibration reference) | 11.10 | https://www.mouser.ie/ProductDetail/485-5665 |
| 2 | 2 | 485-5776 | Adafruit SHT41 sensor, STEMMA QT (bottom-back, exhaust) | 5.28 | https://www.mouser.ie/ProductDetail/485-5776 |
| 3 | 5 | 485-5385 | Adafruit STEMMA QT cable 400 mm | 1.33 | https://www.mouser.ie/ProductDetail/485-5385 |
| 4 | 1 | 474-DEV-17047 | SparkFun Qwiic GPIO (push-in terminals, no soldering) | 5.99 | https://www.mouser.ie/ProductDetail/474-DEV-17047 |
| 5 | **2** | 485-375 | Adafruit magnetic door contact (one per door; basket had 1) | 3.51 | https://www.mouser.ie/ProductDetail/485-375 |
| 6 | 2 | 426-DFR0457 | DFRobot Gravity MOSFET power controller (heater, LEDs) | 3.46 | https://www.mouser.ie/ProductDetail/426-DFR0457 |
| 7 | 1 | 426-FIT0896 | DFRobot Gravity 3-pin PH2.0 → DuPont cable pack, 30 cm | 5.33 | https://www.mouser.ie/ProductDetail/426-FIT0896 |
| 8 | 1 | 474-DEV-14495 | SparkFun Qwiic Adapter (cable joiner, glass-sensor extension) | 1.42 | https://www.mouser.ie/ProductDetail/474-DEV-14495 |
| 9 | 2 | 474-PRT-17257 | SparkFun Qwiic cable 500 mm, flexible | 2.44 | https://www.mouser.ie/ProductDetail/474-PRT-17257 |

Total with 2 door contacts: about **€59.87**.

### Rod weighing: 3 rods, 2 scales per rod (design: docs/rod-scales.md)

| # | Qty | Mouser No | Part | Unit € | Link |
|---|---|---|---|---|---|
| 10 | 6 | 170-U177 | M5Stack Mini Scales Unit (5 kg load cell + HX711 + I2C, 20 cm Grove cable incl.) | 5.98 | https://www.mouser.ie/ProductDetail/170-U177 |
| 11 | 2 | 170-U006 | M5Stack 1-to-3 Grove hub (one per side wall) | ~3.20 | https://www.mouser.ie/ProductDetail/170-U006 |
| 12 | 2 | 485-4528 | Adafruit Grove → STEMMA QT cable 100 mm | 1.68 | https://www.mouser.ie/ProductDetail/485-4528 |
| 13 | 2 | 474-DEV-14495 | SparkFun Qwiic Adapter (joiner) | 1.42 | https://www.mouser.ie/ProductDetail/474-DEV-14495 |
| 14 | 2 | 474-PRT-17257 | SparkFun Qwiic cable 500 mm | 2.44 | https://www.mouser.ie/ProductDetail/474-PRT-17257 |

About **€53.40**; whole basket about **€113** (free shipping). Local: M3 screws, 6 small aluminium angles or hardwood
blocks, and a 1 kg reference weight (a 1 kg bag of sugar or flour works).

## Still to choose

- **Over-temperature cut-out for the heater (safety, recommended).** Honeywell 2455RP-91000433 (normally closed,
  opens at 50 °C, closes at 35 °C, 6.3 mm tabs) is sold by RS (stock no. 229-5907) and DigiKey, not seen on Mouser.
  Mouser stocks other 2455RP parts (about €25), e.g. 2455RP-91000430/-436/-440: on the laptop open
  https://www.mouser.ie/c/sensors/temperature-sensors/thermostats/?m=Honeywell&series=2455R and pick one that
  **opens on rise at about 45–50 °C**. Adding it takes the basket past €80 (free shipping).
- **LED strip, ~5 m, 12 V, few LEDs per metre.** Mouser has no 5 m low-density 12 V white strip: Inspired LED sells
  12 m reels only (12V-NB-PW-12M, 30 LEDs/m, neutral white 4200 K, about €95:
  https://www.mouser.ie/c/?q=12V-NB-PW-12M), and the JKL 5 m strip (ZFS-85000HD-WW) is 120 LEDs/m warm white.
  Cheaper: a local 5 m 12 V neutral-white (4000 K) strip at 30–60 LEDs/m, €10–20.
- **Crimp spade connectors 6.3 mm, insulated** for the thermal switch (local hardware shop).
