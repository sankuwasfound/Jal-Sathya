from __future__ import annotations

import json
from pathlib import Path

import joblib
import numpy as np

from intelligence.schema import FEATURES, MODEL_NAMES, SUPERVISED_MODEL_NAMES, validate_features

ROOT = Path(__file__).resolve().parent
MODELS = ROOT / "models"
RESULTS = ROOT / "results"


def model_catalog() -> dict:
    path = RESULTS / "benchmark_metrics.json"
    if not path.exists():
        return {"ready": False, "models": [], "message": "Run python -m intelligence.train to train the LeakDB benchmark models."}
    report = json.loads(path.read_text(encoding="utf-8"))
    return {"ready": True, "dataset": report.get("dataset", {}), "split": report.get("split", {}), "models": report.get("models", []), "block_order_stress_test": report.get("block_order_stress_test", {})}


def predict(payload: dict) -> dict:
    model_name = str(payload.get("model", "xgboost")).lower()
    if model_name not in MODEL_NAMES:
        raise ValueError(f"Unsupported model. Choose one of: {', '.join(MODEL_NAMES)}")
    model_path = MODELS / f"{model_name}.joblib"
    if not model_path.exists():
        raise FileNotFoundError("Trained model not found. Run python -m intelligence.train first.")
    values = validate_features(payload)
    bundle = joblib.load(model_path)
    estimator = bundle["estimator"]
    X = np.asarray(values, dtype=float).reshape(1, -1)
    if model_name in SUPERVISED_MODEL_NAMES:
        score = float(estimator.predict_proba(X)[0, 1])
        threshold = float(bundle["threshold"])
        positive = score >= threshold
        score_type = "leak_probability_score"
    else:
        scaler = bundle.get("scaler")
        if scaler is not None:
            X = scaler.transform(X)
        if model_name == "isolation_forest":
            score = float(-estimator.score_samples(X)[0])
        elif model_name == "local_outlier_factor":
            score = float(-estimator.score_samples(X)[0])
        else:
            score = float(-estimator.decision_function(X)[0])
        threshold = float(bundle["threshold"])
        positive = score >= threshold
        score_type = "anomaly_score_not_probability"
    return {
        "model": model_name,
        "features": dict(zip(FEATURES, values)),
        "score": round(score, 6),
        "score_type": score_type,
        "threshold": round(threshold, 6),
        "prediction": "Leak candidate" if positive else "No leak pattern flagged",
        "leak_candidate": bool(positive),
        "disclaimer": "LeakDB benchmark inference only. Confirm with pressure, flow, network topology and field inspection before operational action.",
    }
