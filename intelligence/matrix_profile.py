from __future__ import annotations

import math

import numpy as np
import pandas as pd
from numpy.lib.stride_tricks import sliding_window_view


def _numpy_profile(values: np.ndarray, window: int) -> np.ndarray:
    subsequences = sliding_window_view(values, window).astype(float, copy=False)
    means = subsequences.mean(axis=1, keepdims=True)
    stds = subsequences.std(axis=1, keepdims=True)
    stds = np.where(stds < 1e-9, 1.0, stds)
    normalized = (subsequences - means) / stds
    norms = np.einsum("ij,ij->i", normalized, normalized)
    squared = np.maximum(norms[:, None] + norms[None, :] - 2.0 * normalized @ normalized.T, 0.0)
    distances = np.sqrt(squared)
    exclusion = max(1, int(math.ceil(window / 4)))
    for index in range(len(distances)):
        distances[index, max(0, index - exclusion):min(len(distances), index + exclusion + 1)] = np.inf
    return distances.min(axis=1)


def matrix_profile(frame: pd.DataFrame, window: int = 12, max_points: int = 512) -> dict:
    if frame is None or frame.empty or "flow_lpm" not in frame.columns:
        return {"ready": False, "state": "waiting", "message": "Waiting for authenticated flow readings."}
    values = pd.to_numeric(frame["flow_lpm"], errors="coerce").to_numpy(dtype=float)
    values = values[np.isfinite(values)]
    if len(values) > max_points:
        values = values[-max_points:]
    window = max(4, min(int(window), 48))
    if len(values) < (2 * window + 1):
        return {
            "ready": False,
            "state": "warming_up",
            "message": f"Matrix Profile needs at least {2 * window + 1} readings; currently {len(values)}.",
            "sample_count": int(len(values)),
            "window": int(window),
        }

    backend = "numpy-exact"
    try:
        import stumpy
        profile_matrix = stumpy.stump(values.astype(np.float64), m=window)
        profile = np.asarray(profile_matrix[:, 0], dtype=float)
        backend = "STUMPY"
    except ImportError:
        profile = _numpy_profile(values, window)
    except Exception as exc:
        return {
            "ready": False,
            "state": "error",
            "message": f"Matrix Profile calculation failed: {exc}",
            "sample_count": int(len(values)),
            "window": int(window),
        }

    finite = profile[np.isfinite(profile)]
    if not len(finite):
        return {"ready": False, "state": "error", "message": "No finite subsequence distances were produced."}
    discord_index = int(np.nanargmax(profile))
    median = float(np.median(finite))
    mad = float(np.median(np.abs(finite - median)))
    threshold = median + 3.0 * max(1.4826 * mad, 1e-9)
    score = float(profile[discord_index])
    anomaly = bool(score > threshold)
    return {
        "ready": True,
        "state": "discord_candidate" if anomaly else "profile_ready",
        "anomaly": anomaly,
        "message": "An unusual flow subsequence has a high nearest-neighbour distance." if anomaly else "No strong subsequence discord is flagged in the current window.",
        "backend": backend,
        "window": int(window),
        "sample_count": int(len(values)),
        "subsequence_count": int(len(profile)),
        "discord_start_index": discord_index,
        "discord_end_index": int(discord_index + window - 1),
        "discord_score": round(score, 5),
        "discord_threshold": round(threshold, 5),
        "profile": [round(float(x), 5) if np.isfinite(x) else None for x in profile],
        "method": "Matrix Profile discord search over chronological flow subsequences.",
        "disclaimer": "A discord is an unusual time-series pattern, not a leak diagnosis or pipe-location result.",
    }
