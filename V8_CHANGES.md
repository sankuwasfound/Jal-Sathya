# V8 changes

- Added a persistent English / ಕನ್ನಡ language toggle across the login and portal UI.
- Kannada mode switches speech recognition to `kn-IN` and uses Kannada speech synthesis text for the dashboard summary.
- Made meter table rendering independent from map rendering; map exceptions now activate the coordinate fallback without preventing table data from appearing.
- Removed the remote Chart.js requirement and added a native canvas line-chart renderer for the flow and cumulative-volume graphs.
- Added a visible API/data-health indicator showing the number of meter records and whether a device packet is arriving.
- Made receiver mode labels distinguish `Simulated`, `HTTP Live`, and `Test Feed` while clearly showing when the device is still waiting to send its first packet.
- Added `self_test.py` to verify the website/static assets, login, simulation heartbeat, dashboard, history, billing, CSV export, all three attack rejection reasons, forensics, and reset behavior.

## Validation run for V8

- Python compilation: passed.
- JavaScript syntax check (`node --check frontend/portal.js`): passed.
- API smoke test (`python self_test.py`): passed.
- Signed simulation: reached online state and accepted packets.
- Tamper: rejected as `bad signature`.
- Replay: rejected as `replayed sequence`.
- Forge: rejected as `unknown meter`.

The live map tiles still require internet access. If the map provider or tile network is unavailable, the coordinate fallback is shown. Synthetic meter coordinates and tariff values remain illustrative demo data.


## V9 hotfix — dashboard responsiveness

- Cache the synthetic meter coordinates so the map geometry is generated once per zone instead of repeatedly for every meter and refresh.
- Cache scenario-specific meter rows after they are built, while keeping live gateway readings fresh on each dashboard request.
- Prevent the automatic 4.5-second frontend refresh from starting a new cycle while the previous refresh is still in progress.
