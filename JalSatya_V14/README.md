# JalSatya V14 — Full UI Redesign

V14 is a full interface redesign of the JalSatya water-network analytics platform. The visual direction takes cues from the supplied GDG on Campus CIT website: bold typography, expressive colour, rich dark surfaces, light editorial workspace panels, and confident pink / red / purple accents. It does not copy unrelated GDG site content or decorative objects.

## Run on Windows

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python server.py --simulate
```

Open `http://localhost:8000`.

## Run the smoke test

```powershell
python self_test.py
```

## What changed in V14

- Sign-in page rebuilt as a dark editorial split-screen with a vivid hydraulic network illustration.
- Workspace navigation moved out of the left sidebar into a horizontal top navigation bar.
- Dashboard cards use distinct visual treatments and a more varied layout rather than four repeated tiles.
- Flow history is drawn as pulse bars, cumulative volume as a smoothed area curve, and Matrix Profile as anomaly-distance spikes.
- Map, meter inspector, intelligence, security, billing, and system panels have new layouts, surfaces, typography, and colours.
- Responsive mobile layout, reduced-motion handling, subtle transitions, and restrained parallax/pointer effects.

See `V14_CHANGES.md` for the complete release notes.

## Backend, dataset, and model files

The Python FastAPI backend, existing API routes, authentication, meter gateway, HMAC signature checks, anti-replay validation, ESP32 firmware, LeakDB CSV, five saved LeakDB models, benchmark reports, CUSUM/EWMA live monitor, Matrix Profile implementation, billing logic, and simulation are retained.

The interface redesign changes presentation and chart rendering; it does not claim improved model accuracy or new hydraulic capabilities. The LeakDB benchmark remains separate from live ESP32 flow-only anomaly monitoring.

## Prototype boundary

JalSatya is a demo / research prototype. Synthetic telemetry, illustrative map geometry, tariff calculations, and benchmark scores are not official utility data or field-validated performance claims. A statistical anomaly is not a confirmed pipe leak or a pipe-location estimate.
