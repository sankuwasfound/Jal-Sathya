# JalSatya Intelligence Engine — V10 to V13

## V10: LeakDB hydraulic benchmark

Supervised: Random Forest and XGBoost. Unsupervised: Isolation Forest, Local Outlier Factor and One-Class SVM. The benchmark reports precision, recall, F1, PR-AUC, ROC-AUC, specificity, false-positive rate, confusion counts, fit time and evaluation time. Exact duplicate feature rows are removed before training.

Train with `python -m intelligence.train`. The stratified metrics and block-order stress diagnostic are stored under `results/`.

## V11: live flow monitor

`streaming.py` applies two-sided CUSUM and EWMA to accepted LIVE-01 flow samples. A robust baseline is learned from early active-flow readings; zero-flow idle intervals are not automatically treated as leaks. API: `GET /api/intelligence/live-flow`.

## V12: Matrix Profile

`matrix_profile.py` searches chronological flow readings for unusual subsequences. It uses STUMPY if available; otherwise it uses an exact bounded NumPy implementation. Optional STUMPY acceleration:

```powershell
python -m pip install -r requirements-timeseries.txt
```

API: `GET /api/intelligence/matrix-profile?window=12`. The monitor requires at least `2 * window + 1` accepted readings before calculation.

## API overview

All endpoints require the existing bearer-token login.

- `GET /api/intelligence/benchmark` — LeakDB data profile and model metrics.
- `POST /api/intelligence/predict` — one six-feature LeakDB inference.
- `GET /api/intelligence/live-flow` — CUSUM/EWMA flow deviation monitor.
- `GET /api/intelligence/matrix-profile` — time-series discord profile.

Supervised probability scores, unsupervised anomaly scores, CUSUM/EWMA shifts and Matrix Profile discord scores are different quantities. Do not compare them as though they were common leak probabilities.

## Security separation and research limitations

HMAC signature, device identity and replay protection remain in `device_gateway.py` and run before a device packet is stored. ML and time-series scores never override packet rejection.

The current ESP32 message contains only flow rate and total volume, not LeakDB's six hydraulic features, pressure, average demand or pipe topology. Thus LeakDB is a separate offline benchmark; live CUSUM/EWMA and Matrix Profile outputs are flow-anomaly signals, not a leak diagnosis or pipe-location result.

The supplied dataset has no timestamp, network ID or scenario ID. Stratified scores may overestimate cross-network generalisation; the block-order stress test demonstrates distribution shift. Confirm suspected events with pressure, demand, topology, sensor-health checks and field inspection.


## V13: interface release

V13 is a visual-only frontend redesign. The LeakDB model artefacts, benchmark process, live flow monitor and Matrix Profile implementation are unchanged.
