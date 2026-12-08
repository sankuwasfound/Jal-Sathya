# JalSatya V14 — Change Log

## Full frontend redesign

- Replaced the previous blue/teal dashboard skin with a GDG-inspired colour system using vivid pink, red, purple, white, and near-black.
- Rebuilt the sign-in composition with large editorial typography, coloured hydraulic-network paths, layered radial colour fields, and a contrasting sign-in card.
- Removed the left sidebar from the workspace and moved the original navigation buttons into a horizontal top navigation rail. Existing buttons, `data-view` values, and their event handlers are retained.
- Reworked the page header, filters, spacing, surfaces, tables, forms, alerts, and responsive rules.
- Replaced the four identical-looking KPI tiles with a deliberately varied visual hierarchy: dark feature tile, soft-pink metric, vivid-red anomaly tile, and purple security tile.
- Redesigned the map/inspector split as a large dark map canvas with a lighter inspection surface.
- Replaced the repeated line-chart fallback with three different visual encodings:
  - Flow telemetry: vertical pulse bars with recent-sample highlights.
  - Cumulative volume: smoothed purple/pink area curve.
  - Matrix Profile: vertical discord-distance spikes with high-value highlights.
- Redesigned Intelligence, Security, Billing, and System views with different surface colours, panel hierarchy, accent treatments, and layouts.
- Added reduced-motion support, mobile layouts, subtle view transitions, a scroll progress rail, and restrained pointer/parallax effects.

## Preserved backend and assets

- Python FastAPI service, API endpoints, authentication, and user roles.
- ESP32 firmware, HMAC packet validation, device identity checks, and anti-replay sequencing.
- LeakDB CSV dataset and the five saved model artifacts from V13.
- LeakDB benchmark/inference modules, live CUSUM/EWMA flow monitoring, Matrix Profile implementation, billing, map data, and simulation.
- Existing element IDs and event wiring used by `portal.js`.

## Verification status

The release should be tested with `python self_test.py` and the Windows run command in `README.md` after extraction. The interface redesign changes frontend presentation and chart rendering only; it does not claim improved model accuracy or new hydraulic capabilities.
