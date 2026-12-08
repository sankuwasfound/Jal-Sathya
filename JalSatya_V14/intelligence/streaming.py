from __future__ import annotations

import math

import numpy as np
import pandas as pd


def monitor_live_flow(frame: pd.DataFrame, baseline_samples: int = 30, alpha: float = 0.2) -> dict:
    if frame is None or frame.empty or "flow_lpm" not in frame.columns:
        return {"state": "waiting", "ready": False, "anomaly": False, "message": "Waiting for authenticated meter readings.", "sample_count": 0}

    values = pd.to_numeric(frame["flow_lpm"], errors="coerce").to_numpy(dtype=float)
    values = values[np.isfinite(values)]
    if not len(values):
        return {"state": "waiting", "ready": False, "anomaly": False, "message": "No usable flow readings are available.", "sample_count": 0}

    active = values[values > 0.05]
    required = max(10, int(baseline_samples))
    if len(active) < required + 5:
        return {
            "state": "warming_up",
            "ready": False,
            "anomaly": False,
            "message": f"Collecting active-flow baseline: {len(active)} / {required + 5} active readings.",
            "sample_count": int(len(values)),
            "active_sample_count": int(len(active)),
            "latest_flow_lpm": round(float(values[-1]), 3),
        }

    baseline_window = active[:required]
    baseline = float(np.median(baseline_window))
    mad = float(np.median(np.abs(baseline_window - baseline)))
    sigma = max(1.4826 * mad, abs(baseline) * 0.04, 0.05)
    k = 0.5 * sigma
    h = 6.0 * sigma
    ewma_limit = 2.5 * sigma
    positive_cusum = 0.0
    negative_cusum = 0.0
    ewma = baseline
    events = []
    latest_metrics = None

    for index, value in enumerate(active[required:], start=required):
        delta = float(value - baseline)
        positive_cusum = max(0.0, positive_cusum + delta - k)
        negative_cusum = max(0.0, negative_cusum - delta - k)
        ewma = alpha * float(value) + (1.0 - alpha) * ewma
        high = positive_cusum > h or negative_cusum > h
        smooth = abs(ewma - baseline) > ewma_limit
        if high or smooth:
            events.append({
                "active_reading_index": int(index),
                "flow_lpm": round(float(value), 3),
                "ewma_lpm": round(float(ewma), 3),
                "positive_cusum": round(float(positive_cusum), 3),
                "negative_cusum": round(float(negative_cusum), 3),
                "trigger": "CUSUM" if high else "EWMA",
            })
        latest_metrics = {
            "positive_cusum": float(positive_cusum),
            "negative_cusum": float(negative_cusum),
            "ewma": float(ewma),
        }

    latest = float(values[-1])
    anomaly = bool(events and events[-1]["active_reading_index"] >= len(active) - 5)
    state = "flow_deviation" if anomaly else "monitoring"
    message = (
        "A sustained flow deviation crossed the statistical monitor threshold. This is a flow anomaly candidate, not a confirmed pipe leak."
        if anomaly else "No current sustained flow deviation is flagged by CUSUM or EWMA."
    )
    return {
        "state": state,
        "ready": True,
        "anomaly": anomaly,
        "message": message,
        "sample_count": int(len(values)),
        "active_sample_count": int(len(active)),
        "baseline_active_samples": int(required),
        "baseline_flow_lpm": round(baseline, 3),
        "robust_sigma_lpm": round(sigma, 3),
        "latest_flow_lpm": round(latest, 3),
        "ewma_flow_lpm": round(float(latest_metrics["ewma"]), 3) if latest_metrics else None,
        "cusum_positive": round(float(latest_metrics["positive_cusum"]), 3) if latest_metrics else None,
        "cusum_negative": round(float(latest_metrics["negative_cusum"]), 3) if latest_metrics else None,
        "cusum_threshold": round(h, 3),
        "ewma_deviation_limit": round(ewma_limit, 3),
        "recent_events": events[-10:],
        "method": "Two-sided CUSUM + EWMA on active flow readings; zero-flow periods are not treated as leaks.",
        "disclaimer": "The current LIVE-01 payload contains flow and cumulative volume only. This monitor flags statistical flow deviations, not hydraulic leakage. Confirm with pressure, demand, topology and field checks.",
    }
