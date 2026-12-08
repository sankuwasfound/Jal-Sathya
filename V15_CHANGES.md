# V15 Changes — GDG CIT-inspired redesign

## Direction

The user supplied a screenshot from the GDG on Campus CIT website and called out its coral-red section, off-white section, centred content, large editorial typography and compact horizontal cards. V15 uses those elements as references but applies them to a water-operations product rather than copying unrelated GDG content.

## Visual changes

- Coral-red (#E94B43) full-width page heading section
- Navy ink, warm white background, pale pink surfaces and restrained purple/blue accents
- DM Sans body text and Space Grotesk display typography
- White top bar and horizontal text navigation with a simple active underline
- No left sidebar
- Four headline metrics shown as a shared row with dividers rather than independent floating tiles
- Interactive map on a white panel with a separate pale-pink meter inspector
- Different chart marks for flow bars, cumulative volume area/line and Matrix Profile anomaly spikes
- Intelligence benchmark shown as a readable table with separate live-flow monitor
- Flat coral security summary and plain forensic records
- Mobile layout retained with responsive content widths

## Removed visual patterns

- Neon or multi-stop gradients
- Radial glow and blurred background decoration
- Orbit rings and artificial network hero art
- Grain overlay and scroll-progress glow rail
- Pointer-reactive card effects and hover lift/rotation
- Pill-shaped navigation and excessive tiny uppercase labels

## Functional preservation

No backend API contract was changed. Existing element IDs consumed by `portal.js` remain in place. The new `ui-v15.js` only relocates navigation controls and adds editorial section headings; it does not replace data-loading logic.

The chart renderer was simplified to solid shapes. It reads the same history and Matrix Profile payloads as before.
