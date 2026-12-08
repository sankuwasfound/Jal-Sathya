# JalSatya V16 — Case-led presentation and customer demo accounts

## Opening experience
- Full-screen case-study sequence before login.
- Four Bengaluru water-network cases based on the four user-provided article screenshots: meter bypass / illegal connections (2021), city-wide unauthorised connection figures (2022), Nandini Deluxe restaurant meter-bypass investigation in RT Nagar (2015), and an illegal sewage connection to a Cauvery Stage V drinking-water pipeline in Hegde Nagar (2024).
- Final solution slide introduces JalSatya and its Monitor / Detect / Verify workflow.
- Arrow keys, Space, Back and Next controls navigate the slides.
- Article-photo slots are placeholders. Add user-supplied, appropriately credited photos as `assets/cases/case-01.jpg` through `case-04.jpg`.
- Final slide transitions through a Karnataka emblem loading screen to the existing login page.

## Demo customer accounts
- Eight fictional customer demo accounts with unique phone numbers and meter IDs.
- Login page includes quick-fill buttons.
- Shared demo password: `demo123`; admin remains `9999900000 / admin123`; OTP remains `123456`.

## Preserved
- Existing V15 login flow, FastAPI routes, telemetry dashboard, model files, LeakDB dataset, ESP32 firmware, HMAC and replay protections, billing, CUSUM/EWMA and Matrix Profile.
- No article imagery is fabricated. Article details and reported figures are transcribed from the user-provided screenshots; case 3 retains the court-proceeding caveat and case 4 is distinguished from meter theft.
