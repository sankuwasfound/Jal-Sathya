(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const state = {
    token: localStorage.getItem('jalsatya_token') || '', user: null,
    dashboard: null, selectedMeter: null, currentView: 'telemetry',
    map: null, mapLayer: null, googleMap: null, googleOverlays: [], mapMode: null,
    flowChart: null, volumeChart: null, refreshTimer: null, mapErrorCount: 0,
    language: localStorage.getItem('jalsatya_language') || 'en', chartCache: {}, refreshInFlight: false,
  };

  // English ↔ Kannada UI dictionary. Brand name is rendered in Kannada in Kannada mode.
  const KN = {
    'JalSatya': 'ಜಲಸತ್ಯ', 'OPERATIONS': 'ಕಾರ್ಯಾಚರಣೆ', 'Karnataka Water Operations': 'ಕರ್ನಾಟಕ ಜಲ ಕಾರ್ಯಾಚರಣೆ',
    'Karnataka · Smart Water Systems': 'ಕರ್ನಾಟಕ · ಸ್ಮಾರ್ಟ್ ಜಲ ವ್ಯವಸ್ಥೆಗಳು',
    'SECURE OPERATIONS ACCESS': 'ಸುರಕ್ಷಿತ ಕಾರ್ಯಾಚರಣೆ ಪ್ರವೇಶ', 'Welcome back.': 'ಮರಳಿ ಸ್ವಾಗತ.',
    'Sign in to monitor water telemetry, security events and billing operations.': 'ನೀರಿನ ಟೆಲಿಮೆಟ್ರಿ, ಭದ್ರತಾ ಘಟನೆಗಳು ಮತ್ತು ಬಿಲ್ಲಿಂಗ್ ಕಾರ್ಯಾಚರಣೆಗಳನ್ನು ಮೇಲ್ವಿಚಾರಣೆ ಮಾಡಲು ಸೈನ್ ಇನ್ ಮಾಡಿ.',
    'Phone number': 'ದೂರವಾಣಿ ಸಂಖ್ಯೆ', 'Password or demo OTP': 'ಪಾಸ್‌ವರ್ಡ್ ಅಥವಾ ಡೆಮೋ OTP', 'Password': 'ಪಾಸ್‌ವರ್ಡ್',
    'Demo OTP': 'ಡೆಮೋ OTP', 'Sign in': 'ಸೈನ್ ಇನ್', 'Prototype credentials': 'ಮಾದರಿ ಪ್ರವೇಶ ವಿವರಗಳು',
    'DEMO / PROTOTYPE · NOT AN OFFICIAL GOVERNMENT SERVICE': 'ಡೆಮೋ / ಮಾದರಿ · ಇದು ಅಧಿಕೃತ ಸರ್ಕಾರಿ ಸೇವೆಯಲ್ಲ',
    'SMART WATER · TRUSTED DATA': 'ಸ್ಮಾರ್ಟ್ ವಾಟರ್ · ವಿಶ್ವಾಸಾರ್ಹ ಡೇಟಾ', 'Every litre.': 'ಪ್ರತಿ ಲೀಟರ್.',
    'Accounted for.': 'ಲೆಕ್ಕದಲ್ಲಿರಲಿ.',
    'Secure meter telemetry, anomaly detection and transparent water billing in one operations workspace.': 'ಸುರಕ್ಷಿತ ಮೀಟರ್ ಟೆಲಿಮೆಟ್ರಿ, ಅಸಾಮಾನ್ಯತೆ ಪತ್ತೆ ಮತ್ತು ಪಾರದರ್ಶಕ ನೀರಿನ ಬಿಲ್ಲಿಂಗ್ ಒಂದೇ ಕಾರ್ಯಕ್ಷೇತ್ರದಲ್ಲಿ.',
    'demo meters': 'ಡೆಮೋ ಮೀಟರ್‌ಗಳು', 'illustrative zones': 'ಮಾದರಿ ವಲಯಗಳು', 'gateway monitoring': 'ಗೇಟ್‌ವೇ ಮೇಲ್ವಿಚಾರಣೆ',
    'Waiting for device': 'ಸಾಧನಕ್ಕಾಗಿ ಕಾಯಲಾಗುತ್ತಿದೆ', 'Waiting for first packet': 'ಮೊದಲ ಪ್ಯಾಕೆಟ್‌ಗಾಗಿ ಕಾಯಲಾಗುತ್ತಿದೆ',
    'DEMO / PROTOTYPE': 'ಡೆಮೋ / ಮಾದರಿ', 'Utility admin': 'ಉಪಯುಕ್ತತಾ ನಿರ್ವಾಹಕ', 'Administrator': 'ನಿರ್ವಾಹಕರು',
    'Customer view': 'ಗ್ರಾಹಕ ವೀಕ್ಷಣೆ', 'WORKSPACE': 'ಕಾರ್ಯಕ್ಷೇತ್ರ', 'Live telemetry & map': 'ನೇರ ಟೆಲಿಮೆಟ್ರಿ ಮತ್ತು ನಕ್ಷೆ',
    'Security & attack defense': 'ಭದ್ರತೆ ಮತ್ತು ದಾಳಿ ತಡೆ', 'Billing & NRW audit': 'ಬಿಲ್ಲಿಂಗ್ ಮತ್ತು NRW ಪರಿಶೀಲನೆ',
    'System & calibration': 'ವ್ಯವಸ್ಥೆ ಮತ್ತು ಮಾಪನಾಂಕ ನಿರ್ಣಯ', 'DEMO STATUS': 'ಡೆಮೋ ಸ್ಥಿತಿ', 'Gateway idle': 'ಗೇಟ್‌ವೇ ನಿಷ್ಕ್ರಿಯ',
    'JalSatya Portal': 'ಜಲಸತ್ಯ ಪೋರ್ಟಲ್', 'Build 1.0 · HELIOS demo': 'ಆವೃತ್ತಿ 1.0 · HELIOS ಡೆಮೋ',
    'NETWORK OVERVIEW': 'ಜಾಲದ ಸಮಗ್ರ ನೋಟ', 'Monitor meter health, water movement and network events across the demo deployment.': 'ಡೆಮೋ ಜಾಲದಲ್ಲಿನ ಮೀಟರ್ ಸ್ಥಿತಿ, ನೀರಿನ ಹರಿವು ಮತ್ತು ಜಾಲ ಘಟನೆಗಳನ್ನು ಮೇಲ್ವಿಚಾರಣೆ ಮಾಡಿ.',
    'Speak a command': 'ಧ್ವನಿ ಆಜ್ಞೆ ನೀಡಿ', 'Read status': 'ಸ್ಥಿತಿಯನ್ನು ಓದಿ', 'Listening…': 'ಕೇಳಲಾಗುತ್ತಿದೆ…',
    'QUICK FILTERS': 'ತ್ವರಿತ ಫಿಲ್ಟರ್‌ಗಳು', 'Demo: Normal': 'ಡೆಮೋ: ಸಾಮಾನ್ಯ', 'All zones': 'ಎಲ್ಲಾ ವಲಯಗಳು',
    'All wards': 'ಎಲ್ಲಾ ವಾರ್ಡ್‌ಗಳು', 'All streets': 'ಎಲ್ಲಾ ರಸ್ತೆಗಳು', 'Search meter ID': 'ಮೀಟರ್ ID ಹುಡುಕಿ',
    'All statuses': 'ಎಲ್ಲಾ ಸ್ಥಿತಿಗಳು', 'Verified': 'ಪರಿಶೀಲಿಸಲಾಗಿದೆ', 'Review': 'ಪರಿಶೀಲನೆ ಅಗತ್ಯ',
    'Anomaly flagged': 'ಅಸಾಮಾನ್ಯತೆ ಗುರುತಿಸಲಾಗಿದೆ', 'Clear': 'ತೆರವುಗೊಳಿಸಿ', 'Security event detected': 'ಭದ್ರತಾ ಘಟನೆ ಪತ್ತೆಯಾಗಿದೆ',
    'A packet was rejected by the gateway.': 'ಗೇಟ್‌ವೇ ಒಂದು ಪ್ಯಾಕೆಟ್ ಅನ್ನು ತಿರಸ್ಕರಿಸಿದೆ.',
    'NETWORK METERS': 'ಜಾಲದ ಮೀಟರ್‌ಗಳು', 'METERS VERIFIED': 'ಪರಿಶೀಲಿಸಿದ ಮೀಟರ್‌ಗಳು', 'Signature status': 'ಸಹಿ ಸ್ಥಿತಿ',
    'ANOMALIES FLAGGED': 'ಗುರುತಿಸಿದ ಅಸಾಮಾನ್ಯತೆಗಳು', 'Rule + ML + physics checks': 'ನಿಯಮ + ML + ಭೌತಿಕ ಪರಿಶೀಲನೆಗಳು',
    'REJECTED PACKETS': 'ತಿರಸ್ಕರಿಸಿದ ಪ್ಯಾಕೆಟ್‌ಗಳು', 'Blocked before records': 'ದಾಖಲೆಗೆ ಮುನ್ನ ತಡೆಹಿಡಿಯಲಾಗಿದೆ',
    'Network map': 'ಜಾಲ ನಕ್ಷೆ', 'Illustrative Bengaluru demo geometry · click a meter to inspect': 'ಬೆಂಗಳೂರು ಮಾದರಿ ನಕ್ಷೆ · ವಿವರ ವೀಕ್ಷಿಸಲು ಮೀಟರ್ ಆಯ್ಕೆಮಾಡಿ',
    'Alert': 'ಎಚ್ಚರಿಕೆ', 'Gateway': 'ಗೇಟ್‌ವೇ', 'Map fallback mode': 'ನಕ್ಷೆಯ ಪರ್ಯಾಯ ವಿಧಾನ',
    'Interactive map could not load. Coordinates and meter status are available below.': 'ಸಂವಾದಾತ್ಮಕ ನಕ್ಷೆ ಲೋಡ್ ಆಗಲಿಲ್ಲ. ನಿರ್ದೇಶಾಂಕಗಳು ಮತ್ತು ಮೀಟರ್ ಸ್ಥಿತಿ ಕೆಳಗೆ ಲಭ್ಯವಿವೆ.',
    'DEMO CENTER': 'ಡೆಮೋ ಕೇಂದ್ರ', 'Map ready · Leaflet tiles': 'ನಕ್ಷೆ ಸಿದ್ಧ · Leaflet ಟೈಲ್‌ಗಳು',
    'Meter inspector': 'ಮೀಟರ್ ವಿವರಗಳು', 'Selected device details': 'ಆಯ್ದ ಸಾಧನದ ವಿವರಗಳು', 'LIVE VIEW': 'ನೇರ ವೀಕ್ಷಣೆ',
    'Select a meter pin': 'ಮೀಟರ್ ಗುರುತನ್ನು ಆಯ್ಕೆಮಾಡಿ',
    'Choose a marker on the map or a meter from the table to inspect its telemetry and security state.': 'ಟೆಲಿಮೆಟ್ರಿ ಮತ್ತು ಭದ್ರತಾ ಸ್ಥಿತಿಯನ್ನು ನೋಡಲು ನಕ್ಷೆಯ ಗುರುತು ಅಥವಾ ಪಟ್ಟಿಯ ಮೀಟರ್ ಆಯ್ಕೆಮಾಡಿ.',
    'Flow-rate telemetry': 'ಹರಿವಿನ ದರ ಟೆಲಿಮೆಟ್ರಿ', 'Latest 48 readings · L/min': 'ಇತ್ತೀಚಿನ 48 ವಾಚನಗಳು · ಲೀ/ನಿಮಿಷ',
    'LIVE TREND': 'ನೇರ ಪ್ರವೃತ್ತಿ', 'Cumulative water volume': 'ಒಟ್ಟು ನೀರಿನ ಪ್ರಮಾಣ',
    'Measured litres over the selected window': 'ಆಯ್ದ ಅವಧಿಯ ಅಳತೆಯ ಲೀಟರ್‌ಗಳು', 'VOLUME': 'ಪ್ರಮಾಣ',
    'Meter registry': 'ಮೀಟರ್ ನೋಂದಣಿ', 'Filtered network devices · select a row to inspect': 'ಫಿಲ್ಟರ್ ಮಾಡಿದ ಜಾಲ ಸಾಧನಗಳು · ವಿವರಕ್ಕೆ ಸಾಲು ಆಯ್ಕೆಮಾಡಿ',
    'Export session CSV': 'ಸೆಷನ್ CSV ರಫ್ತು', 'METER ID': 'ಮೀಟರ್ ID', 'ZONE / WARD': 'ವಲಯ / ವಾರ್ಡ್',
    'STREET': 'ರಸ್ತೆ', 'FLOW (L/MIN)': 'ಹರಿವು (ಲೀ/ನಿಮಿಷ)', 'VOLUME (L)': 'ಪ್ರಮಾಣ (ಲೀ)',
    'SECURITY': 'ಭದ್ರತೆ', 'EST. BILL': 'ಅಂದಾಜು ಬಿಲ್', 'STATUS': 'ಸ್ಥಿತಿ',
    'GATEWAY DEFENSE · SIGNATURE + SEQUENCE VALIDATION': 'ಗೇಟ್‌ವೇ ರಕ್ಷಣೆ · ಸಹಿ ಮತ್ತು ಕ್ರಮಾಂಕ ಪರಿಶೀಲನೆ',
    'Device security is active': 'ಸಾಧನದ ಭದ್ರತೆ ಸಕ್ರಿಯವಾಗಿದೆ',
    'Invalid signatures, replayed sequences and unknown meter identities are rejected before reaching the records.': 'ಅಮಾನ್ಯ ಸಹಿಗಳು, ಮರುಕಳಿಸಿದ ಕ್ರಮಾಂಕಗಳು ಮತ್ತು ಅಪರಿಚಿತ ಮೀಟರ್ ಗುರುತುಗಳನ್ನು ದಾಖಲಾಗುವ ಮೊದಲು ತಿರಸ್ಕರಿಸಲಾಗುತ್ತದೆ.',
    'REJECTED PACKETS': 'ತಿರಸ್ಕರಿಸಿದ ಪ್ಯಾಕೆಟ್‌ಗಳು', 'Since last reset': 'ಕೊನೆಯ ಮರುಹೊಂದಿಕೆಯಿಂದ',
    'Attack attempt blocked': 'ದಾಳಿ ಪ್ರಯತ್ನ ತಡೆಯಲಾಗಿದೆ', 'The gateway rejected an invalid packet.': 'ಗೇಟ್‌ವೇ ಅಮಾನ್ಯ ಪ್ಯಾಕೆಟ್ ಅನ್ನು ತಿರಸ್ಕರಿಸಿದೆ.',
    'NOT STORED': 'ಸಂಗ್ರಹಿಸಲಾಗಿಲ್ಲ', 'Attack simulation lab': 'ದಾಳಿ ಅನುಕರಣೆ ಪ್ರಯೋಗಾಲಯ',
    'Trigger a packet through the real gateway validation logic.': 'ನೈಜ ಗೇಟ್‌ವೇ ಪರಿಶೀಲನಾ ವ್ಯವಸ್ಥೆಯ ಮೂಲಕ ಪ್ಯಾಕೆಟ್ ಕಳುಹಿಸಿ.',
    'Tamper packet': 'ಪ್ಯಾಕೆಟ್ ಬದಲಾವಣೆ', 'Replay packet': 'ಪ್ಯಾಕೆಟ್ ಮರುಕಳುಹಿಸಿ', 'Forge meter': 'ನಕಲಿ ಮೀಟರ್',
    'Reset demo state': 'ಡೆಮೋ ಸ್ಥಿತಿ ಮರುಹೊಂದಿಸಿ', 'ACCEPTED READINGS': 'ಸ್ವೀಕರಿಸಿದ ವಾಚನಗಳು',
    'Validated and recorded': 'ಪರಿಶೀಲಿಸಿ ದಾಖಲಿಸಲಾಗಿದೆ', 'REJECTED ATTEMPTS': 'ತಿರಸ್ಕರಿಸಿದ ಪ್ರಯತ್ನಗಳು',
    'No rejected packet reaches records': 'ತಿರಸ್ಕೃತ ಪ್ಯಾಕೆಟ್ ದಾಖಲಾಗುವುದಿಲ್ಲ', 'VALIDATION LAYERS': 'ಪರಿಶೀಲನಾ ಹಂತಗಳು',
    'Identity · signature · sequence': 'ಗುರುತು · ಸಹಿ · ಕ್ರಮಾಂಕ', 'LIVE GATEWAY': 'ನೇರ ಗೇಟ್‌ವೇ',
    'Rejected packet forensics': 'ತಿರಸ್ಕೃತ ಪ್ಯಾಕೆಟ್‌ಗಳ ಫಾರೆನ್ಸಿಕ್ ವಿವರ', 'Timestamped evidence · every blocked event': 'ಸಮಯದ ದಾಖಲೆ · ಪ್ರತಿಯೊಂದು ತಡೆದ ಘಟನೆ',
    'SECURITY LOG': 'ಭದ್ರತಾ ದಾಖಲೆ', 'TIMESTAMP': 'ಸಮಯ ಮುದ್ರೆ', 'ATTACK TYPE': 'ದಾಳಿಯ ವಿಧ', 'METER ID': 'ಮೀಟರ್ ID',
    'SEQUENCE': 'ಕ್ರಮಾಂಕ', 'REJECTION REASON': 'ತಿರಸ್ಕಾರದ ಕಾರಣ', 'DECISION': 'ನಿರ್ಧಾರ',
    'Detection layers': 'ಪತ್ತೆಹಚ್ಚುವ ಹಂತಗಳು', 'Model-based checks for synthetic network telemetry': 'ಮಾದರಿ ಜಾಲ ಟೆಲಿಮೆಟ್ರಿಯ ಮಾದರಿ ಆಧಾರಿತ ಪರಿಶೀಲನೆಗಳು',
    'Rule engine': 'ನಿಯಮ ಎಂಜಿನ್', 'Usage drop, flow continuity and zone reconciliation rules.': 'ಬಳಕೆ ಕುಸಿತ, ಹರಿವಿನ ನಿರಂತರತೆ ಮತ್ತು ವಲಯ ಹೊಂದಾಣಿಕೆ ನಿಯಮಗಳು.',
    'Isolation Forest': 'ಐಸೊಲೇಷನ್ ಫಾರೆಸ್ಟ್', 'ML score trained on the verified baseline replay window.': 'ಪರಿಶೀಲಿತ ಮೂಲ ದತ್ತಾಂಶದ ಮೇಲೆ ತರಬೇತುಗೊಂಡ ML ಅಂಕ.',
    'Physics cross-checks': 'ಭೌತಿಕ ಅಡ್ಡಪರಿಶೀಲನೆಗಳು', 'Pressure, zero-flow, night-flow and supply-versus-meter balance.': 'ಒತ್ತಡ, ಶೂನ್ಯ ಹರಿವು, ರಾತ್ರಿ ಹರಿವು ಮತ್ತು ಪೂರೈಕೆ-ಮೀಟರ್ ಸಮತೋಲನ.',
    'ACTIVE': 'ಸಕ್ರಿಯ', 'Selected meter breakdown': 'ಆಯ್ದ ಮೀಟರ್ ವಿಶ್ಲೇಷಣೆ', 'Rules + ML + physical plausibility': 'ನಿಯಮಗಳು + ML + ಭೌತಿಕ ಸಾಧ್ಯತೆ',
    'Select a meter to view its anomaly scoring.': 'ಅಸಾಮಾನ್ಯತೆ ಅಂಕ ನೋಡಲು ಮೀಟರ್ ಆಯ್ಕೆಮಾಡಿ.',
    'REVENUE ASSURANCE': 'ಆದಾಯ ಖಾತರಿ', 'Billing & non-revenue water audit': 'ಬಿಲ್ಲಿಂಗ್ ಮತ್ತು ಆದಾಯವಲ್ಲದ ನೀರಿನ ಪರಿಶೀಲನೆ',
    'Illustrative slab tariff and demo supply reconciliation.': 'ಮಾದರಿ ದರಪಟ್ಟಿ ಮತ್ತು ಡೆಮೋ ನೀರು ಪೂರೈಕೆ ಹೊಂದಾಣಿಕೆ.',
    'Download billing CSV': 'ಬಿಲ್ಲಿಂಗ್ CSV ಡೌನ್‌ಲೋಡ್', 'Slab tariff calculator': 'ಹಂತವಾರು ದರ ಲೆಕ್ಕಾಚಾರ',
    'Progressive usage pricing · illustrative rates': 'ಹಂತವಾರು ಬಳಕೆ ದರ · ಮಾದರಿ ದರಗಳು', 'DEMO TARIFF': 'ಡೆಮೋ ದರಪಟ್ಟಿ',
    'Monthly fixed meter charge': 'ಮಾಸಿಕ ಸ್ಥಿರ ಮೀಟರ್ ಶುಲ್ಕ', 'CURRENT SESSION': 'ಪ್ರಸ್ತುತ ಸೆಷನ್',
    'Estimated bill': 'ಅಂದಾಜು ಬಿಲ್', 'recorded usage': 'ದಾಖಲಾದ ಬಳಕೆ',
    'Provisional demo estimate. Reconcile with an approved utility tariff before any real-world billing use.': 'ತಾತ್ಕಾಲಿಕ ಡೆಮೋ ಅಂದಾಜು. ನೈಜ ಬಿಲ್ಲಿಂಗ್‌ಗೆ ಮುನ್ನ ಅಧಿಕೃತ ದರಪಟ್ಟಿಯೊಂದಿಗೆ ಹೊಂದಿಸಿ.',
    'SUPPLIED VOLUME': 'ಪೂರೈಕೆ ಮಾಡಿದ ಪ್ರಮಾಣ', 'Comparable replay window · litres': 'ಹೋಲಿಸಬಹುದಾದ ಅವಧಿ · ಲೀಟರ್‌ಗಳು',
    'METERED VOLUME': 'ಮೀಟರ್ ಮಾಡಿದ ಪ್ರಮಾಣ', 'Sum of household meters · litres': 'ಮನೆ ಮೀಟರ್‌ಗಳ ಮೊತ್ತ · ಲೀಟರ್‌ಗಳು',
    'ESTIMATED NRW GAP': 'ಅಂದಾಜು NRW ಅಂತರ', 'Supply minus metered volume': 'ಪೂರೈಕೆ ಪ್ರಮಾಣದಿಂದ ಮೀಟರ್ ಪ್ರಮಾಣ ಕಡಿತ',
    'NRW PERCENTAGE': 'NRW ಶೇಕಡಾವಾರು', 'Illustrative estimate': 'ಮಾದರಿ ಅಂದಾಜು',
    'Meter billing register': 'ಮೀಟರ್ ಬಿಲ್ಲಿಂಗ್ ನೋಂದಣಿ', 'Monthly-normalized synthetic usage · held bills remain provisional': 'ಮಾಸಿಕಗೊಳಿಸಿದ ಕೃತಕ ಬಳಕೆ · ತಡೆಹಿಡಿದ ಬಿಲ್‌ಗಳು ತಾತ್ಕಾಲಿಕ',
    'ON HOLD': 'ತಡೆಹಿಡಿದಿದೆ', 'METER': 'ಮೀಟರ್', 'ZONE': 'ವಲಯ', '30-DAY USAGE': '30 ದಿನಗಳ ಬಳಕೆ',
    'BILL (₹)': 'ಬಿಲ್ (₹)', 'PROVISIONAL (₹)': 'ತಾತ್ಕಾಲಿಕ (₹)', 'Illustrative tariff and synthetic data only.': 'ಮಾದರಿ ದರಪಟ್ಟಿ ಮತ್ತು ಕೃತಕ ದತ್ತಾಂಶ ಮಾತ್ರ.',
    'SYSTEM HEALTH': 'ವ್ಯವಸ್ಥೆಯ ಆರೋಗ್ಯ', 'Gateway & device configuration': 'ಗೇಟ್‌ವೇ ಮತ್ತು ಸಾಧನ ಸಂರಚನೆ',
    'One HTTP service serves the website and receives signed ESP32 packets.': 'ಒಂದೇ HTTP ಸೇವೆ ವೆಬ್‌ಸೈಟ್ ಒದಗಿಸಿ ಸಹಿ ಮಾಡಿದ ESP32 ಪ್ಯಾಕೆಟ್‌ಗಳನ್ನು ಸ್ವೀಕರಿಸುತ್ತದೆ.',
    'DEVICE ENDPOINT': 'ಸಾಧನ ಎಂಡ್‌ಪಾಯಿಂಟ್', 'Bridge heartbeat': 'ಬ್ರಿಡ್ಜ್ ಹೃದಯಬಡಿತ',
    'Most recent accepted or rejected device packet': 'ಇತ್ತೀಚಿನ ಸ್ವೀಕರಿಸಿದ ಅಥವಾ ತಿರಸ್ಕರಿಸಿದ ಸಾಧನ ಪ್ಯಾಕೆಟ್',
    'WAITING': 'ಕಾಯಲಾಗುತ್ತಿದೆ', 'seconds since last packet': 'ಕೊನೆಯ ಪ್ಯಾಕೆಟ್‌ನಿಂದ ಕಳೆದ ಸೆಕೆಂಡುಗಳು',
    'Receiver mode': 'ರಿಸೀವರ್ ವಿಧಾನ', 'Server port': 'ಸರ್ವರ್ ಪೋರ್ಟ್', 'Accepted packets': 'ಸ್ವೀಕರಿಸಿದ ಪ್ಯಾಕೆಟ್‌ಗಳು',
    'Rejected packets': 'ತಿರಸ್ಕರಿಸಿದ ಪ್ಯಾಕೆಟ್‌ಗಳು', '1.00 L calibration helper': '1.00 ಲೀ ಮಾಪನಾಂಕ ಸಹಾಯಕ',
    'Compare measured pulses against firmware calibration': 'ಅಳತೆಯ ಪಲ್ಸ್‌ಗಳನ್ನು ಫರ್ಮ್‌ವೇರ್ ಮಾಪನಾಂಕದೊಂದಿಗೆ ಹೋಲಿಸಿ',
    '450 PULSES / L': '450 ಪಲ್ಸ್ / ಲೀ', 'Known volume (litres)': 'ತಿಳಿದಿರುವ ಪ್ರಮಾಣ (ಲೀಟರ್)',
    'Measured pulses': 'ಅಳತೆಯ ಪಲ್ಸ್‌ಗಳು', 'Calculate calibration': 'ಮಾಪನಾಂಕ ಲೆಕ್ಕಿಸಿ',
    'Demo quick-check': 'ಡೆಮೋ ತ್ವರಿತ ಪರಿಶೀಲನೆ', 'Connectivity reminders before the live presentation': 'ನೇರ ಪ್ರದರ್ಶನದ ಮೊದಲು ಸಂಪರ್ಕ ಪರಿಶೀಲನೆ',
    'DEVICE SETUP': 'ಸಾಧನ ಸಿದ್ಧತೆ', 'Hotspot band': 'ಹಾಟ್‌ಸ್ಪಾಟ್ ಬ್ಯಾಂಡ್',
    'Use 2.4 GHz. ESP32 cannot connect to 5 GHz Wi-Fi.': '2.4 GHz ಬಳಸಿ. ESP32 ಗೆ 5 GHz Wi-Fi ಸಂಪರ್ಕ ಸಾಧ್ಯವಿಲ್ಲ.',
    'Laptop IP in firmware': 'ಫರ್ಮ್‌ವೇರ್‌ನಲ್ಲಿನ ಲ್ಯಾಪ್‌ಟಾಪ್ IP',
    "Set SERVER_IP to the laptop's hotspot-facing IP address.": 'SERVER_IP ಅನ್ನು ಲ್ಯಾಪ್‌ಟಾಪ್‌ನ ಹಾಟ್‌ಸ್ಪಾಟ್ IP ವಿಳಾಸಕ್ಕೆ ಹೊಂದಿಸಿ.',
    'Windows Firewall': 'ವಿಂಡೋಸ್ ಫೈರ್‌ವಾಲ್', 'Allow inbound TCP port 8000 for the JalSatya service.': 'ಜಲಸತ್ಯ ಸೇವೆಗೆ TCP ಪೋರ್ಟ್ 8000 ಒಳಬರುವ ಸಂಪರ್ಕ ಅನುಮತಿಸಿ.',
    'Power & connectivity': 'ವಿದ್ಯುತ್ ಮತ್ತು ಸಂಪರ್ಕ', 'Keep the phone hotspot and laptop powered during the demo.': 'ಡೆಮೋ ಸಮಯದಲ್ಲಿ ಫೋನ್ ಹಾಟ್‌ಸ್ಪಾಟ್ ಮತ್ತು ಲ್ಯಾಪ್‌ಟಾಪ್ ಆನ್ ಇರಲಿ.',
    'Show Windows firewall command': 'ವಿಂಡೋಸ್ ಫೈರ್‌ವಾಲ್ ಆಜ್ಞೆ ತೋರಿಸಿ',
    'Runtime architecture': 'ಚಾಲನಾ ವಾಸ್ತುಶಿಲ್ಪ', 'No Streamlit process or separate bridge terminal': 'Streamlit ಅಥವಾ ಪ್ರತ್ಯೇಕ ಬ್ರಿಡ್ಜ್ ಟರ್ಮಿನಲ್ ಅಗತ್ಯವಿಲ್ಲ',
    'SINGLE SERVICE': 'ಒಂದೇ ಸೇವೆ', 'Browser UI': 'ಬ್ರೌಸರ್ UI', 'FastAPI server': 'FastAPI ಸರ್ವರ್',
    'Website + JSON API + /reading': 'ವೆಬ್‌ಸೈಟ್ + JSON API + /reading', 'ESP32 meter': 'ESP32 ಮೀಟರ್',
    'JalSatya · Karnataka Water Operations': 'ಜಲಸತ್ಯ · ಕರ್ನಾಟಕ ಜಲ ಕಾರ್ಯಾಚರಣೆ',
    'DEMO / PROTOTYPE · Synthetic data and illustrative coordinates': 'ಡೆಮೋ / ಮಾದರಿ · ಕೃತಕ ದತ್ತಾಂಶ ಮತ್ತು ಮಾದರಿ ನಿರ್ದೇಶಾಂಕಗಳು',
    '12.9716° N 77.5946° E · DEMO CENTER': '12.9716° N 77.5946° E · ಡೆಮೋ ಕೇಂದ್ರ',
    'DEVICE OPERATIONS': 'ಸಾಧನ ಕಾರ್ಯಾಚರಣೆ', 'GATEWAY DEFENSE': 'ಗೇಟ್‌ವೇ ರಕ್ಷಣೆ',
    'HTTP integrated': 'HTTP ಸಮಗ್ರ ಸಂಪರ್ಕ', 'HTTP receiver · port 8000': 'HTTP ರಿಸೀವರ್ · ಪೋರ್ಟ್ 8000',
    'Signed HTTP packets': 'ಸಹಿ ಮಾಡಿದ HTTP ಪ್ಯಾಕೆಟ್‌ಗಳು', 'READY': 'ಸಿದ್ಧ',
    'LIVE-01 · CURRENT SESSION': 'LIVE-01 · ಪ್ರಸ್ತುತ ಸೆಷನ್',
    'No rejected packets in this session. Run a demo attack to test the gateway.': 'ಈ ಸೆಷನ್‌ನಲ್ಲಿ ತಿರಸ್ಕೃತ ಪ್ಯಾಕೆಟ್‌ಗಳಿಲ್ಲ. ಗೇಟ್‌ವೇ ಪರೀಕ್ಷಿಸಲು ಡೆಮೋ ದಾಳಿ ಪ್ರಾರಂಭಿಸಿ.',
    'Map ready · Leaflet tiles': 'ನಕ್ಷೆ ಸಿದ್ಧ · Leaflet ಟೈಲ್‌ಗಳು', 'No meters match the selected filters.': 'ಆಯ್ದ ಫಿಲ್ಟರ್‌ಗಳಿಗೆ ಯಾವುದೇ ಮೀಟರ್ ಹೊಂದಿಕೆಯಾಗಿಲ್ಲ.',
    'HTTP Live': 'HTTP ನೇರ ಸಂಪರ್ಕ', 'Simulated': 'ಅನುಕರಣೆ', 'Test Feed': 'ಪರೀಕ್ಷಾ ಫೀಡ್',
    'Connected': 'ಸಂಪರ್ಕಗೊಂಡಿದೆ', 'Offline': 'ಆಫ್‌ಲೈನ್', 'REJECTED': 'ತಿರಸ್ಕೃತ', 'HTTP Live': 'HTTP ನೇರ ಸಂಪರ್ಕ', 'Waiting for dashboard data': 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ದತ್ತಾಂಶಕ್ಕಾಗಿ ಕಾಯಲಾಗುತ್ತಿದೆ',
  };

  const originalText = new WeakMap();
  const originalAttributes = new WeakMap();
  let translationObserver = null;

  function translateText(value) {
    const text = String(value ?? '');
    const trimmed = text.trim();
    let translated = KN[trimmed];
    if (translated === undefined) {
      let match;
      if ((match = trimmed.match(/^Zone (\d+)$/))) translated = `ವಲಯ ${match[1]}`;
      else if ((match = trimmed.match(/^Ward (.+)$/))) translated = `ವಾರ್ಡ್ ${match[1]}`;
      else if ((match = trimmed.match(/^Street (.+)$/))) translated = `ರಸ್ತೆ ${match[1]}`;
      else if ((match = trimmed.match(/^(\d+) visible in current filter$/))) translated = `ಪ್ರಸ್ತುತ ಫಿಲ್ಟರ್‌ನಲ್ಲಿ ${match[1]} ಗೋಚರಿಸುತ್ತಿವೆ`;
      else if ((match = trimmed.match(/^(\d+) devices?$/))) translated = `${match[1]} ಸಾಧನಗಳು`;
      else if ((match = trimmed.match(/^(\d+) meter pins$/))) translated = `${match[1]} ಮೀಟರ್ ಗುರುತುಗಳು`;
      else if ((match = trimmed.match(/^(\d+) ON HOLD$/))) translated = `${match[1]} ತಡೆಹಿಡಿದಿವೆ`;
      else if ((match = trimmed.match(/^(\d+) REJECTED$/))) translated = `${match[1]} ತಿರಸ್ಕೃತ`;
      else if ((match = trimmed.match(/^([\d,.]+) kL$/))) translated = `${match[1]} ಕಿಲೋಲೀಟರ್`;
      else if ((match = trimmed.match(/^Demo: (.+)$/))) translated = `ಡೆಮೋ: ${translateText(match[1])}`;
      else if ((match = trimmed.match(/^Last packet (\d+)s ago$/))) translated = `${match[1]} ಸೆಕೆಂಡುಗಳ ಹಿಂದೆ ಕೊನೆಯ ಪ್ಯಾಕೆಟ್`;
      else if ((match = trimmed.match(/^API connected · (\d+) meter records · (.+)$/))) translated = `API ಸಂಪರ್ಕಗೊಂಡಿದೆ · ${match[1]} ಮೀಟರ್ ದಾಖಲೆಗಳು · ${match[2] === 'device connected' ? 'ಸಾಧನ ಸಂಪರ್ಕಗೊಂಡಿದೆ' : 'ಸಾಧನದ ಪ್ಯಾಕೆಟ್‌ಗಾಗಿ ಕಾಯಲಾಗುತ್ತಿದೆ'}`;
      else if (trimmed === 'Simulated · Connected') translated = 'ಅನುಕರಣೆ · ಸಂಪರ್ಕಗೊಂಡಿದೆ';
      else if (trimmed === 'HTTP Live · Connected') translated = 'HTTP ನೇರ ಸಂಪರ್ಕ · ಸಂಪರ್ಕಗೊಂಡಿದೆ';
      else if (trimmed === 'Test Feed · Connected') translated = 'ಪರೀಕ್ಷಾ ಫೀಡ್ · ಸಂಪರ್ಕಗೊಂಡಿದೆ';
      else if (trimmed === 'Simulated · Waiting for device') translated = 'ಅನುಕರಣೆ · ಸಾಧನಕ್ಕಾಗಿ ಕಾಯಲಾಗುತ್ತಿದೆ';
      else if (trimmed === 'HTTP Live · Waiting for device') translated = 'HTTP ನೇರ ಸಂಪರ್ಕ · ಸಾಧನಕ್ಕಾಗಿ ಕಾಯಲಾಗುತ್ತಿದೆ';
      else if (trimmed === 'Test Feed · Waiting for device') translated = 'ಪರೀಕ್ಷಾ ಫೀಡ್ · ಸಾಧನಕ್ಕಾಗಿ ಕಾಯಲಾಗುತ್ತಿದೆ';
      else if (trimmed === 'LIVE-01 connected') translated = 'LIVE-01 ಸಂಪರ್ಕಗೊಂಡಿದೆ';
      else if (trimmed === 'Simulation running') translated = 'ಅನುಕರಣೆ ಚಾಲನೆಯಲ್ಲಿದೆ';
      else if (trimmed === 'Gateway waiting') translated = 'ಗೇಟ್‌ವೇ ಕಾಯುತ್ತಿದೆ';
      else translated = trimmed;
    }
    const leading = text.match(/^\s*/)?.[0] || '';
    const trailing = text.match(/\s*$/)?.[0] || '';
    return leading + translated + trailing;
  }

  function translateNode(node) {
    if (!originalText.has(node)) originalText.set(node, node.nodeValue);
    const source = originalText.get(node);
    const next = state.language === 'kn' ? translateText(source) : source;
    if (node.nodeValue !== next) node.nodeValue = next;
  }

  function translateSubtree(root) {
    if (!root) return;
    if (root.nodeType === Node.TEXT_NODE) { translateNode(root); return; }
    if (root.nodeType !== Node.ELEMENT_NODE && root !== document) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) translateNode(node);
    const elements = root.nodeType === Node.ELEMENT_NODE ? [root, ...root.querySelectorAll('*')] : [];
    elements.forEach((element) => {
      let originals = originalAttributes.get(element);
      if (!originals) { originals = {}; originalAttributes.set(element, originals); }
      ['placeholder', 'title', 'aria-label'].forEach((attr) => {
        if (!element.hasAttribute(attr)) return;
        if (!(attr in originals)) originals[attr] = element.getAttribute(attr);
        const value = state.language === 'kn' ? translateText(originals[attr]) : originals[attr];
        if (element.getAttribute(attr) !== value) element.setAttribute(attr, value);
      });
    });
  }

  function applyLanguage(language) {
    state.language = language === 'kn' ? 'kn' : 'en';
    localStorage.setItem('jalsatya_language', state.language);
    if (translationObserver) translationObserver.disconnect();
    translateSubtree(document.body);
    document.documentElement.lang = state.language === 'kn' ? 'kn' : 'en';
    const toggle = $('language-toggle');
    if (toggle) toggle.textContent = state.language === 'kn' ? 'English' : 'ಕನ್ನಡ';
    if (translationObserver) translationObserver.observe(document.body, { childList: true, subtree: true });
  }

  function setupTranslations() {
    translationObserver = new MutationObserver((records) => {
      if (state.language !== 'kn') return;
      records.forEach((record) => record.addedNodes.forEach((node) => translateSubtree(node)));
    });
    translationObserver.observe(document.body, { childList: true, subtree: true });
    applyLanguage(state.language);
  }

  const viewMeta = {
    telemetry: ['NETWORK OVERVIEW', 'Live telemetry & map', 'Monitor meter health, water movement and network events across the demo deployment.'],
    intelligence: ['HYDRAULIC ANALYTICS', 'Leak intelligence engine', 'Compare LeakDB model benchmarks and inspect flow-only statistical monitoring for LIVE-01.'],
    security: ['GATEWAY DEFENSE', 'Security & attack defense', 'Inspect rejected packets, test gateway defenses and review anomaly signals.'],
    billing: ['REVENUE ASSURANCE', 'Billing & NRW audit', 'Review illustrative tariff slabs, provisional bills and supply-to-meter gaps.'],
    system: ['DEVICE OPERATIONS', 'System & calibration', 'Monitor the integrated HTTP receiver, calibrate the flow sensor and prepare the demo network.'],
  };
  const fmt = (n, digits = 1) => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: digits, minimumFractionDigits: digits });
  const rupees = (n) => '₹' + fmt(n, 2);

  async function api(path, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (state.token) headers.Authorization = `Bearer ${state.token}`;
    if (options.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
    const response = await fetch(path, { ...options, headers });
    if (response.status === 401 && !path.includes('/auth/login')) {
      logout(false);
      throw new Error('Your session expired. Please sign in again.');
    }
    const contentType = response.headers.get('content-type') || '';
    const payload = contentType.includes('application/json') ? await response.json() : await response.text();
    if (!response.ok) throw new Error(payload.detail || payload.message || `Request failed (${response.status})`);
    return payload;
  }

  function toast(message, type = '') {
    const node = document.createElement('div');
    node.className = `toast ${type}`;
    node.textContent = message;
    $('toast-root').appendChild(node);
    setTimeout(() => node.remove(), 4000);
  }

  function showApp(user) {
    state.user = user;
    $('login-screen').classList.add('hidden');
    $('app-shell').classList.remove('hidden');
    $('user-name').textContent = user.name || 'Operator';
    $('user-role').textContent = user.role === 'admin' ? 'Administrator' : 'Customer view';
    $('user-avatar').textContent = (user.name || 'U').slice(0, 1).toUpperCase();
    if (user.role !== 'admin') {
      document.querySelectorAll('[data-admin-only]').forEach((x) => x.classList.add('hidden'));
      document.querySelector('[data-view="security"]').classList.add('hidden');
      document.querySelector('[data-view="system"]').classList.add('hidden');
    }
    loadConfig().then(() => refreshAll()).catch((e) => toast(e.message, 'error'));
    if (state.refreshTimer) clearInterval(state.refreshTimer);
    state.refreshTimer = setInterval(() => refreshAll(true), 4500);
  }

  async function loadConfig() {
    const config = await api('/api/config');
    state.config = config;
    if (config.google_maps_api_key) {
      loadGoogleMaps(config.google_maps_api_key);
    } else {
      initLeafletMap('Leaflet tile map · set GOOGLE_MAPS_API_KEY to enable Google Maps');
    }
  }

  function loadGoogleMaps(key) {
    if (window.google && window.google.maps) { state.mapMode = 'google'; renderMap(state.dashboard); return; }
    let settled = false;
    window.gm_authFailure = () => {
      settled = true;
      initLeafletMap('Google Maps authentication failed · using Leaflet fallback');
    };
    window.initJalSatyaGoogleMap = () => {
      settled = true;
      state.mapMode = 'google';
      renderMap(state.dashboard);
      $('map-mode-note').textContent = 'Google Maps JavaScript API';
    };
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&callback=initJalSatyaGoogleMap`;
    script.async = true;
    script.onerror = () => { settled = true; initLeafletMap('Google Maps could not load · using Leaflet fallback'); };
    document.head.appendChild(script);
    setTimeout(() => { if (!settled) initLeafletMap('Google Maps timed out · using Leaflet fallback'); }, 9000);
  }

  function initLeafletMap(note = 'Leaflet tile map') {
    state.mapMode = 'leaflet';
    $('map-mode-note').textContent = note;
    if (!window.L) {
      state.mapMode = 'fallback';
      showMapFallback('Map libraries are unavailable or blocked by the network.');
      return;
    }
    if (!state.map) {
      try {
        state.map = L.map('network-map', { zoomControl: true, scrollWheelZoom: true }).setView([12.9716, 77.5946], 12);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19, attribution: '&copy; OpenStreetMap contributors',
        }).addTo(state.map).on('tileerror', () => {
          state.mapErrorCount += 1;
          if (state.mapErrorCount >= 4) showMapFallback('Map tiles could not be reached (internet, hotspot or tile-provider issue).');
        });
        state.mapLayer = L.layerGroup().addTo(state.map);
        setTimeout(() => state.map && state.map.invalidateSize(), 180);
      } catch (error) {
        state.mapMode = 'fallback';
        showMapFallback(error.message || 'Map initialization failed.');
      }
    }
    if (state.dashboard) renderMap(state.dashboard);
  }

  function showMapFallback(reason) {
    $('map-fallback').classList.remove('hidden');
    $('map-fallback-reason').textContent = reason;
    $('map-mode-note').textContent = 'Coordinate summary fallback';
    const zones = (state.dashboard && state.dashboard.zones) || [];
    $('map-fallback-grid').innerHTML = zones.map((z) => `
      <div class="fallback-zone"><strong>${escapeHtml(z.name)}</strong><small>${escapeHtml(z.line2 || '')}</small>
      <div class="fallback-meter-dots">${(z.meters || []).map((m) => `<i title="${escapeHtml(m.name)} · ${escapeHtml(m.state)}" style="background:${m.color}"></i>`).join('')}</div></div>`).join('');
  }

  function renderMap(data) {
    if (!data) return;
    $('map-fallback').classList.add('hidden');
    $('map-meter-count').textContent = `${data.meters.length} meter pins`;
    if (state.mapMode === 'google' && window.google && window.google.maps) renderGoogleMap(data);
    else if (state.mapMode === 'leaflet' && window.L && state.map) renderLeafletMap(data);
    else if (state.mapMode === 'fallback') showMapFallback('Coordinate summary fallback is active.');
  }

  function markerColor(level) {
    return level === 'red' ? '#cf4141' : level === 'amber' ? '#e0a330' : '#159472';
  }

  function renderLeafletMap(data) {
    const map = state.map;
    const layer = state.mapLayer;
    if (!map || !layer) return;
    layer.clearLayers();
    const bounds = [];
    (data.zones || []).forEach((zone) => {
      const polygon = L.polygon(zone.path, { color: zone.color, weight: 2, fillColor: zone.color, fillOpacity: .13 }).addTo(layer);
      polygon.bindPopup(`<strong>${escapeHtml(zone.name)}</strong><br>${escapeHtml(zone.line2 || '')}`);
      zone.path.forEach((p) => bounds.push(p));
      L.marker(zone.label, { interactive: false, icon: L.divIcon({ className: 'leaflet-zone-label', html: escapeHtml(zone.name), iconSize: [75, 23], iconAnchor: [37, 11] }) }).addTo(layer);
      (zone.meters || []).forEach((meter) => {
        const point = meter.pos;
        const detail = meter.detail || {};
        const marker = L.circleMarker(point, { radius: meter.state === 'alert' ? 8 : 6, color: '#fff', weight: 2, fillColor: meter.color, fillOpacity: 1 }).addTo(layer);
        marker.bindTooltip(`${meter.name} · ${meter.state}`);
        marker.bindPopup(`<strong>${escapeHtml(meter.name)}</strong><br>${escapeHtml(zone.name)} · ${escapeHtml(meter.state)}<hr>Flow: ${fmt(detail.flow, 2)} L/min<br>Volume: ${fmt(detail.volume, 2)} L<br>Last sequence: ${detail.seq || '—'}<br>Security: ${escapeHtml(detail.security || 'Verified')}<br>Estimated bill: ${rupees(detail.bill)}`);
        marker.on('click', () => selectMeter(meter.name));
        bounds.push(point);
      });
    });
    if (data.live_marker) {
      const live = data.live_marker;
      const marker = L.marker(live.pos, { icon: L.divIcon({ className: '', html: `<div class="gateway-marker ${live.blocked > 0 ? 'blocked' : ''}">⌁</div>`, iconSize: [28, 28], iconAnchor: [14, 14] }) }).addTo(layer);
      marker.bindPopup(`<strong>${escapeHtml(live.name)}</strong><br>Flow: ${fmt(live.flow, 2)} L/min<br>Volume: ${fmt(live.volume, 2)} L<br>Sequence: ${live.seq}<br>Security: ${escapeHtml(live.security)}<br>Estimated bill: ${rupees(live.bill)}<br>Blocked packets: ${live.blocked}<hr>Representative gateway coordinate; ESP32 packets do not include GPS coordinates.`);
      marker.on('click', () => selectMeter('LIVE-01'));
      bounds.push(live.pos);
    }
    if (bounds.length) map.fitBounds(bounds, { padding: [24, 24], maxZoom: 14 });
    $('map-mode-note').textContent = state.config?.google_maps_api_key ? 'Google Maps unavailable · Leaflet fallback' : 'Leaflet tile map · illustrative demo geometry';
  }

  function renderGoogleMap(data) {
    const center = data.center || { lat: 12.9716, lng: 77.5946 };
    if (!state.googleMap) {
      state.googleMap = new google.maps.Map($('network-map'), {
        center, zoom: 12, mapTypeControl: false, streetViewControl: false, fullscreenControl: true,
        styles: [
          { elementType: 'geometry', stylers: [{ color: '#e9eff3' }] },
          { elementType: 'labels.text.fill', stylers: [{ color: '#53697b' }] },
          { featureType: 'poi', stylers: [{ visibility: 'off' }] },
          { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#c7dce8' }] },
          { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#ffffff' }] },
        ],
      });
    }
    state.googleOverlays.forEach((overlay) => overlay.setMap(null));
    state.googleOverlays = [];
    const bounds = new google.maps.LatLngBounds();
    const info = new google.maps.InfoWindow();
    (data.zones || []).forEach((zone) => {
      const path = zone.path.map(([lat, lng]) => ({ lat, lng }));
      const poly = new google.maps.Polygon({ paths: path, strokeColor: zone.color, strokeOpacity: .9, strokeWeight: 2, fillColor: zone.color, fillOpacity: .12, map: state.googleMap });
      poly.addListener('click', (event) => { info.setContent(`<strong>${escapeHtml(zone.name)}</strong><br>${escapeHtml(zone.line2 || '')}`); info.setPosition(event.latLng); info.open(state.googleMap); });
      state.googleOverlays.push(poly);
      path.forEach((p) => bounds.extend(p));
      (zone.meters || []).forEach((meter) => {
        const marker = new google.maps.Marker({ map: state.googleMap, position: { lat: meter.pos[0], lng: meter.pos[1] }, title: meter.name, icon: { path: google.maps.SymbolPath.CIRCLE, scale: 6, fillColor: meter.color, fillOpacity: 1, strokeColor: '#fff', strokeWeight: 2 } });
        marker.addListener('click', () => { selectMeter(meter.name); const d = meter.detail || {}; info.setContent(`<strong>${escapeHtml(meter.name)}</strong><br>Flow ${fmt(d.flow, 2)} L/min · ${fmt(d.volume, 2)} L<br>Sequence ${d.seq || '—'} · ${escapeHtml(d.security || 'Verified')}`); info.open(state.googleMap, marker); });
        state.googleOverlays.push(marker); bounds.extend(marker.getPosition());
      });
    });
    if (data.live_marker) {
      const live = data.live_marker;
      const marker = new google.maps.Marker({ map: state.googleMap, position: { lat: live.pos[0], lng: live.pos[1] }, title: 'LIVE-01 gateway', icon: { path: google.maps.SymbolPath.BACKWARD_CLOSED_ARROW, scale: 6, fillColor: live.blocked > 0 ? '#c63838' : '#173d5b', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 2 } });
      marker.addListener('click', () => selectMeter('LIVE-01'));
      state.googleOverlays.push(marker); bounds.extend(marker.getPosition());
    }
    if (!bounds.isEmpty()) state.googleMap.fitBounds(bounds, 30);
    $('map-mode-note').textContent = 'Google Maps JavaScript API · illustrative demo geometry';
  }

  async function refreshAll(silent = false) {
    // Never stack a second polling cycle while a slow request from the previous
    // cycle is still running. This keeps the dashboard responsive on laptops.
    if (!state.token || state.refreshInFlight) return;
    state.refreshInFlight = true;
    try {
      await loadDashboard(silent);
      if (state.currentView === 'intelligence') await loadIntelligence();
      if (state.currentView === 'security' && state.user?.role === 'admin') await loadSecurity();
      if (state.currentView === 'billing') await loadBilling();
      if (state.currentView === 'system' && state.user?.role === 'admin') await loadSystem();
    } catch (error) {
      setDataHealth(false, `Dashboard data could not load · ${error.message}`);
      if (!silent) toast(error.message, 'error');
    } finally {
      state.refreshInFlight = false;
    }
  }

  function queryFilters() {
    const params = new URLSearchParams({
      scenario: $('filter-scenario').value || 'Normal',
      zone: $('filter-zone').value || 'all', ward: $('filter-ward').value || 'all',
      street: $('filter-street').value || 'all', meter_id: $('filter-meter').value.trim(),
      status: $('filter-status').value || 'all',
    });
    return params.toString();
  }

  async function loadDashboard(silent = false) {
    const data = await api(`/api/dashboard?${queryFilters()}`);
    state.dashboard = data;
    renderFilters(data.filters);
    renderKpis(data);
    // The meter registry and status must remain usable even if a map tile or marker fails.
    renderMeterTable(data.meters || []);
    renderGlobalAlerts(data);
    updateHeader(data.live, data.stats.rejected);
    setDataHealth(true, `API connected · ${data.meters.length} meter records · ${data.live.online ? 'device connected' : 'waiting for device packet'}`);
    try { renderMap(data); }
    catch (mapError) {
      console.error('Map rendering failed; switching to coordinate fallback:', mapError);
      showMapFallback(mapError.message || 'Map rendering failed.');
    }
    if (!state.selectedMeter || !data.all_meters.some((m) => m.meter_id === state.selectedMeter) && state.selectedMeter !== 'LIVE-01') {
      const first = data.live.latest ? 'LIVE-01' : (data.meters[0]?.meter_id || 'M-001');
      state.selectedMeter = first;
      renderInspectorFromData(first);
      if (first) loadHistory(first);
    }
    if (!silent && state.currentView === 'telemetry') {
      // Keep current selected meter inspector while applying filters.
      if (state.selectedMeter && state.selectedMeter !== 'LIVE-01') renderInspectorFromData(state.selectedMeter);
    }
  }

  function renderFilters(filters) {
    fillSelect($('filter-scenario'), filters.scenarios, 'Normal replay', $('filter-scenario').value || 'Normal');
    fillSelect($('filter-zone'), filters.zones, 'All zones', $('filter-zone').value);
    fillSelect($('filter-ward'), filters.wards, 'All wards', $('filter-ward').value);
    fillSelect($('filter-street'), filters.streets, 'All streets', $('filter-street').value);
  }

  function fillSelect(select, values, allLabel, selected) {
    if (!values || !select) return;
    const wanted = selected || 'all';
    select.innerHTML = values.map((value) => {
      const v = value === 'all' ? 'all' : value;
      const label = v === 'all' ? allLabel : (select.id === 'filter-scenario' ? `Demo: ${v}` : v);
      return `<option value="${escapeHtml(v)}">${escapeHtml(label)}</option>`;
    }).join('');
    if ([...select.options].some((o) => o.value === wanted)) select.value = wanted;
  }

  function renderKpis(data) {
    const stats = data.stats;
    $('kpi-meters').textContent = stats.network_meters;
    $('kpi-visible').textContent = `${stats.visible_meters} visible in current filter`;
    $('kpi-verified').textContent = stats.network_meters - stats.anomaly_meters;
    $('kpi-anomalies').textContent = stats.anomaly_meters;
    $('kpi-rejected').textContent = stats.rejected;
  }

  function renderGlobalAlerts(data) {
    const live = data.live;
    if (data.stats.rejected > 0 && state.currentView === 'telemetry') {
      $('global-alert').classList.remove('hidden');
      const gatewayReason = live.bridge.last_reason || 'A rejected packet was recorded';
      $('global-alert-title').textContent = 'Security alert · suspicious packet activity detected';
      $('global-alert-text').textContent = `${gatewayReason}. Rejected packets are blocked before entering accepted meter records.`;
      $('global-alert-count').textContent = `${data.stats.rejected} REJECTED`;
    } else {
      $('global-alert').classList.add('hidden');
    }
  }

  function updateHeader(live, totalRejected = live.rejected) {
    const online = live.online;
    const modeLabel = live.mode === 'Simulated' ? 'Simulated' : live.mode === 'Test Feed' ? 'Test Feed' : 'HTTP Live';
    $('feed-mode').textContent = online ? `${modeLabel} · Connected` : `${modeLabel} · Waiting for device`;
    $('sidebar-device').textContent = online ? 'LIVE-01 connected' : (live.mode === 'Simulated' ? 'Simulation running' : 'Gateway waiting');
    $('sidebar-last-packet').textContent = live.age_seconds == null ? 'Waiting for first packet' : `Last packet ${Math.round(live.age_seconds)}s ago`;
    $('sidebar-led').classList.toggle('offline', !online);
    $('feed-dot').classList.toggle('offline', !online);
    $('nav-rejected').textContent = totalRejected;
    $('nav-rejected').classList.toggle('hidden', !totalRejected);
    if (totalRejected > 0) $('nav-rejected').classList.remove('hidden');
  }

  function renderMeterTable(meters) {
    $('table-row-count').textContent = `${meters.length} device${meters.length === 1 ? '' : 's'}`;
    $('meter-table-body').innerHTML = meters.length ? meters.map((m) => `
      <tr class="clickable" data-meter="${escapeHtml(m.meter_id)}">
        <td><span class="meter-id">${escapeHtml(m.meter_id)}</span></td>
        <td>${escapeHtml(m.zone)} · ${escapeHtml(m.ward)}</td>
        <td>${escapeHtml(m.street)}</td><td>${fmt(m.flow_lpm, 2)}</td><td>${fmt(m.volume_l, 2)}</td>
        <td><span class="security-chip">✓ ${escapeHtml(m.security)}</span></td><td>${rupees(m.bill_inr)}</td>
        <td><span class="status-chip ${m.status_level}">${m.status_level === 'green' ? 'Verified' : m.status_level === 'amber' ? 'Review' : 'Anomaly flagged'}</span></td>
      </tr>`).join('') : '<tr><td class="table-empty" colspan="8">No meters match the selected filters.</td></tr>';
    document.querySelectorAll('#meter-table-body tr[data-meter]').forEach((tr) => tr.addEventListener('click', () => selectMeter(tr.dataset.meter)));
  }

  function renderInspectorFromData(meterId) {
    const data = state.dashboard;
    if (!data) return;
    if (meterId === 'LIVE-01' && data.live_marker) {
      const live = data.live_marker;
      showInspector({ meter_id: 'LIVE-01', zone: 'Live gateway', ward: 'ESP32', street: 'HTTP receiver', flow_lpm: live.flow, volume_l: live.volume, seq: live.seq, security: live.security, status: live.state === 'healthy' ? 'Connected' : 'Offline', status_level: live.state === 'healthy' ? 'green' : 'amber', bill_inr: live.bill, pressure_bar: null });
      return;
    }
    const meter = data.all_meters.find((m) => m.meter_id === meterId) || data.meters.find((m) => m.meter_id === meterId);
    if (meter) showInspector(meter);
  }

  function showInspector(meter) {
    const level = meter.status_level || (meter.status === 'Connected' ? 'green' : 'amber');
    $('meter-inspector').classList.remove('inspector-empty');
    $('meter-inspector').innerHTML = `
      <div class="inspector-body"><div class="inspector-name"><div><strong>${escapeHtml(meter.meter_id)}</strong><div class="inspector-zone">${escapeHtml(meter.zone)} · ${escapeHtml(meter.ward)}</div></div><span class="status-chip ${level}">${escapeHtml(meter.status || 'Verified')}</span></div>
      <div class="inspector-metrics"><div class="inspector-metric"><span>LIVE FLOW</span><strong>${fmt(meter.flow_lpm, 2)} <small>L/min</small></strong></div><div class="inspector-metric"><span>CUMULATIVE VOLUME</span><strong>${fmt(meter.volume_l, 2)} <small>L</small></strong></div></div>
      <div class="inspector-detail"><span>Last sequence no.</span><strong>${meter.seq ?? '—'}</strong></div><div class="inspector-detail"><span>Signature / security</span><strong>${escapeHtml(meter.security || 'Verified')}</strong></div><div class="inspector-detail"><span>Pressure</span><strong>${meter.pressure_bar == null ? '—' : `${fmt(meter.pressure_bar, 2)} bar`}</strong></div><div class="inspector-detail"><span>Estimated bill</span><strong>${rupees(meter.bill_inr)}</strong></div>
      <div class="inspector-actions"><button id="inspect-chart" class="btn btn-soft btn-small">View charts</button><button id="inspect-anomaly" class="btn btn-outline btn-small">Anomaly breakdown</button></div></div>`;
    $('inspect-chart').addEventListener('click', () => { document.querySelector('.chart-grid').scrollIntoView({ behavior: 'smooth', block: 'center' }); loadHistory(meter.meter_id); });
    $('inspect-anomaly').addEventListener('click', () => { state.pendingAnomalyMeter = meter.meter_id; switchView('security'); });
  }

  async function selectMeter(meterId) {
    state.selectedMeter = meterId;
    renderInspectorFromData(meterId);
    await loadHistory(meterId);
  }

  async function loadHistory(meterId) {
    try {
      const scenario = $('filter-scenario').value || 'Normal';
      const data = await api(`/api/history?meter_id=${encodeURIComponent(meterId)}&points=48&scenario=${encodeURIComponent(scenario)}`);
      $('flow-chart-source').textContent = `${data.source} · L/min`;
      drawChart('flow-chart', 'flowChart', data.labels, data.flow, 'Flow · L/min', '#168b70', false);
      drawChart('volume-chart', 'volumeChart', data.labels, data.volume, 'Cumulative · L', '#3579a8', true);
    } catch (error) { if (state.currentView === 'telemetry') toast(error.message, 'error'); }
  }

  function drawChart(canvasId, property, labels, values, label, color, fill) {
    const canvas = $(canvasId);
    if (!canvas) return;
    state.chartCache[property] = { canvasId, labels: labels || [], values: values || [], label, color, fill };
    if (canvasId === 'flow-chart' || canvasId === 'volume-chart' || canvasId === 'matrix-profile-chart') {
      drawV14Chart(canvas, labels || [], values || [], label);
      return;
    }
    if (window.Chart) {
      if (state[property]) state[property].destroy();
      state[property] = new Chart(canvas, {
        type: 'line',
        data: { labels, datasets: [{ label, data: values, borderColor: color, backgroundColor: fill ? 'rgba(53,121,168,.11)' : 'rgba(22,139,112,.08)', fill, tension: .34, borderWidth: 2, pointRadius: 0, pointHoverRadius: 4 }] },
        options: { responsive: true, maintainAspectRatio: false, interaction: { intersect: false, mode: 'index' },
          plugins: { legend: { display: false }, tooltip: { backgroundColor: '#173d5b', padding: 10, titleFont: { size: 10 }, bodyFont: { size: 10 } } },
          scales: { x: { grid: { display: false }, ticks: { maxTicksLimit: 6, color: '#90a0ae', font: { size: 8 } }, border: { display: false } },
            y: { beginAtZero: true, grid: { color: '#edf1f4' }, ticks: { color: '#90a0ae', font: { size: 8 }, maxTicksLimit: 5 }, border: { display: false } } },
        },
      });
      return;
    }
    // Dependency-free canvas fallback: charts still render if a public CDN is blocked/offline.
    drawCanvasChart(canvas, labels || [], values || [], label, color, fill);
  }


  function drawV14Chart(canvas, labels, values, label) {
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(280, Math.floor(rect.width || canvas.parentElement.clientWidth || 500));
    const height = Math.max(160, Math.floor(rect.height || 220));
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const pad = { left: 43, right: 14, top: 18, bottom: 28 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;
    const nums = values.map(Number).filter(Number.isFinite);
    const valid = nums.length > 0;
    const max = valid ? Math.max(1, ...nums) * 1.12 : 1;

    ctx.font = '9px DM Sans, sans-serif';
    ctx.fillStyle = '#a49aa8';
    ctx.textAlign = 'right';
    for (let i = 0; i <= 4; i++) {
      const y = pad.top + plotH * i / 4;
      ctx.strokeStyle = canvas.id === 'matrix-profile-chart' ? 'rgba(255,255,255,.10)' : 'rgba(30,20,35,.09)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(width - pad.right, y);
      ctx.stroke();
      if (valid) {
        const value = max * (1 - i / 4);
        ctx.fillStyle = canvas.id === 'matrix-profile-chart' ? 'rgba(255,255,255,.42)' : '#a49aa8';
        ctx.fillText(value >= 100 ? Math.round(value).toString() : value.toFixed(1), pad.left - 8, y + 3);
      }
    }
    if (!valid) {
      ctx.textAlign = 'center';
      ctx.fillStyle = canvas.id === 'matrix-profile-chart' ? 'rgba(255,255,255,.52)' : '#9a909d';
      ctx.font = '11px DM Sans, sans-serif';
      ctx.fillText('Waiting for enough readings', width / 2, height / 2);
      return;
    }

    const count = nums.length;
    const points = nums.map((v, i) => ({
      x: pad.left + (count < 2 ? plotW / 2 : plotW * i / (count - 1)),
      y: pad.top + plotH - (v / max) * plotH,
      v
    }));

    if (canvas.id === 'flow-chart') {
      // Vertical signal bars: a distinct pulse/rhythm view rather than another line plot.
      const slot = plotW / count;
      const barW = Math.max(2, slot * .62);
      const baseY = pad.top + plotH;
      points.forEach((p, i) => {
        const h = Math.max(2, baseY - p.y);
        const x = p.x - barW / 2;
        const gradient = ctx.createLinearGradient(0, p.y, 0, baseY);
        const isRecent = i >= count - 6;
        gradient.addColorStop(0, isRecent ? '#ef4259' : '#f24b9b');
        gradient.addColorStop(1, isRecent ? 'rgba(239,66,79,.13)' : 'rgba(242,75,155,.10)');
        ctx.fillStyle = gradient;
        const r = Math.min(barW / 2, 5);
        ctx.beginPath();
        ctx.moveTo(x + r, p.y);
        ctx.arcTo(x + barW, p.y, x + barW, p.y + r, r);
        ctx.lineTo(x + barW, baseY);
        ctx.lineTo(x, baseY);
        ctx.lineTo(x, p.y + r);
        ctx.arcTo(x, p.y, x + r, p.y, r);
        ctx.closePath();
        ctx.fill();
        if (isRecent) {
          ctx.fillStyle = '#ef4259';
          ctx.beginPath();
          ctx.arc(p.x, p.y - 4, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      ctx.strokeStyle = '#d9cdd9';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.left, baseY + .5);
      ctx.lineTo(width - pad.right, baseY + .5);
      ctx.stroke();
    } else if (canvas.id === 'volume-chart') {
      // Smooth cumulative area with a purple-to-pink bloom.
      const gradient = ctx.createLinearGradient(0, pad.top, 0, pad.top + plotH);
      gradient.addColorStop(0, 'rgba(129,84,223,.32)');
      gradient.addColorStop(.65, 'rgba(242,75,155,.13)');
      gradient.addColorStop(1, 'rgba(129,84,223,0)');
      ctx.beginPath();
      points.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.x, p.y);
        else {
          const prev = points[i - 1];
          const mid = (prev.x + p.x) / 2;
          ctx.bezierCurveTo(mid, prev.y, mid, p.y, p.x, p.y);
        }
      });
      ctx.lineTo(points[points.length - 1].x, pad.top + plotH);
      ctx.lineTo(points[0].x, pad.top + plotH);
      ctx.closePath();
      ctx.fillStyle = gradient;
      ctx.fill();
      ctx.beginPath();
      points.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.x, p.y);
        else {
          const prev = points[i - 1];
          const mid = (prev.x + p.x) / 2;
          ctx.bezierCurveTo(mid, prev.y, mid, p.y, p.x, p.y);
        }
      });
      ctx.strokeStyle = '#8052d8';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
      const last = points[points.length - 1];
      ctx.fillStyle = '#f24b9b';
      ctx.beginPath();
      ctx.arc(last.x, last.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      // Matrix Profile: a discord field rendered as high-contrast vertical spikes.
      const slot = plotW / count;
      const barW = Math.max(2, slot * .68);
      const sorted = [...nums].sort((a, b) => a - b);
      const q = sorted[Math.floor((sorted.length - 1) * .92)] || max;
      points.forEach((p, i) => {
        const h = Math.max(2, pad.top + plotH - p.y);
        const unusual = p.v >= q;
        const x = p.x - barW / 2;
        const g = ctx.createLinearGradient(0, p.y, 0, pad.top + plotH);
        g.addColorStop(0, unusual ? '#ff5d96' : '#9d7aee');
        g.addColorStop(1, unusual ? 'rgba(239,66,79,.08)' : 'rgba(129,84,223,.10)');
        ctx.fillStyle = g;
        ctx.fillRect(x, p.y, barW, h);
        if (unusual) {
          ctx.fillStyle = '#ff82b7';
          ctx.beginPath();
          ctx.arc(p.x, p.y - 3, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    }

    ctx.textAlign = 'center';
    ctx.font = '8px DM Sans, sans-serif';
    ctx.fillStyle = canvas.id === 'matrix-profile-chart' ? 'rgba(255,255,255,.42)' : '#a49aa8';
    const ticks = Math.min(5, labels.length);
    for (let i = 0; i < ticks; i++) {
      const index = Math.round((labels.length - 1) * (ticks === 1 ? 0 : i / (ticks - 1)));
      const x = pad.left + (labels.length < 2 ? plotW / 2 : plotW * index / (labels.length - 1));
      ctx.fillText(String(labels[index] || '').slice(-8), x, height - 7);
    }
    ctx.textAlign = 'left';
    ctx.font = '800 8px DM Sans, sans-serif';
    ctx.fillStyle = canvas.id === 'matrix-profile-chart' ? 'rgba(255,255,255,.55)' : '#9c929f';
    const tag = canvas.id === 'flow-chart' ? 'FLOW PULSE / 48 SAMPLES' : canvas.id === 'volume-chart' ? 'CUMULATIVE VOLUME' : 'SUBSEQUENCE DISTANCE';
    ctx.fillText(tag, pad.left, 10);
  }

  function drawCanvasChart(canvas, labels, values, label, color, fill) {
    const box = canvas.getBoundingClientRect();
    const width = Math.max(280, Math.floor(box.width || canvas.parentElement.clientWidth || 500));
    const height = Math.max(160, Math.floor(box.height || 210));
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    canvas.width = Math.floor(width * dpr); canvas.height = Math.floor(height * dpr);
    const ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const left = 48, right = 14, top = 13, bottom = 29;
    const plotW = width - left - right, plotH = height - top - bottom;
    const numeric = values.map((v) => Number(v)).filter((v) => Number.isFinite(v));
    ctx.font = '10px Arial'; ctx.fillStyle = '#93a1ad'; ctx.textAlign = 'center';
    if (!numeric.length) {
      ctx.textAlign = 'center'; ctx.fillStyle = '#94a2ae';
      ctx.fillText(state.language === 'kn' ? 'ನೇರ ಸಾಧನದ ದತ್ತಾಂಶಕ್ಕಾಗಿ ಕಾಯಲಾಗುತ್ತಿದೆ' : 'Waiting for device readings', width / 2, height / 2);
      return;
    }
    const min = 0, max = Math.max(1, ...numeric) * 1.12;
    ctx.strokeStyle = '#edf1f4'; ctx.lineWidth = 1; ctx.fillStyle = '#93a1ad'; ctx.textAlign = 'right';
    for (let i = 0; i <= 4; i++) {
      const y = top + (plotH * i / 4); const tick = max * (1 - i / 4);
      ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(width - right, y); ctx.stroke();
      ctx.fillText(tick >= 100 ? Math.round(tick).toString() : tick.toFixed(1), left - 8, y + 3);
    }
    const points = numeric.map((v, i) => ({ x: left + (numeric.length < 2 ? plotW / 2 : plotW * i / (numeric.length - 1)), y: top + plotH - ((v - min) / (max - min)) * plotH }));
    if (fill) {
      ctx.beginPath(); points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
      ctx.lineTo(points[points.length - 1].x, top + plotH); ctx.lineTo(points[0].x, top + plotH); ctx.closePath();
      ctx.fillStyle = color === '#3579a8' ? 'rgba(53,121,168,.12)' : 'rgba(22,139,112,.10)'; ctx.fill();
    }
    ctx.beginPath(); points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.strokeStyle = color; ctx.lineWidth = 2.3; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
    ctx.fillStyle = '#93a1ad'; ctx.textAlign = 'center';
    const tickCount = Math.min(5, labels.length);
    for (let i = 0; i < tickCount; i++) {
      const index = Math.round((labels.length - 1) * (tickCount === 1 ? 0 : i / (tickCount - 1)));
      const x = left + (labels.length < 2 ? plotW / 2 : plotW * index / (labels.length - 1));
      ctx.fillText(String(labels[index] || '').slice(-8), x, height - 8);
    }
  }

  function setDataHealth(ok, message) {
    const box = $('data-health');
    if (!box) return;
    box.classList.remove('hidden');
    box.classList.toggle('warning', !ok);
    $('data-health-text').textContent = message;
  }

  async function loadIntelligence() {
    const [benchmark, live, matrix] = await Promise.all([
      api('/api/intelligence/benchmark'),
      api('/api/intelligence/live-flow'),
      api('/api/intelligence/matrix-profile'),
    ]);
    const dataset = benchmark.dataset || {};
    const split = benchmark.split || {};
    $('intel-dataset-subtitle').textContent = `${Number(dataset.rows_original || 0).toLocaleString('en-IN')} source rows · ${Number(dataset.features?.length || 0)} hydraulic features · ${(Number(dataset.leak_fraction_after_deduplication || 0) * 100).toFixed(2)}% leak class after deduplication`;
    $('intel-dataset-facts').innerHTML = `
      <div><strong>${Number(dataset.rows_after_feature_deduplication || 0).toLocaleString('en-IN')}</strong><span>unique feature rows</span></div>
      <div><strong>${Number(dataset.duplicate_feature_rows_removed || 0).toLocaleString('en-IN')}</strong><span>duplicate rows removed</span></div>
      <div><strong>${Number(split.train_rows || 0).toLocaleString('en-IN')}</strong><span>train partition</span></div>
      <div><strong>${Number(split.test_rows || 0).toLocaleString('en-IN')}</strong><span>held-out test partition</span></div>`;
    $('intel-model-body').innerHTML = (benchmark.models || []).map((row) => `
      <tr><td><span class="meter-id">${escapeHtml(row.model.replaceAll('_', ' '))}</span></td><td>${(Number(row.precision) * 100).toFixed(1)}%</td><td>${(Number(row.recall) * 100).toFixed(1)}%</td><td><strong>${(Number(row.f1) * 100).toFixed(1)}%</strong></td><td>${(Number(row.pr_auc) * 100).toFixed(1)}%</td><td>${(Number(row.false_positive_rate) * 100).toFixed(2)}%</td></tr>`).join('') || '<tr><td class="table-empty" colspan="6">No trained benchmark metrics found.</td></tr>';
    const stress = benchmark.block_order_stress_test?.models || [];
    const rfStress = stress.find((row) => row.model === 'random_forest');
    const xgbStress = stress.find((row) => row.model === 'xgboost');
    const stressNote = rfStress && xgbStress ? ` Block-order stress F1: Random Forest ${(Number(rfStress.f1) * 100).toFixed(1)}%, XGBoost ${(Number(xgbStress.f1) * 100).toFixed(1)}%.` : '';
    $('intel-benchmark-warning').textContent = `Stratified benchmark metrics use a held-out sample. No timestamp or network ID exists in the source; results may not generalize to unseen networks.${stressNote}`;

    const badge = $('intel-live-badge');
    badge.textContent = live.state === 'flow_deviation' ? 'DEVIATION' : live.state === 'monitoring' ? 'MONITORING' : 'WARMING UP';
    badge.className = `badge ${live.state === 'flow_deviation' ? 'badge-amber' : live.state === 'monitoring' ? 'badge-green' : 'badge-neutral'}`;
    $('intel-latest-flow').textContent = live.latest_flow_lpm == null ? '—' : fmt(live.latest_flow_lpm, 2);
    $('intel-baseline-flow').textContent = live.baseline_flow_lpm == null ? '—' : `${fmt(live.baseline_flow_lpm, 2)} L/min`;
    $('intel-ewma-flow').textContent = live.ewma_flow_lpm == null ? '—' : fmt(live.ewma_flow_lpm, 2);
    $('intel-cusum-positive').textContent = live.cusum_positive == null ? '—' : fmt(live.cusum_positive, 3);
    $('intel-cusum-negative').textContent = live.cusum_negative == null ? '—' : fmt(live.cusum_negative, 3);
    $('intel-reading-count').textContent = `${live.sample_count || 0} (${live.active_sample_count || 0} active)`;
    $('intel-monitor-state').textContent = String(live.state || 'waiting').replaceAll('_', ' ');
    $('intel-live-message').textContent = live.message || 'Waiting for authenticated meter readings.';

    const matrixBadge = $('intel-matrix-badge');
    matrixBadge.textContent = matrix.state === 'discord_candidate' ? 'DISCORD CANDIDATE' : matrix.ready ? 'PROFILE READY' : 'COLLECTING';
    matrixBadge.className = `badge ${matrix.state === 'discord_candidate' ? 'badge-amber' : matrix.ready ? 'badge-green' : 'badge-neutral'}`;
    $('intel-matrix-message').textContent = matrix.message || 'Waiting for matrix profile data.';
    $('intel-discord-score').textContent = matrix.discord_score == null ? '—' : fmt(matrix.discord_score, 3);
    $('intel-discord-index').textContent = matrix.discord_start_index == null ? '—' : `${matrix.discord_start_index} – ${matrix.discord_end_index}`;
    $('intel-matrix-backend').textContent = matrix.backend || '—';
    if (matrix.ready && Array.isArray(matrix.profile)) {
      drawChart('matrix-profile-chart', 'matrixProfileChart', matrix.profile.map((_, i) => `S${i + 1}`), matrix.profile, 'Matrix Profile distance', '#3579a8', false);
    } else {
      drawChart('matrix-profile-chart', 'matrixProfileChart', [], [], 'Matrix Profile distance', '#3579a8', false);
    }
  }

  async function loadSecurity() {
    const scenario = $('filter-scenario').value || 'Normal';
    const data = await api(`/api/security?scenario=${encodeURIComponent(scenario)}`);
    $('security-rejected').textContent = data.rejected_count;
    $('security-rejected-kpi').textContent = data.rejected_count;
    $('security-accepted').textContent = data.accepted_count;
    $('security-gateway').textContent = data.accepted_count || data.rejected_count ? 'ACTIVE' : 'READY';
    $('forensics-body').innerHTML = data.forensics.length ? data.forensics.map((r) => `
      <tr><td>${escapeHtml(r.timestamp)}</td><td><span class="status-chip red">${escapeHtml(r.attack_type)}</span></td><td><span class="meter-id">${escapeHtml(r.meter_id)}</span></td><td>${escapeHtml(r.sequence)}</td><td>${escapeHtml(r.reason)}</td><td><span class="badge badge-red">REJECTED</span></td></tr>`).join('') : '<tr><td class="table-empty" colspan="6">No rejected packets in this session. Run a demo attack to test the gateway.</td></tr>';
    const hasRejected = data.rejected_count > 0;
    $('security-alert').classList.toggle('hidden', !hasRejected);
    $('security-alert-copy').textContent = data.latest_rejection ? `${data.latest_rejection.attack_type} · ${data.latest_rejection.reason} · ${data.latest_rejection.meter_id}` : 'A packet was rejected.';
    $('security-hero-title').textContent = hasRejected ? 'Attack attempt detected and blocked' : 'Device security is active';
    $('security-hero-copy').textContent = hasRejected ? 'The gateway rejected suspicious messages. Rejected packets were not accepted into the meter records.' : 'Invalid signatures, replayed sequences and unknown meter identities are rejected before reaching the records.';
    const select = $('anomaly-meter-select');
    if (!select.options.length) {
      const meters = (state.dashboard?.all_meters || []).map((m) => `<option value="${m.meter_id}">${m.meter_id}</option>`).join('');
      select.innerHTML = `<option value="LIVE-01">LIVE-01</option>${meters}`;
      select.value = 'LIVE-01';
      select.addEventListener('change', () => loadAnomaly(select.value));
    }
    if (state.pendingAnomalyMeter) {
      select.value = state.pendingAnomalyMeter;
      loadAnomaly(state.pendingAnomalyMeter);
      state.pendingAnomalyMeter = null;
    } else if (!select.dataset.initialized) {
      select.value = 'LIVE-01';
      loadAnomaly('LIVE-01');
      select.dataset.initialized = '1';
    }
  }

  async function loadAnomaly(meterId) {
    try {
      const scenario = $('filter-scenario').value || 'Normal';
      const result = await api(`/api/anomaly/${encodeURIComponent(meterId)}?scenario=${encodeURIComponent(scenario)}`);
      const rules = (result.rules || []).map((r) => typeof r === 'string' ? r : `${r.type} · ${r.reason}`);
      const physics = result.physics || [];
      $('anomaly-breakdown').innerHTML = `
        <div class="breakdown-score"><span>Isolation Forest anomaly score</span><strong>${result.ml_score == null ? 'Not scored' : fmt(result.ml_score, 4)}</strong></div>
        <div class="breakdown-subtitle">RULE CHECKS</div>${rules.length ? rules.map((r) => `<div class="breakdown-item">${escapeHtml(r)}</div>`).join('') : '<div class="breakdown-item">No active rule alert for this meter at the selected replay point.</div>'}
        <div class="breakdown-subtitle">PHYSICS CROSS-CHECKS</div>${physics.map((r) => `<div class="breakdown-item">${escapeHtml(r)}</div>`).join('')}
        <div class="breakdown-subtitle">SECURITY STATUS</div><div class="breakdown-item">${escapeHtml(result.security || 'Verified')}</div>`;
    } catch (error) { $('anomaly-breakdown').textContent = error.message; }
  }

  async function loadBilling() {
    const scenario = $('filter-scenario').value || 'Normal';
    const data = await api(`/api/billing?scenario=${encodeURIComponent(scenario)}`);
    $('tariff-slabs').innerHTML = data.slabs.map((s) => `<div class="tariff-slab"><span>${escapeHtml(s.label)}</span><strong>₹${fmt(s.rate, 2)}<small>/kL</small></strong><small>${fmt(s.usage_kl, 3)} kL · ${rupees(s.amount)}</small></div>`).join('');
    $('fixed-charge').textContent = rupees(data.fixed_charge);
    $('live-bill').textContent = rupees(data.live_bill_inr);
    $('live-usage').textContent = `${fmt(data.live_usage_kl, 3)} kL`;
    $('nrw-supplied').textContent = `${fmt(data.nrw.supplied_l, 0)} L`;
    $('nrw-metered').textContent = `${fmt(data.nrw.metered_l, 0)} L`;
    $('nrw-gap').textContent = `${fmt(data.nrw.gap_l, 0)} L`;
    $('nrw-percent').textContent = `${fmt(data.nrw.gap_pct * 100, 1)}%`;
    $('held-count').textContent = `${data.held_count} ON HOLD`;
    $('billing-note').textContent = data.note;
    $('billing-table-body').innerHTML = data.rows.map((r) => `<tr><td><span class="meter-id">${escapeHtml(r.Meter)}</span></td><td>${escapeHtml(r.Zone)}</td><td>${fmt(r['30-day usage (kL)'], 2)} kL</td><td>${escapeHtml(r['Bill (Rs)'] || '—')}</td><td>${escapeHtml(r['Provisional (Rs)'] || '—')}</td><td>${escapeHtml(r.Status)}</td></tr>`).join('');
  }

  async function loadSystem() {
    const data = await api('/api/system');
    const age = data.last_packet_age_seconds;
    $('heartbeat-age').textContent = age == null ? '—' : `${Math.round(age)}s`;
    $('heartbeat-badge').textContent = age == null ? 'WAITING' : age < 12 ? 'HEALTHY' : 'STALE';
    $('heartbeat-badge').className = `badge ${age == null ? 'badge-neutral' : age < 12 ? 'badge-green' : 'badge-amber'}`;
    $('heartbeat-ring').classList.toggle('offline', age != null && age >= 12);
    $('receiver-mode').textContent = data.mode;
    $('receiver-port').textContent = data.port;
    $('system-accepted').textContent = data.accepted;
    $('system-rejected').textContent = data.rejected;
    if (data.hotspot_checklist) {
      $('quick-check-list').innerHTML = data.hotspot_checklist.map((text, i) => `<div class="check-item"><span>${String(i + 1).padStart(2, '0')}</span><div><strong>${['Hotspot band', 'Laptop IP in firmware', 'Windows Firewall', 'Power & connectivity'][i]}</strong><small>${escapeHtml(text)}</small></div></div>`).join('');
    }
  }

  async function downloadFile(url, filename) {
    const response = await fetch(url, { headers: { Authorization: `Bearer ${state.token}` } });
    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      throw new Error(result.detail || 'Export failed');
    }
    const blob = await response.blob();
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob); link.download = filename; link.click();
    URL.revokeObjectURL(link.href);
  }

  function switchView(view) {
    if (!viewMeta[view]) return;
    state.currentView = view;
    document.querySelectorAll('.nav-item').forEach((n) => n.classList.toggle('active', n.dataset.view === view));
    document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
    $(`view-${view}`).classList.add('active');
    const [eyebrow, title, description] = viewMeta[view];
    $('page-eyebrow').textContent = eyebrow; $('page-title').textContent = title; $('page-description').textContent = description;
    const pageHeading = document.querySelector('.page-heading');
    if (pageHeading) pageHeading.classList.toggle('hidden', view !== 'telemetry');
    $('filterbar').classList.toggle('hidden', view !== 'telemetry');
    $('global-alert').classList.toggle('hidden', view !== 'telemetry' || !state.dashboard?.live?.rejected);
    if (view === 'telemetry') { if (state.map) setTimeout(() => state.map.invalidateSize(), 150); if (state.selectedMeter) loadHistory(state.selectedMeter); }
    if (view === 'intelligence') loadIntelligence().catch((e) => toast(e.message, 'error'));
    if (view === 'security') loadSecurity().catch((e) => toast(e.message, 'error'));
    if (view === 'billing') loadBilling().catch((e) => toast(e.message, 'error'));
    if (view === 'system') loadSystem().catch((e) => toast(e.message, 'error'));
  }

  function bindEvents() {
    $('login-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      $('login-error').textContent = '';
      const method = document.querySelector('input[name="login-method"]:checked').value;
      try {
        const result = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ phone: $('login-phone').value.trim(), secret: $('login-secret').value, method }) });
        state.token = result.token; localStorage.setItem('jalsatya_token', state.token); showApp(result.user);
      } catch (error) { $('login-error').textContent = error.message; }
    });
    document.querySelectorAll('.nav-item').forEach((n) => n.addEventListener('click', () => switchView(n.dataset.view)));
    ['filter-scenario', 'filter-zone', 'filter-ward', 'filter-street', 'filter-status'].forEach((id) => $(id).addEventListener('change', () => loadDashboard().then(() => { if (state.currentView === 'security') loadSecurity(); if (state.currentView === 'billing') loadBilling(); }).catch((e) => toast(e.message, 'error'))));
    let searchTimer;
    $('filter-meter').addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(() => loadDashboard().catch((e) => toast(e.message, 'error')), 260); });
    $('clear-filters').addEventListener('click', () => {
      $('filter-scenario').value = 'Normal';
      ['filter-zone', 'filter-ward', 'filter-street', 'filter-status'].forEach((id) => { $(id).value = 'all'; });
      $('filter-meter').value = ''; loadDashboard().catch((e) => toast(e.message, 'error'));
    });
    $('logout-btn').addEventListener('click', () => logout(true));
    $('export-session').addEventListener('click', () => downloadFile('/api/export/session.csv', 'jalsatya_session_logs.csv').catch((e) => toast(e.message, 'error')));
    $('export-bills').addEventListener('click', () => { const scenario = $('filter-scenario').value || 'Normal'; downloadFile(`/api/export/bills.csv?scenario=${encodeURIComponent(scenario)}`, 'jalsatya_bills.csv').catch((e) => toast(e.message, 'error')); });
    document.querySelectorAll('[data-attack]').forEach((button) => button.addEventListener('click', async () => {
      button.disabled = true;
      try {
        const result = await api(`/api/attacks/${button.dataset.attack}`, { method: 'POST' });
        toast(`${button.dataset.attack.toUpperCase()} rejected: ${result.result.reason}`, 'success');
        await refreshAll(); await loadSecurity();
      } catch (error) { toast(error.message, 'error'); }
      finally { button.disabled = false; }
    }));
    $('reset-demo').addEventListener('click', async () => {
      if (!window.confirm('Clear accepted and rejected session logs? The anti-replay sequence guard will remain active.')) return;
      try { const result = await api('/api/demo/reset', { method: 'POST' }); toast(result.message, 'success'); await refreshAll(); await loadSecurity(); }
      catch (error) { toast(error.message, 'error'); }
    });
    $('calibration-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      try {
        const result = await api('/api/calibration', { method: 'POST', body: JSON.stringify({ known_litres: Number($('cal-litres').value), measured_pulses: Number($('cal-pulses').value) }) });
        $('calibration-result').classList.remove('hidden');
        $('calibration-result').innerHTML = `<strong>Suggested PULSES_PER_LITRE: ${fmt(result.suggested_pulses_per_litre, 2)}</strong><br>Difference from current ${fmt(result.current_pulses_per_litre, 0)}: ${fmt(result.difference_pct, 2)}%<br>${escapeHtml(result.note)}`;
      } catch (error) { toast(error.message, 'error'); }
    });
    $('voice-listen').addEventListener('click', startVoiceRecognition);
    $('voice-read').addEventListener('click', readStatusAloud);
    $('language-toggle').addEventListener('click', () => applyLanguage(state.language === 'en' ? 'kn' : 'en'));
    window.addEventListener('resize', () => {
      Object.values(state.chartCache).forEach((chart) => {
        if (!window.Chart) drawCanvasChart($(chart.canvasId), chart.labels, chart.values, chart.label, chart.color, chart.fill);
      });
      if (state.map) state.map.invalidateSize();
    });
  }

  async function logout(callApi = true) {
    if (callApi && state.token) api('/api/auth/logout', { method: 'POST' }).catch(() => {});
    state.token = ''; state.user = null; localStorage.removeItem('jalsatya_token');
    if (state.refreshTimer) clearInterval(state.refreshTimer);
    $('app-shell').classList.add('hidden'); $('login-screen').classList.remove('hidden');
  }

  function startVoiceRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) { toast('Speech recognition is not supported in this browser. Try Chrome or Edge.', 'error'); return; }
    const recognizer = new SpeechRecognition();
    recognizer.lang = state.language === 'kn' ? 'kn-IN' : 'en-IN'; recognizer.interimResults = false; recognizer.maxAlternatives = 1;
    $('voice-feedback').classList.remove('hidden'); $('voice-text').textContent = 'Listening… speak a portal command';
    $('voice-listen').disabled = true;
    recognizer.onresult = (event) => {
      const transcript = (event.results[0][0].transcript || '').trim();
      $('voice-text').textContent = `Heard: “${transcript}”`;
      handleVoiceCommand(transcript);
    };
    recognizer.onerror = (event) => { $('voice-text').textContent = `Microphone: ${event.error}`; };
    recognizer.onend = () => { $('voice-listen').disabled = false; setTimeout(() => $('voice-feedback').classList.add('hidden'), 4500); };
    try { recognizer.start(); } catch (error) { $('voice-listen').disabled = false; toast(error.message, 'error'); }
  }

  function handleVoiceCommand(raw) {
    const text = raw.toLowerCase();
    if (text.includes('security') || text.includes('attack') || text.includes('defense') || text.includes('ಭದ್ರತೆ') || text.includes('ದಾಳಿ')) switchView('security');
    else if (text.includes('billing') || text.includes('bill') || text.includes('revenue') || text.includes('ಬಿಲ್ಲಿಂಗ್') || text.includes('ಬಿಲ್')) switchView('billing');
    else if (text.includes('system') || text.includes('calibration') || text.includes('heartbeat') || text.includes('ವ್ಯವಸ್ಥೆ') || text.includes('ಮಾಪನಾಂಕ')) switchView('system');
    else if (text.includes('telemetry') || text.includes('map') || text.includes('meter') || text.includes('ನಕ್ಷೆ') || text.includes('ಮೀಟರ್') || text.includes('ಟೆಲಿಮೆಟ್ರಿ')) switchView('telemetry');
    else if (text.includes('clear filter') || text.includes('reset filter') || text.includes('ಫಿಲ್ಟರ್ ತೆರವು')) $('clear-filters').click();
    else if (text.includes('read status') || text.includes('dashboard status') || text.includes('ಸ್ಥಿತಿ ಓದಿ')) readStatusAloud();
    else { $('voice-text').textContent += state.language === 'kn' ? ' · “ಭದ್ರತೆ ತೆರೆಯಿರಿ”, “ಬಿಲ್ಲಿಂಗ್ ತೋರಿಸಿ”, “ನಕ್ಷೆ ತೆರೆಯಿರಿ” ಎಂದು ಹೇಳಿ.' : ' · Try “open security”, “show billing”, “open telemetry”, or “open system”.'; }
  }

  function readStatusAloud() {
    if (!('speechSynthesis' in window)) { toast('Speech playback is unavailable in this browser.', 'error'); return; }
    const stats = state.dashboard?.stats || {};
    const live = state.dashboard?.live || {};
    const message = state.language === 'kn'
      ? `ಜಲಸತ್ಯ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ಸ್ಥಿತಿ. ಐದು ವಲಯಗಳಲ್ಲಿ ${stats.network_meters || 50} ಮಾದರಿ ಮೀಟರ್‌ಗಳಿವೆ. ${stats.anomaly_meters || 0} ಮೀಟರ್‌ಗಳಲ್ಲಿ ಅಸಾಮಾನ್ಯತೆ ಗುರುತಿಸಲಾಗಿದೆ. ${live.rejected || 0} ಪ್ಯಾಕೆಟ್‌ಗಳನ್ನು ತಿರಸ್ಕರಿಸಲಾಗಿದೆ. ನೇರ ಸಾಧನ ${live.online ? 'ಸಂಪರ್ಕಗೊಂಡಿದೆ' : 'ಮೊದಲ ಪ್ಯಾಕೆಟ್‌ಗಾಗಿ ಕಾಯುತ್ತಿದೆ'}.`
      : `JalSatya dashboard status. ${stats.network_meters || 50} demo meters across five zones. ${stats.anomaly_meters || 0} meters flagged for review. ${live.rejected || 0} rejected packets. The live device is ${live.online ? 'connected' : 'waiting for a packet'}.`;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(message); utterance.lang = state.language === 'kn' ? 'kn-IN' : 'en-IN'; utterance.rate = 1;
    window.speechSynthesis.speak(utterance);
    $('voice-feedback').classList.remove('hidden'); $('voice-text').textContent = 'Reading dashboard summary aloud';
  }

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  }

  async function bootstrap() {
    bindEvents();
    setupTranslations();
    if (!state.token) return;
    try {
      const result = await api('/api/auth/me');
      showApp(result.user);
    } catch (_) { logout(false); }
  }

  bootstrap();
})();
