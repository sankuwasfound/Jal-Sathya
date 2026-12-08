# V9 dashboard responsiveness hotfix

This release addresses slow or timing-out dashboard requests observed during the local demo.

- Cache the synthetic meter coordinates, generating each zone layout once instead of repeatedly recalculating it for every meter and every dashboard refresh.
- Cache scenario-specific synthetic meter rows while keeping live gateway state fresh on each request.
- Prevent automatic frontend polling cycles from overlapping when a previous refresh is still in progress.
- Include `httpx` in requirements so the included FastAPI smoke test can run after the normal dependency install.

Verified in this build:

- `python -m compileall -q .`
- `node --check frontend/portal.js`
- `python self_test.py` — PASS for website/static assets, simulator heartbeat, dashboard, history, billing, CSV export, tamper/replay/forge rejection, forensics and reset.
- Dashboard build timing in the build environment: approximately 0.30 seconds on the first build and 0.002 seconds on a cached build. Timing varies by machine.
