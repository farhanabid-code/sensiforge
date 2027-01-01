# SensiForge — PUBG Mobile Sensitivity Lab

Unofficial fan-made tuning tool. Not affiliated with PUBG Mobile, Krafton or Tencent.
It does not provide official settings or codes; it generates smart starting-point
sensitivities that each player should fine-tune in the training ground.

## How it works (v2.2 guided wizard)

The interface opens directly on the guided wizard — the first page asks
**"What is your device?"** **No sensitivity values are shown until every
input is given and you press Generate.**

1. **Device** — "What is your device?" with autocomplete, popular-device chips and
   a custom device builder. Continue stays disabled until a device is chosen or entered.
2. **Research** — the app analyses the device: PUBG Mobile FPS, refresh rate, screen,
   gyroscope, confidence and evidence sources, with manual FPS correction.
3. **Player** — play style (Rusher, Balanced, Sniper, IGL, or **Camper** —
   "bushes are your home, patience is your weapon", with calmer camera, stable
   ADS and stronger ADS Gyro for holding angles), finger claw, gyroscope mode,
   experience, recoil and scope preference, feel slider, optional one-tap
   presets (including **Bush Camper**).
4. **Generate** — short analysing sequence.
5. **Sensitivity** — a result screen modelled on the PUBG Mobile in-game settings
   view (original recreation, no copied assets): category tabs for
   **Camera Sensitivity / ADS Sensitivity / Gyroscope / ADS Gyroscope**, scope rows
   (TPP, FPP, Red Dot/Holographic, 2x–8x, Vehicle, Free Look) with draggable
   sliders, +/- steppers and numeric value boxes. Copy, export TXT/JSON, save
   profile, reset to generated, or edit inputs. A **Build Another Device
   Sensi** button sits near the result header and again as a prominent panel
   at the very end of the screen (after the review); it resets cleanly back
   to the step 1 device-entry page with no sensitivity values shown.
6. **Review** — at the end of the result screen, rate the sensitivity with
   stars, quick-feedback chips (recoil, aim speed, gyro comfort, scope
   tracking) and an optional comment. Reviews save locally and post to
   `/api/feedback` when the backend is running. SensiForge then suggests a
   smart adjustment (for example Camera/ADS −5% if aim is too fast, ADS
   Gyroscope +8% if recoil is too high) that can be applied to the sliders
   with one tap. Reviews can be edited and re-submitted.

Secondary tools — device database browser, device comparison, flick calibration,
training-ground routine and saved profiles — sit in the top navigation next to
the Sensitivity Lab.
Comparison and saved profiles unlock after your first generation so the wizard
stays the main flow.

Design: matte charcoal panels, off-white text, a single PUBG-style amber accent,
angular clipped corners and clean sans typography. No neon gradients or glass effects.

## Run with backend (Windows)

```powershell
py -m venv .venv
.venv\Scripts\activate
py -m pip install -r requirements.txt
py -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Open http://127.0.0.1:8000 — API docs at http://127.0.0.1:8000/docs

## Offline preview

Open `sensiforge-preview.html` (built by `python3 build-preview.py`). It runs the
same sensitivity engine in the browser with no server or internet needed. Device
research in the preview uses the local database or a clearly-labelled offline
estimate; live web research requires the backend.

## Device research

The backend checks the local device database (64 devices, including Tecno
Camon 18P) first; for unknown devices `POST /api/devices/research` searches the web
(Brave/DuckDuckGo/Bing HTML, no API key), extracts PUBG FPS / refresh-rate /
screen / gyro evidence with source links, caches results in SQLite, and feeds the
researched FPS into the sensitivity engine. Manual FPS override
(20/30/40/60/90/120) is always available in step 2.

## Architecture

- `core.js` — device database + sensitivity engine (UMD, tested)
- `app.js` / `index.html` / `styles.css` — v2.2 wizard frontend, delegated
  `data-action` clicks, safe storage fallback, robust preview-panel init
- `backend/` — Python FastAPI + Pydantic + SQLite, service layer, mirrored engine,
  live device-research service
- `tests/` — Node core tests, jsdom DOM click tests (device-entry first page,
  wizard gating, PUBG-style result panel, slider adjustment, review
  submit/adjustment, build-another-device reset, camper style), backend pytest

## Tests

```bash
node --test tests/core.test.js tests/dom.test.js
.venv/bin/python -m pytest tests/test_backend.py -q
```
