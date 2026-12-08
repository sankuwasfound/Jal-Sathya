from __future__ import annotations

FEATURES = [
    "AvgDemand_PercentDiff",
    "AvgPressure_PercentDiff",
    "Link1_PercentDiff",
    "Link2_PercentDiff",
    "Link3_PercentDiff",
    "Link4_PercentDiff",
]
TARGET = "Leak"
MODEL_NAMES = ["random_forest", "xgboost", "extra_trees", "hist_gradient_boosting", "isolation_forest", "local_outlier_factor", "one_class_svm"]
SUPERVISED_MODEL_NAMES = ["random_forest", "xgboost", "extra_trees", "hist_gradient_boosting"]


def validate_features(payload: dict) -> list[float]:
    values = []
    for name in FEATURES:
        if name not in payload:
            raise ValueError(f"Missing hydraulic feature: {name}")
        value = float(payload[name])
        if not __import__("math").isfinite(value):
            raise ValueError(f"Feature {name} must be finite")
        values.append(value)
    return values
