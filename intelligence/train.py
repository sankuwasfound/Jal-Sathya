from __future__ import annotations

import argparse
import json
import time
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import ExtraTreesClassifier, HistGradientBoostingClassifier, IsolationForest, RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    balanced_accuracy_score,
    confusion_matrix,
    f1_score,
    precision_recall_curve,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.neighbors import LocalOutlierFactor
from sklearn.preprocessing import StandardScaler
from sklearn.svm import OneClassSVM
from xgboost import XGBClassifier

from intelligence.schema import FEATURES, TARGET

ROOT = Path(__file__).resolve().parent
PROJECT = ROOT.parent
DEFAULT_DATA = PROJECT / "datasets" / "leakdb.csv"
MODELS = ROOT / "models"
RESULTS = ROOT / "results"
RNG = np.random.default_rng(42)


def metric_record(name, y_true, scores, threshold, fit_seconds, eval_seconds, sample_count, threshold_source):
    predicted = np.asarray(scores) >= threshold
    tn, fp, fn, tp = confusion_matrix(y_true, predicted, labels=[0, 1]).ravel()
    return {
        "model": name,
        "samples_evaluated": int(sample_count),
        "threshold": float(threshold),
        "threshold_source": threshold_source,
        "accuracy": float(accuracy_score(y_true, predicted)),
        "balanced_accuracy": float(balanced_accuracy_score(y_true, predicted)),
        "precision": float(precision_score(y_true, predicted, zero_division=0)),
        "recall": float(recall_score(y_true, predicted, zero_division=0)),
        "f1": float(f1_score(y_true, predicted, zero_division=0)),
        "specificity": float(tn / max(tn + fp, 1)),
        "false_positive_rate": float(fp / max(fp + tn, 1)),
        "pr_auc": float(average_precision_score(y_true, scores)),
        "roc_auc": float(roc_auc_score(y_true, scores)),
        "true_positive": int(tp),
        "false_positive": int(fp),
        "true_negative": int(tn),
        "false_negative": int(fn),
        "fit_seconds": round(float(fit_seconds), 3),
        "evaluation_seconds": round(float(eval_seconds), 3),
    }


def threshold_for_f1(y_true, scores):
    precision, recall, thresholds = precision_recall_curve(y_true, scores)
    if len(thresholds) == 0:
        return 0.5
    f1 = 2 * precision[:-1] * recall[:-1] / np.maximum(precision[:-1] + recall[:-1], 1e-12)
    best = int(np.nanargmax(f1))
    return float(thresholds[best])


def block_partitions(frame):
    transitions = np.flatnonzero(frame[TARGET].to_numpy()[1:] != frame[TARGET].to_numpy()[:-1]) + 1
    edges = [0, *transitions.tolist(), len(frame)]
    runs = [(edges[i], edges[i + 1]) for i in range(len(edges) - 1)]
    if len(runs) >= 6 and len(runs) % 2 == 0:
        paired = [(runs[i][0], runs[i + 1][1]) for i in range(0, len(runs), 2)]
        if len(paired) == 3:
            return paired, "contiguous pairs of normal/leak label runs; no random row mixing"
    n = len(frame)
    return [(0, int(n * 0.60)), (int(n * 0.60), int(n * 0.80)), (int(n * 0.80), n)], "contiguous 60/20/20 row-order holdout; no random row mixing"


def take_stratified(X, y, limit, seed):
    if len(y) <= limit:
        return X, y
    from sklearn.model_selection import train_test_split
    _, X_part, _, y_part = train_test_split(
        X, y, test_size=limit, random_state=seed, stratify=y
    )
    return X_part, y_part


def main():
    parser = argparse.ArgumentParser(description="Train and compare JalSatya LeakDB models")
    parser.add_argument("--data", type=Path, default=DEFAULT_DATA)
    parser.add_argument("--output-dir", type=Path, default=ROOT)
    parser.add_argument("--quick", action="store_true", help="Use smaller fitting samples for a faster smoke benchmark")
    parser.add_argument("--split-mode", choices=["stratified", "block"], default="stratified")
    args = parser.parse_args()
    out_root = args.output_dir
    model_dir = out_root / "models"
    result_dir = out_root / "results"
    model_dir.mkdir(parents=True, exist_ok=True)
    result_dir.mkdir(parents=True, exist_ok=True)

    raw = pd.read_csv(args.data)
    missing = [c for c in [*FEATURES, TARGET] if c not in raw.columns]
    if missing:
        raise ValueError(f"LeakDB file is missing required columns: {missing}")
    if raw[[*FEATURES, TARGET]].isna().any().any():
        raise ValueError("LeakDB contains missing values; clean the dataset before training.")
    raw = raw[[*FEATURES, TARGET]].copy()
    if not set(raw[TARGET].unique()).issubset({0, 1}):
        raise ValueError("LeakDB target column must contain only 0 and 1.")

    duplicate_count = int(raw.duplicated(subset=FEATURES, keep="first").sum())
    raw = raw.drop_duplicates(subset=FEATURES, keep="first").reset_index(drop=True)
    if args.split_mode == "block":
        partitions, split_description = block_partitions(raw)
        train_df = raw.iloc[partitions[0][0]:partitions[0][1]].copy()
        val_df = raw.iloc[partitions[1][0]:partitions[1][1]].copy()
        test_df = raw.iloc[partitions[2][0]:partitions[2][1]].copy()
    else:
        from sklearn.model_selection import train_test_split
        train_df, remainder = train_test_split(raw, test_size=0.30, random_state=42, stratify=raw[TARGET])
        val_df, test_df = train_test_split(remainder, test_size=0.50, random_state=43, stratify=remainder[TARGET])
        split_description = "stratified random 70/15/15 split after exact feature deduplication"
    if min(train_df[TARGET].sum(), val_df[TARGET].sum(), test_df[TARGET].sum()) < 100:
        raise ValueError("A contiguous partition has too few leak examples for evaluation.")

    X_train = train_df[FEATURES].to_numpy(dtype=np.float32)
    y_train = train_df[TARGET].to_numpy(dtype=np.int8)
    X_val_all = val_df[FEATURES].to_numpy(dtype=np.float32)
    y_val_all = val_df[TARGET].to_numpy(dtype=np.int8)
    X_test_all = test_df[FEATURES].to_numpy(dtype=np.float32)
    y_test_all = test_df[TARGET].to_numpy(dtype=np.int8)
    X_val, y_val = take_stratified(X_val_all, y_val_all, 8000 if not args.quick else 4000, 43)
    X_test, y_test = take_stratified(X_test_all, y_test_all, 10000 if not args.quick else 5000, 44)
    X_super_train, y_super_train = take_stratified(X_train, y_train, 70000 if not args.quick else 35000, 42)

    positive_weight = float((y_train == 0).sum() / max((y_train == 1).sum(), 1))
    normal_indices = np.flatnonzero(y_train == 0)
    results = []
    leaderboard = []

    rf = RandomForestClassifier(
        n_estimators=60 if args.quick else 100,
        max_depth=14,
        min_samples_leaf=2,
        max_features=1.0,
        class_weight="balanced_subsample",
        n_jobs=4,
        random_state=42,
    )
    start = time.perf_counter()
    rf.fit(X_super_train, y_super_train)
    rf_fit = time.perf_counter() - start
    start = time.perf_counter()
    rf_val = rf.predict_proba(X_val)[:, 1]
    rf_test = rf.predict_proba(X_test)[:, 1]
    rf_eval = time.perf_counter() - start
    rf_threshold = threshold_for_f1(y_val, rf_val)
    results.append(metric_record("random_forest", y_test, rf_test, rf_threshold, rf_fit, rf_eval, len(y_test), "validation F1 maximum"))
    results[-1]["training_samples"] = int(len(X_super_train))
    joblib.dump({"estimator": rf, "threshold": rf_threshold, "features": FEATURES}, model_dir / "random_forest.joblib", compress=3)

    xgb = XGBClassifier(
        n_estimators=80 if args.quick else 140,
        max_depth=4,
        learning_rate=0.06,
        subsample=0.9,
        colsample_bytree=1.0,
        min_child_weight=2,
        reg_lambda=2.0,
        scale_pos_weight=positive_weight,
        objective="binary:logistic",
        eval_metric="aucpr",
        tree_method="hist",
        n_jobs=4,
        random_state=42,
    )
    start = time.perf_counter()
    xgb.fit(X_super_train, y_super_train, verbose=False)
    xgb_fit = time.perf_counter() - start
    start = time.perf_counter()
    xgb_val = xgb.predict_proba(X_val)[:, 1]
    xgb_test = xgb.predict_proba(X_test)[:, 1]
    xgb_eval = time.perf_counter() - start
    xgb_threshold = threshold_for_f1(y_val, xgb_val)
    results.append(metric_record("xgboost", y_test, xgb_test, xgb_threshold, xgb_fit, xgb_eval, len(y_test), "validation F1 maximum"))
    results[-1]["training_samples"] = int(len(X_super_train))
    joblib.dump({"estimator": xgb, "threshold": xgb_threshold, "features": FEATURES}, model_dir / "xgboost.joblib", compress=3)

    normal_limit = 5000 if args.quick else 12000
    normal_sample = RNG.choice(normal_indices, size=min(normal_limit, len(normal_indices)), replace=False)
    unsup_scaler = StandardScaler().fit(X_train[normal_sample])
    X_normal_scaled = unsup_scaler.transform(X_train[normal_sample])
    X_val_scaled = unsup_scaler.transform(X_val)
    X_test_scaled = unsup_scaler.transform(X_test)

    iso = IsolationForest(n_estimators=80 if args.quick else 150, max_samples=512, contamination="auto", random_state=42, n_jobs=4)
    start = time.perf_counter()
    iso.fit(X_normal_scaled)
    iso_fit = time.perf_counter() - start
    start = time.perf_counter()
    iso_val = -iso.score_samples(X_val_scaled)
    iso_test = -iso.score_samples(X_test_scaled)
    iso_eval = time.perf_counter() - start
    iso_threshold = threshold_for_f1(y_val, iso_val)
    results.append(metric_record("isolation_forest", y_test, iso_test, iso_threshold, iso_fit, iso_eval, len(y_test), "validation F1 maximum"))
    results[-1]["training_samples"] = int(len(normal_sample))
    joblib.dump({"estimator": iso, "scaler": unsup_scaler, "threshold": iso_threshold, "features": FEATURES}, model_dir / "isolation_forest.joblib", compress=3)

    lof_train_n = 600 if args.quick else 1200
    lof_indices = RNG.choice(normal_indices, size=min(lof_train_n, len(normal_indices)), replace=False)
    lof_scaler = StandardScaler().fit(X_train[lof_indices])
    X_lof_train = lof_scaler.transform(X_train[lof_indices])
    X_lof_val = lof_scaler.transform(X_val)
    X_lof_test = lof_scaler.transform(X_test)
    lof = LocalOutlierFactor(n_neighbors=25, novelty=True, n_jobs=-1)
    start = time.perf_counter()
    lof.fit(X_lof_train)
    lof_fit = time.perf_counter() - start
    start = time.perf_counter()
    lof_val = -lof.score_samples(X_lof_val)
    lof_test = -lof.score_samples(X_lof_test)
    lof_eval = time.perf_counter() - start
    lof_threshold = threshold_for_f1(y_val, lof_val)
    results.append(metric_record("local_outlier_factor", y_test, lof_test, lof_threshold, lof_fit, lof_eval, len(y_test), "validation F1 maximum"))
    results[-1]["training_samples"] = int(len(lof_indices))
    joblib.dump({"estimator": lof, "scaler": lof_scaler, "threshold": lof_threshold, "features": FEATURES}, model_dir / "local_outlier_factor.joblib", compress=3)

    svm_train_n = 400 if args.quick else 800
    svm_indices = RNG.choice(normal_indices, size=min(svm_train_n, len(normal_indices)), replace=False)
    svm_scaler = StandardScaler().fit(X_train[svm_indices])
    X_svm_train = svm_scaler.transform(X_train[svm_indices])
    X_svm_val = svm_scaler.transform(X_val)
    X_svm_test = svm_scaler.transform(X_test)
    svm = OneClassSVM(kernel="rbf", gamma="scale", nu=0.03, cache_size=512)
    start = time.perf_counter()
    svm.fit(X_svm_train)
    svm_fit = time.perf_counter() - start
    start = time.perf_counter()
    svm_val = -svm.decision_function(X_svm_val).ravel()
    svm_test = -svm.decision_function(X_svm_test).ravel()
    svm_eval = time.perf_counter() - start
    svm_threshold = threshold_for_f1(y_val, svm_val)
    results.append(metric_record("one_class_svm", y_test, svm_test, svm_threshold, svm_fit, svm_eval, len(y_test), "validation F1 maximum"))
    results[-1]["training_samples"] = int(len(svm_indices))
    joblib.dump({"estimator": svm, "scaler": svm_scaler, "threshold": svm_threshold, "features": FEATURES}, model_dir / "one_class_svm.joblib", compress=3)

    extra_trees = ExtraTreesClassifier(
        n_estimators=160 if args.quick else 240,
        max_depth=18,
        min_samples_leaf=2,
        max_features=1.0,
        class_weight="balanced",
        n_jobs=4,
        random_state=42,
    )
    start = time.perf_counter()
    extra_trees.fit(X_super_train, y_super_train)
    extra_trees_fit = time.perf_counter() - start
    start = time.perf_counter()
    extra_trees_val = extra_trees.predict_proba(X_val)[:, 1]
    extra_trees_test = extra_trees.predict_proba(X_test)[:, 1]
    extra_trees_eval = time.perf_counter() - start
    extra_trees_threshold = threshold_for_f1(y_val, extra_trees_val)
    results.append(metric_record("extra_trees", y_test, extra_trees_test, extra_trees_threshold, extra_trees_fit, extra_trees_eval, len(y_test), "validation F1 maximum"))
    results[-1]["training_samples"] = int(len(X_super_train))
    joblib.dump({"estimator": extra_trees, "threshold": extra_trees_threshold, "features": FEATURES}, model_dir / "extra_trees.joblib", compress=3)

    hist_gradient = HistGradientBoostingClassifier(
        max_iter=150 if args.quick else 220,
        learning_rate=0.08,
        max_leaf_nodes=31,
        l2_regularization=1.0,
        class_weight="balanced",
        early_stopping=True,
        random_state=42,
    )
    start = time.perf_counter()
    hist_gradient.fit(X_super_train, y_super_train)
    hist_gradient_fit = time.perf_counter() - start
    start = time.perf_counter()
    hist_gradient_val = hist_gradient.predict_proba(X_val)[:, 1]
    hist_gradient_test = hist_gradient.predict_proba(X_test)[:, 1]
    hist_gradient_eval = time.perf_counter() - start
    hist_gradient_threshold = threshold_for_f1(y_val, hist_gradient_val)
    results.append(metric_record("hist_gradient_boosting", y_test, hist_gradient_test, hist_gradient_threshold, hist_gradient_fit, hist_gradient_eval, len(y_test), "validation F1 maximum"))
    results[-1]["training_samples"] = int(len(X_super_train))
    joblib.dump({"estimator": hist_gradient, "threshold": hist_gradient_threshold, "features": FEATURES}, model_dir / "hist_gradient_boosting.joblib", compress=3)

    results.sort(key=lambda item: (item["f1"], item["pr_auc"]), reverse=True)
    for index, row in enumerate(results, start=1):
        row["rank_by_f1_then_pr_auc"] = index
    dataset = {
        "file": args.data.name,
        "rows_original": int(len(pd.read_csv(args.data, usecols=[TARGET]))),
        "rows_after_feature_deduplication": int(len(raw)),
        "duplicate_feature_rows_removed": duplicate_count,
        "features": FEATURES,
        "target": TARGET,
        "class_counts_after_deduplication": {str(k): int(v) for k, v in raw[TARGET].value_counts().sort_index().items()},
        "leak_fraction_after_deduplication": float(raw[TARGET].mean()),
        "null_cells": int(raw.isna().sum().sum()),
    }
    split = {
        "method": split_description,
        "train_rows": int(len(train_df)),
        "validation_rows": int(len(val_df)),
        "test_rows": int(len(test_df)),
        "train_leak_rows": int(y_train.sum()),
        "validation_leak_rows": int(y_val_all.sum()),
        "test_leak_rows": int(y_test_all.sum()),
        "threshold_calibration_rows": int(len(y_val)),
        "metrics_test_sample_rows": int(len(y_test)),
        "random_row_shuffle": args.split_mode == "stratified",
        "caveat": "No scenario ID or timestamp column is present. Stratified scores may be optimistic if adjacent rows share scenario conditions; use --split-mode block as a stricter row-order stress test.",
    }
    report = {"dataset": dataset, "split": split, "models": results}
    stress_path = result_dir / "block_holdout_metrics.json"
    if stress_path.exists():
        stress_report = json.loads(stress_path.read_text(encoding="utf-8"))
        report["block_order_stress_test"] = {
            "split": stress_report.get("split", {}),
            "models": stress_report.get("models", []),
            "note": "Quick diagnostic using contiguous label-run blocks; scores are not directly comparable to stratified test metrics.",
        }
    (result_dir / "benchmark_metrics.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    pd.DataFrame(results).to_csv(result_dir / "benchmark_metrics.csv", index=False)
    lines = [
        "# JalSatya LeakDB benchmark results",
        "",
        f"Dataset: `{dataset['file']}` | {dataset['rows_original']:,} original rows | {len(FEATURES)} hydraulic features.",
        f"After exact feature deduplication: {len(raw):,} rows; {duplicate_count:,} duplicate feature rows removed.",
        f"Leak class share after deduplication: {raw[TARGET].mean():.2%}.",
        "",
        "## Evaluation design",
        split_description + ".",
        f"Train: {len(train_df):,} rows; validation: {len(val_df):,}; held-out test: {len(test_df):,}.",
        f"Metrics are computed on a stratified {len(y_test):,}-row sample from the held-out test block. Supervised models are fitted on {len(X_super_train):,} sampled training rows; unsupervised fit sizes are listed in benchmark_metrics.json. Thresholds are selected using the validation block by maximum F1.",
        "The source file has no timestamp or network/scenario identifier. Stratified scores may be optimistic when nearby rows share conditions; the separate block-order diagnostic is a warning, not a substitute for independent network validation.",
        "",
        "## Model comparison",
        "| Rank | Model | Precision | Recall | F1 | PR-AUC | ROC-AUC | Specificity | False-positive rate |",
        "|---:|---|---:|---:|---:|---:|---:|---:|---:|",
    ]
    for row in results:
        lines.append(f"| {row['rank_by_f1_then_pr_auc']} | {row['model']} | {row['precision']:.4f} | {row['recall']:.4f} | {row['f1']:.4f} | {row['pr_auc']:.4f} | {row['roc_auc']:.4f} | {row['specificity']:.4f} | {row['false_positive_rate']:.4f} |")
    if report.get("block_order_stress_test"):
        stress_rows = report["block_order_stress_test"].get("models", [])
        lines += [
            "",
            "## Block-order stress test",
            "A quick diagnostic trains on the first paired label-run block, calibrates on the second and tests on the third without random row mixing.",
            "| Model | Precision | Recall | F1 |",
            "|---|---:|---:|---:|",
        ]
        for row in stress_rows:
            lines.append(f"| {row['model']} | {row['precision']:.4f} | {row['recall']:.4f} | {row['f1']:.4f} |")
        lines.append("This diagnostic is smaller than the primary benchmark and reveals distribution shift; it is not a final comparative score.")
    lines += [
        "",
        "## Interpretation limits",
        "- A LeakDB label is not a cryptographic packet-security label.",
        "- This table reports benchmark performance only; it does not establish field accuracy on JalSatya's single flow-meter stream.",
        "- Unsupervised models are trained on normal rows; their decision thresholds are calibrated on the labelled validation block.",
        "- Detection delay cannot be measured because the supplied CSV has no timestamps or ordered event identifiers.",
        "- Confirm model findings with hydraulic pressure, network topology, sensor health and field inspection.",
        "",
        "## Reproduce",
        "```powershell",
        "python -m pip install -r requirements.txt",
        "python -m intelligence.train",
        "```",
    ]
    (result_dir / "benchmark_report.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(json.dumps({"dataset": dataset, "split": split, "models": results}, indent=2))


if __name__ == "__main__":
    main()
