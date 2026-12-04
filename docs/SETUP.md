# Firmware setup and updates

Firmware: ESPHome, `firmware/biltong-box.yaml`. GitHub Actions compiles it on every push.
Pushes to `main` also publish the install page and the firmware to GitHub Pages:
<https://guillaumeds.github.io/AtomS3_BiltongBox/>. The Atom downloads its updates from there over Wi-Fi.
No tokens or secrets are needed.

## 1. One-time GitHub settings

- Repo **Settings → General → Default branch → `main`**.
- Repo **Settings → Pages → Build and deployment → Source: Deploy from a branch → `gh-pages` / `(root)` → Save**
  (the `gh-pages` branch appears after the first build on `main`).
- Optional: **Settings → Secrets and variables → Actions → New repository secret** `AP_PASSWORD`
  = password for the fallback hotspot `Biltong-Box-Setup`. Without it the password is `biltong-setup`.
  This repository is public, so the default password is visible to anyone.

Then re-run the latest workflow on `main` (Actions → *Build & deploy* → *Run workflow*) so the page goes live.

## 2. First install (once, over USB, from any laptop whose USB isn't blocked)

Needs Chrome or Edge and a USB-C **data** cable. The fans can stay wired: with the Atom
unpowered or resetting, the fans just run at full speed.

1. Open <https://guillaumeds.github.io/AtomS3_BiltongBox/> and press *Connect & install*.
2. Pick the port (often "USB JTAG/serial debug unit"), choose *Install*, allow the erase.
3. When it finishes, choose *Connect to Wi-Fi* and enter the home Wi-Fi.
   If that isn't offered: join the hotspot `Biltong-Box-Setup` from a phone and pick the home network.
4. Unplug from the laptop and power it from the DFR0884 as normal.

If the browser can't see the board, hold the reset button ~2 s until the LED turns green, then retry.

## 3. Updates (from your own laptop, no USB)

Edit, commit, push to `main`. About 3–5 minutes later the build is published; the Atom checks
every 5 minutes, at boot and when you press its front button (or *Check for firmware update now*
on its page), then installs and restarts by itself. GitHub Pages may cache the manifest for up to 10 minutes.

## 4. Control page

On the home Wi-Fi: <http://biltong-box.local/> (or the Atom's IP address, shown on the same page and
in your router). It has a speed slider for each fan channel, the measured RPM, and the firmware version.

Status LED: blue fast blink = joining Wi-Fi; purple slow blink = hotspot on; a short blink every
5 s = connected (green good, yellow OK, orange weak, red very weak signal).

## 5. Fan test (wiring guide §1.7 step 6)

1. Turn on each channel at 30 %, 60 %, 100 %: the speed should change, and the RPM should be
   sensible (RS120 tops out near 2100 rpm).
2. At very low speed or *off*, the RS120 Zero RPM mode stops the fans; RPM reads 0.
3. RPM erratic or about double: both daisy-chained tachs are joined; ignore the tach on that channel.

## 6. Drying control (control page, top)

| Setting | Effect | Default |
|---|---|---|
| **Drying** | Master switch. Off: heater off, fans on their not-humid settings. Remembered through a power cut | off |
| Temperature min / max | Heater (relay 1) ON when the box average drops below min, OFF when it rises above max | 25 / 30 °C |
| Humidity min / max | Humid mode starts when the box average rises above max, ends when it drops below min | 50 / 60 % |
| Fans when not humid | Fan 1 (RS120 #1 + #2) speed, 12–100 %; fan 2 (RS120 #3 + 40 mm) on/off and speed, 17–100 % | 40 %; fan 2 off, 30 % |
| Fans when humid | Fan 1 and fan 2 speeds; both always run | 70 % / 80 % |

- "Box temperature / humidity (average)" averages every SHT41 that reported in the last 2 minutes.
  With no valid reading at all, the heater is switched off.
- The heater can't come back on within 30 s of switching off (stops relay chatter; the PSU draws a 50-60 A pulse at each switch-on, see docs/control-plan.md).
  The Status line says when it's waiting.
- Settings are remembered through restarts and updates.
- Relays 2–4 test switches are under "Device and tests".

## 7. Control page

The Atom serves its own page at <http://biltong-box.local/> (source: `firmware/ui/index.html`,
packed into the firmware by `tools/embed_ui.py`; API in `firmware/biltong_web.h`):

- **Inside the box**: average inside temperature and humidity, each sensor drawn at its position
  (front door / middle / back), heater and fan 2 state, outside air.
- **Targets**: temperature and humidity ranges and both fan speeds; saved as you change them.
- **History**: temperature, humidity and fan charts with the target ranges and heater / fan 2 periods.
  One sample a minute, 24 h, held in the Atom's memory (cleared by a restart or update).
- **Sensors**: a sensor works on any of the 8 mux ports; set each one's position. Only inside sensors are used for control.
- **Device and tests**: firmware, Wi-Fi, update check, restart, relays 2–4 test switches.

API: `GET /api/state` (JSON), `GET /api/history` (binary, format in `biltong_web.h`),
`POST /api/set` with form fields `key` and `value`.

## 8. Troubleshooting (lessons learned)

- **Diagnostics page:** <http://biltong-box.local/basic> (or the IP address, e.g. `http://192.168.1.200/basic`):
  a drawing of the mux with what answers on each port, a full I2C scan, each sensor's last reading,
  recent warnings and errors, and manual switches.
- **Expected I2C map:** main bus `0x26` (relay unit) and `0x70` (mux); `0x44` (SHT41) on any mux port.
- **Relay unit missing but fine when plugged straight into the Atom:** the hub→relay Grove cable or
  that hub socket. Swap the cable / socket.
- **Mux and relay both missing, Atom freezes or restarts:** the bus is held low, usually by a
  wiring fault (red 3.3 V touching black in a joint, a half-seated plug). Unplug the Grove cable at
  the Atom: if the Atom then runs normally, the fault is on the bus side.
- **Main LED dark, green light on the side:** download mode (side button held ~2 s). Power-cycle.
- **Update rolled back** ("OTA rollback detected" in the log): the Atom was reset within ~1 minute of
  installing. Update again and leave it powered for 2 minutes.
- `.local` names don't always work on Windows: use the IP address.
- Address-only I2C probes can lock up the 4Relay unit's microcontroller, so the firmware never sends
  them to 0x26, and the start-up scan is off. The diagnostics scan runs in small background steps.

## Cloud site: https://box.briefbudget.com

Live 3D chamber view, telemetry, drying sessions with day/night schedules, and a diary with photos and
videos. A Cloudflare Worker (`worker/`) with a D1 database (`biltong-box`, readings and sessions) and an
R2 bucket (`biltong-box-media`, photos and videos). Same pattern as the oil monitor.

### GitHub repository secrets (Settings → Secrets and variables → Actions)

| Secret | What to put in it |
|---|---|
| `CLOUDFLARE_API_TOKEN` | A Cloudflare API token, permissions below. Without it the site isn't deployed (firmware still builds). |
| `INGEST_TOKEN` | A long random string (32+ letters and digits). Compiled into the firmware and given to the Worker. |
| `ADMIN_TOKEN` | Another long random string. Type it into the site (🔒, top right) to create sessions and write the diary. |

The oil monitor's token can be reused if it gets **R2 Storage → Edit** added. Cloudflare dashboard → My Profile →
API Tokens → Create Token → *Custom token*:

- Account → **Workers Scripts** → Edit
- Account → **D1** → Edit
- Account → **Workers R2 Storage** → Edit
- Account → **Account Settings** → Read
- Zone → **Workers Routes** → Edit — Zone Resources: *Specific zone* → `briefbudget.com`
- Zone → **DNS** → Edit — same zone (for the `box.briefbudget.com` custom domain)

The first deploy from `main` creates the D1 database and R2 bucket, runs the migrations, deploys the Worker
and attaches `box.briefbudget.com`. The R2 access keys (S3 API) are not needed.

### How sessions drive the box

Every minute the AtomS3 posts a reading to `/api/ingest`; the reply is the plan for that moment (day or night
targets of the running session). The box applies it to its Temperature min/max and Humidity min/max and turns
Drying on; when the session ends it turns Drying off and goes back to its own settings an hour later.
Manual mode on the local `/basic` page ignores the plan. Humidity target ± band becomes Humidity min/max
(humid mode: both fans faster above the max). The box can heat but not cool, so night targets below the
outside temperature are not reachable.

Note: the firmware binary is public (GitHub Pages), so the ingest token inside it can be extracted. It only
allows posting readings; the admin token never leaves the browser where you typed it.
