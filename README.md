# JalSatya V18 — Karnataka Water Intelligence

V18 adds server-enforced customer meter isolation, a moving synthetic 50-meter network simulator, a terminal attack lab, and an expanded LeakDB / statistical detection engine. The V17 minimal GDG-inspired case opening and unified login/dashboard theme are retained.

## Run on Windows

Open PowerShell in the folder containing `server.py` and `requirements.txt`:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python server.py --simulate
```

Open `http://localhost:8000`.

The ZIP root contains `server.py` and `requirements.txt` directly. If you have already created `.venv`, do not recreate it each time; activate it and run the server.

## Terminal attack lab

Keep the server running in the first PowerShell window. Open a second PowerShell window in the same project folder and run:

```powershell
.\.venv\Scripts\Activate.ps1
python attack.py
```

Choose:
1. Tamper packet
2. Replay packet
3. Forge meter identity
0. Exit

You can also run a specific test directly:

```powershell
python attack.py tamper
python attack.py replay
python attack.py forge
```

The CLI authenticates as the demo admin (`9999900000`). Press Enter at the password prompt to use the local demo password `admin123`, or pass `--password` / set `JALSATYA_ADMIN_PASSWORD`. These are demo-only credentials; replace them before any deployment.

## Access roles

- **Utility admin:** `9999900000` / `admin123`; can view the complete 50-meter illustrative network, all five zones, security, intelligence and system controls.
- **Customer demo accounts:** `9000000001` through `9000000008`, all using `demo123`; each account receives only its assigned meter, its own history/graphs, its own anomaly details and its own bill.
- **Legacy live-gateway customer:** `9999911111` / `demo123`; can see only `LIVE-01`.

Customer restrictions are enforced by FastAPI endpoints, not only by hiding navigation items. A customer cannot query another meter's dashboard, history or anomaly endpoint; customer billing and CSV session export are also scoped to their account. Administrative security, system, benchmark and attack endpoints return HTTP 403 for customer tokens.

Customer identities and assigned demo meter data are illustrative. The synthetic meter network is not official BWSSB data.

## Live readings

`python server.py --simulate` runs two separate demo streams:

- **50 synthetic dashboard meters:** each meter's flow and cumulative-volume sample updates every three seconds and feeds the meter inspector and history graphs.
- **LIVE-01 signed gateway simulator:** sends demo packets through the same HMAC / device-identity / anti-replay validation path used by the ESP32 receiver.

The synthetic 50-meter feed is illustrative and is not represented as signed ESP32 telemetry. For real field telemetry, configure the ESP32 to send authenticated readings to `/reading`.

## Intelligence engine

### Supervised LeakDB classification
- Random Forest
- XGBoost
- Extra Trees
- Histogram Gradient Boosting

### Unsupervised anomaly scoring
- Isolation Forest
- Local Outlier Factor (LOF)
- One-Class SVM

The seven saved estimators are in `intelligence/models/`. They were trained on the included LeakDB CSV and are loaded for inference; normal application startup does not retrain them. To retrain:

```powershell
python -m intelligence.train
```

### Streaming / time-series monitoring
- Two-sided CUSUM
- EWMA
- Page-Hinkley
- Rolling robust Z-score
- Matrix Profile (STUMPY optional; NumPy fallback included)

The live `LIVE-01` payload currently provides flow and cumulative volume only. These statistical methods flag flow-pattern anomalies, not confirmed leaks or pipe locations. Hydraulic pressure / demand features from LeakDB do not exist in the basic ESP32 flow-only payload.

## Case-study photo sources

The four opening slides use attributed article / location images, loaded from the publisher/CDN websites rather than copied into the ZIP:

- Case 1: exact article photograph of an illegal line attached to an authorised BWSSB line, The New Indian Express, 4 August 2021.
- Case 2: the 12 June 2022 New Indian Express article explicitly labels its photograph as representative.
- Case 3: the official Nandhini Deluxe RT Nagar branch exterior, published on the restaurant's website in 2025. This is location context only—not a photograph of the 2015 inspection.
- Case 4: a photograph of Royal Bliss Apartments and the exposed pipeline published by NEWSTRAIL on 14 November 2024; The New Indian Express also reported the BWSSB investigation on 14 November 2024.

Image credits and article links appear on the slides. Publisher images remain copyrighted by their respective owners; the app hotlinks them for this demo rather than redistributing image files. For a public release, obtain permission or replace with licensed / user-provided images. See `assets/cases/ATTRIBUTION.md`.

## Tests

Run:

```powershell
python self_test.py
```

The in-process smoke test checks:
- Admin visibility across all 50 meters and five zones.
- All eight customer accounts see only their assigned meter and are blocked from cross-meter APIs.
- Customer billing and session export are single-meter scoped.
- Synthetic meter volume and timestamps update on the three-second simulator.
- All seven LeakDB models are present; all four supervised inference routes load.
- CUSUM, EWMA, Page-Hinkley, Robust Z-score and Matrix Profile endpoints work.
- HMAC tamper, replay and forged-meter packets are rejected.
- Interactive `python attack.py` terminal menu opens.

## Prototype boundary

JalSatya is a demo / research prototype. Synthetic telemetry, illustrative map geometry and tariff calculations are not official utility data. LeakDB metrics are benchmark results, not field-validated performance claims. A statistical anomaly is not a confirmed pipe leak or a pipe-location estimate.
