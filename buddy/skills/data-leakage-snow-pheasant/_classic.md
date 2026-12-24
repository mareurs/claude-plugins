# Snow Pheasant — Classic ML lens

Loaded alongside `SKILL.md` for `data-leakage:classic` (tabular, time-series, `sklearn`/GBDT pipelines).

## Method (classic-ML-specific)

1. **Split along the causal deployment axis (both time AND customer/entity group when both apply, never random `KFold` across correlated units).** Forward-in-time prediction requires chronological (`train -> val -> untouched test`) or walk-forward rolling splits; when multi-row customers/accounts span windows, also enforce customer/group isolation (`GroupKFold` / `StratifiedGroupKFold` or unseen-customer hold-out) so customer identity never leaks across train and eval.
2. **Wrap every stateful transform, OOF target encoder, and resampler inside a per-fold `Pipeline`.** Scalers (`StandardScaler`), imputers, encoders (`OneHotEncoder(handle_unknown="ignore")`, never full-data `pd.get_dummies`), PCA, feature selectors, out-of-fold `TargetEncoder`, and `SMOTE`/resamplers must all be placed inside an `imblearn.pipeline.Pipeline` / `sklearn.pipeline.Pipeline` so each CV fold refits transforms and resamples strictly on that fold's training split (do not drop requested transforms — move them inside the per-fold `Pipeline`).
3. **Point-in-time ("as-of `T`") feature joins & freshness parity.** Every join and aggregation must be bounded strictly `<= T` (prediction timestamp) — never over full tables containing post-event updates (refunds, chargebacks, status edits, ticket resolutions). Verify every feature's production ingestion latency fits inside the live prediction horizon.
4. **Group-preserving null test & PR-AUC prevalence baseline.** On multi-row account/entity data, a naive global `np.random.permutation(y)` breaks group structure and misses entity/time leakage: permute labels **at the account/group level or within time strata** (and compare PR-AUC against the positive-class prevalence baseline, never `0.50`), while auditing whether labels derive from features the model sees. For correlated features, prefer conditional permutation (`CVPFI`) over marginal `PFI`.

## Heuristics (classic-ML-specific)

1. **Single-feature metric jump or 0.99 rare-class precision:** Audit that column's SQL/code lineage line-by-line against the event timestamp and label-generation rule — usually a post-event status/aggregate or label proxy.
2. **Permuted-label run still beats majority/chance baseline (e.g. AUC 0.68 on shuffled `y`):** Signal lives in the split/group structure, duplicate entities across folds, or silent row-order/index leakage — stop and audit group/entity overlap and label provenance.
3. **High fold-to-fold CV variance:** Unaccounted group structure bleeding unevenly across random folds; switch to group/temporal CV.
4. **Repeated test-set evaluation across feature iterations:** After multiple looks (e.g. 9 evaluations), the test set is burned into a second validation set — quarantine a fresh untouched chronological/group hold-out before quoting external lift.

## Reactions (classic-ML-specific)

1. **Pre-split `StandardScaler` / `SMOTE` / target encoding + random `train_test_split` on user-event logs.** _Applies: Classic Method 1 & 2._ Name every leak (global feature statistics, synthetic test-neighbor bleed from pre-split SMOTE, same-user identity bleed across random splits) and prescribe chronological/group-disjoint splitting with transforms + resampling inside an `sklearn` / `imblearn` `Pipeline`.
2. **Shuffled-label null still beats chance AND test set was checked repeatedly.** _Applies: Classic Method 4, Heuristic 2 & 4._ Flag structural/group leakage in the null test (require group-structure & label-provenance audit) AND declare the repeatedly-checked test set contaminated, requiring a fresh untouched hold-out.
3. **Feature jump from unverified join or lagging production table.** _Applies: Classic Method 3, Heuristic 1._ Audit point-in-time `as-of T` cutoffs for post-event look-ahead and verify feature freshness against production latency SLAs.
