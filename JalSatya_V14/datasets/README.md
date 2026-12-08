# LeakDB dataset used by JalSatya V10

The supplied file is stored as `leakdb.csv` and is used for offline hydraulic leak-pattern benchmarking.

The CSV has 566,745 original records, six hydraulic percentage-difference features and the binary `Leak` target. The training pipeline removes exact duplicate feature rows before splitting. It does not use either Bosch manufacturing dataset found in the uploaded archive.

Feature columns:

- `AvgDemand_PercentDiff`
- `AvgPressure_PercentDiff`
- `Link1_PercentDiff`
- `Link2_PercentDiff`
- `Link3_PercentDiff`
- `Link4_PercentDiff`

Target: `Leak` (`0` = normal, `1` = leak).

The supplied CSV contains no timestamp, network ID, scenario ID or pipe-topology fields. For this reason, benchmark scores are limited to this feature table. The stratified evaluation can overestimate performance when rows from similar conditions are mixed across splits; the accompanying block-order stress test shows the impact of distribution shift. Do not treat these models as validated field detectors.

The file was supplied by the project owner in this conversation. Check the dataset publisher's current terms and licence before redistributing it outside the project.
