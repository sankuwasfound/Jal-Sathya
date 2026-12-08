# JalSatya V18 changes

## Backend and access control
- Added server-side customer meter isolation in the dashboard response: `meters`, `all_meters`, map markers, alerts, filters and aggregate metrics are reduced to the account's assigned meter.
- Enforced meter ownership on dashboard filters, history and anomaly endpoints.
- Customer billing returns one assigned-meter row and hides network-wide NRW / hold counts in the frontend.
- Customer session CSV export contains only the customer's own synthetic demo samples or authenticated `LIVE-01` records.
- Administrative security, system, calibration, attack and LeakDB benchmark/inference/live intelligence routes require an admin token.

## Live demo data
- Added a deterministic 50-meter synthetic network simulator, updating flow, cumulative volume, sequence and timestamp every three seconds.
- Meter inspector and history graphs now receive the changing readings through `/api/dashboard` and `/api/history`.
- Kept the signed `LIVE-01` simulator independent and routed through the real HMAC / identity / anti-replay gateway path.
- Documentation explicitly distinguishes the synthetic dashboard meters from signed gateway packets.

## Leak / anomaly algorithms
- Added trained Extra Trees and Histogram Gradient Boosting LeakDB classifiers.
- Preserved Random Forest, XGBoost, Isolation Forest, LOF and One-Class SVM.
- Added Page-Hinkley and rolling robust Z-score to the CUSUM / EWMA streaming detector.
- Preserved Matrix Profile time-series analysis.
- The inference catalogue now lists seven trained estimators. Model training is not repeated at startup.

## Terminal attack lab
- `python attack.py` launches an interactive terminal menu for tamper, replay and forged-meter tests.
- Direct CLI forms remain available: `python attack.py tamper`, `python attack.py replay`, `python attack.py forge`.
- The CLI authenticates to the running JalSatya API as the demo admin and shows the gateway's rejection reason.

## Case-study imagery
- Retained the exact image accompanying the 4 August 2021 TNIE meter-bypass article.
- Retained the 2022 TNIE article image, clearly labelled as representative because the article itself does so.
- Replaced the generic case-3 meter photo with the current official RT Nagar branch exterior. The slide labels it as location context, not a 2015 inspection photograph.
- Replaced the generic case-4 pipeline photo with a NEWSTRAIL photograph published with its report about the Royal Bliss / Hegde Nagar incident.
- Captions link to the image source / article. Images are hotlinked, not redistributed in the ZIP.

## Verification
- Python syntax compilation: passed.
- In-process FastAPI smoke test: passed.
- All eight customer meter-scope tests: passed.
- Live volume / timestamp update test: passed.
- Seven model files / four supervised inference paths: passed.
- HMAC tamper / replay / forged-meter tests: passed.
- Interactive terminal CLI menu: passed.
