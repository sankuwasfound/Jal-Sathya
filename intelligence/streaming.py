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
    page_hinkley_up = 0.0
    page_hinkley_down = 0.0
    page_hinkley_delta = 0.05 * sigma
    page_hinkley_threshold = 5.0 * sigma
    latest_robust_z = 0.0
    page_hinkley_triggered = False
    robust_z_triggered = False

    for index, value in enumerate(active[required:], start=required):
        delta = float(value - baseline)
        positive_cusum = max(0.0, positive_cusum + delta - k)
        negative_cusum = max(0.0, negative_cusum - delta - k)
        ewma = alpha * float(value) + (1.0 - alpha) * ewma
        high = positive_cusum > h or negative_cusum > h
        smooth = abs(ewma - baseline) > ewma_limit

        deviation = float(value - baseline)
        page_hinkley_up = max(0.0, page_hinkley_up + deviation - page_hinkley_delta)
        page_hinkley_down = max(0.0, page_hinkley_down - deviation - page_hinkley_delta)
        ph_trigger = page_hinkley_up > page_hinkley_threshold or page_hinkley_down > page_hinkley_threshold
        page_hinkley_triggered = ph_trigger

        prior = active[max(required, index - 20):index]
        if len(prior) >= 8:
            prior_median = float(np.median(prior))
            prior_mad = float(np.median(np.abs(prior - prior_median)))
            prior_scale = max(1.4826 * prior_mad, abs(prior_median) * 0.04, 0.05)
            latest_robust_z = float((value - prior_median) / prior_scale)
        else:
            latest_robust_z = 0.0
        rz_trigger = abs(latest_robust_z) >= 3.5
        robust_z_triggered = rz_trigger

        triggers = []
        if high:
            triggers.append("CUSUM")
        if smooth:
            triggers.append("EWMA")
        if ph_trigger:
            triggers.append("Page-Hinkley")
        if rz_trigger:
            triggers.append("Robust Z-Score")
        if triggers:
            events.append({
                "active_reading_index": int(index),
                "flow_lpm": round(float(value), 3),
                "ewma_lpm": round(float(ewma), 3),
                "positive_cusum": round(float(positive_cusum), 3),
                "negative_cusum": round(float(negative_cusum), 3),
                "trigger": " + ".join(triggers),
            })
        latest_metrics = {
            "positive_cusum": float(positive_cusum),
            "negative_cusum": float(negative_cusum),
            "ewma": float(ewma),
            "page_hinkley_up": float(page_hinkley_up),
            "page_hinkley_down": float(page_hinkley_down),
            "robust_z_score": float(latest_robust_z),
        }

    latest = float(values[-1])
    anomaly = bool(events and events[-1]["active_reading_index"] >= len(active) - 5)
    state = "flow_deviation" if anomaly else "monitoring"
    message = (
        "A sustained flow deviation crossed the statistical monitor threshold. This is a flow anomaly candidate, not a confirmed pipe leak."
        if anomaly else "No current sustained flow deviation is flagged by the four statistical monitors."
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
        "page_hinkley_up": round(float(latest_metrics["page_hinkley_up"]), 3) if latest_metrics else 0.0,
        "page_hinkley_down": round(float(latest_metrics["page_hinkley_down"]), 3) if latest_metrics else 0.0,
        "page_hinkley_triggered": bool(page_hinkley_triggered),
        "robust_z_score": round(float(latest_metrics["robust_z_score"]), 3) if latest_metrics else 0.0,
        "robust_z_triggered": bool(robust_z_triggered),
        "recent_events": events[-10:],
        "method": "Two-sided CUSUM + EWMA + Page-Hinkley + rolling robust Z-score on active flow readings; zero-flow periods are not treated as leaks.",
        "disclaimer": "The current LIVE-01 payload contains flow and cumulative volume only. This monitor flags statistical flow deviations, not hydraulic leakage. Confirm with pressure, demand, topology and field checks.",
    }
