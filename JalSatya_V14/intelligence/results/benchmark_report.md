# JalSatya LeakDB benchmark results

Dataset: `leakdb.csv` | 566,745 original rows | 6 hydraulic features.
After exact feature deduplication: 559,798 rows; 6,947 duplicate feature rows removed.
Leak class share after deduplication: 2.04%.

## Evaluation design
stratified random 70/15/15 split after exact feature deduplication.
Train: 391,858 rows; validation: 83,970; held-out test: 83,970.
Metrics are computed on a stratified 10,000-row sample from the held-out test block. Supervised models are fitted on 70,000 sampled training rows; unsupervised fit sizes are listed in benchmark_metrics.json. Thresholds are selected using the validation block by maximum F1.
The source file has no timestamp or network/scenario identifier. Stratified scores may be optimistic when nearby rows share conditions; the separate block-order diagnostic is a warning, not a substitute for independent network validation.

## Model comparison
| Rank | Model | Precision | Recall | F1 | PR-AUC | ROC-AUC | Specificity | False-positive rate |
|---:|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | random_forest | 0.9351 | 0.8480 | 0.8895 | 0.9706 | 0.9993 | 0.9988 | 0.0012 |
| 2 | xgboost | 0.9239 | 0.8333 | 0.8763 | 0.9621 | 0.9991 | 0.9986 | 0.0014 |
| 3 | one_class_svm | 1.0000 | 0.2059 | 0.3415 | 0.3101 | 0.8130 | 1.0000 | 0.0000 |
| 4 | local_outlier_factor | 0.9767 | 0.2059 | 0.3401 | 0.3391 | 0.9337 | 0.9999 | 0.0001 |
| 5 | isolation_forest | 0.3083 | 0.1814 | 0.2284 | 0.0921 | 0.7389 | 0.9915 | 0.0085 |

## Block-order stress test

A second quick diagnostic trains on the first paired label-run block, calibrates on the second and tests on the third without random row mixing. It reveals substantial distribution shift:

| Model | Block-stress precision | Block-stress recall | Block-stress F1 |
|---|---:|---:|---:|
| local_outlier_factor | 0.0599 | 0.6747 | 0.1100 |
| xgboost | 0.0370 | 1.0000 | 0.0713 |
| one_class_svm | 0.0361 | 0.9699 | 0.0696 |
| isolation_forest | 0.0334 | 0.9578 | 0.0646 |
| random_forest | 0.0191 | 0.0723 | 0.0302 |

This stress test uses a smaller quick-run sample and is a diagnostic, not a final comparative score. The marked drop versus stratified evaluation is a warning against presenting the random-split result as proof of generalisation to unseen networks.

## Interpretation limits
- A LeakDB label is not a cryptographic packet-security label.
- This table reports benchmark performance only; it does not establish field accuracy on JalSatya's single flow-meter stream.
- Unsupervised models are trained on normal rows; their decision thresholds are calibrated on the labelled validation block.
- Detection delay cannot be measured because the supplied CSV has no timestamps or ordered event identifiers.
- Confirm model findings with hydraulic pressure, network topology, sensor health and field inspection.

## Reproduce
```powershell
python -m pip install -r requirements.txt
python -m intelligence.train
```
