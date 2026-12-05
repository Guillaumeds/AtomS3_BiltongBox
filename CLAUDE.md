# Notes for Claude

- Hardware and wiring: `docs/hardware-inventory.md`, `docs/wiring-guide.md` (pin map §1.8).
  Firmware setup and OTA: `docs/SETUP.md`.
- Firmware is ESPHome (`firmware/biltong-box.yaml`). It cannot be compiled from the Claude Code
  cloud sandbox; let GitHub Actions compile it (every push builds; `main` also publishes to the `gh-pages` branch, served by GitHub Pages).
- Pinned ESPHome version lives in the workflow (`ESPHOME_VERSION`).
- The device pulls OTA updates from `https://guillaumeds.github.io/AtomS3_BiltongBox/firmware/manifest.json`.
  Never commit secrets: the repo is public.
- Same pattern as the oil monitor (repo `Guillaumeds/ATOMS3_OilHeater`).
- **During drying runs Claude operates the box: follow `docs/operator.md`.**
- Cloud site `https://box.briefbudget.com`: Worker in `worker/` (D1 `biltong-box`, R2 `biltong-box-media`),
  deployed by the `cloudflare` job on `main`. Session schedule logic and physics live in `worker/src/model.js`
  (the firmware only applies the one-line plan it gets back from `/api/ingest`). Run `cd worker && npm test`.
- The 3D cabinet is procedural (`worker/public/box3d.js`), redrawn from the scans; no model files.
  Air model: `worker/public/flow.js` (potential flow + advection-diffusion on a 19 mm grid, run in
  `flow.worker.js`), calibrated to the three inside sensors. Air path: 2 Ø120 mm floor vents → chamber → 2 Ø120 mm holes
  in a board 40 mm under the cabinet top → plenum → 40 mm back fan + 3×120 mm fans in the top box.
