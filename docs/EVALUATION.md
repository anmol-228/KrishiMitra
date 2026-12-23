# Evaluation

Two evaluations were run in **December 2026, after the June–July development period**, on the code and data as they stood then. They are retrospective verification, run on Windows 11 with Python 3.12.10 and scikit-learn 1.6.1. The original development machine's versions were not recorded.

No statistical significance testing was done. The sets are small and were built within the project.

## EXP-001: intent labels by pipeline layer

**Question:** how does intent accuracy change from the classifier alone, to the backend wrapper, to the full router?

**Set:** 72 commands written by hand for the project (`ml/data/intent_real_holdout.csv`): 32 English, 19 Hindi, 21 Hinglish. Not farmer data. Twelve also appear in the entity set used while tuning rules, and whether the rules predate these commands was not recorded.

**Layers:** (1) `ml/predict_intent.py` on the raw text; (2) `mlIntentService.predictIntent` on normalized text, with the keyword fallback below 0.35; (3) `processVoice`, in memory, semantic retrieval and LLM off.

| Layer | Correct | Accuracy | Macro-F1 |
|---|---:|---:|---:|
| Classifier alone | 42/72 | 58.33% | 0.568 |
| Backend wrapper | 44/72 | 61.11% | 0.638 |
| Integrated router | 56/72 | 77.78% | 0.775 |

| Step | Corrected | Broken | Net |
|---|---:|---:|---:|
| classifier to wrapper | 8 | 6 | +2 |
| wrapper to router | 13 | 1 | +12 |
| classifier to router | 18 | 4 | +14 |

The 19.44 percentage-point difference between the first and last rows comes from routing rules around an unchanged model. In API responses, `intentSource: ml_model` can also mean the keyword fallback answered; use `developerDetails.modelName` to tell them apart.

## EXP-002: matched retrieval comparison

**Question:** on the same queries and the same 900 records, how do a lexical baseline, MiniLM, and MiniLM plus rerank compare?

**Set:** 140 generated queries (`llm_knowledge_eval_cases.csv`), seven templates across 20 crops, so query language and topic are confounded.

**Relevance:** a record is relevant when it has the expected crop and at least half of the expected topic words (rounded down, minimum one). Judgements were frozen before rankings were computed. This tests matching, not agronomic correctness or answer quality.

**Hit@k:** the share of queries with at least one relevant record in the top k. It is not conventional recall.

| Configuration | Hit@1 | Hit@3 | Hit@5 | MRR@5 |
|---|---:|---:|---:|---:|
| Lexical baseline | 85/140 (60.71%) | 92 | 118 | 0.676 |
| MiniLM, no rerank | 108/140 (77.14%) | 122 | 127 | 0.821 |
| MiniLM with rerank | 124/140 (88.57%) | 129 | 130 | 0.900 |

Read alongside:

- **The rerank is hand-written.** On paired queries it gained 16 and lost none. It was written in the same project and may have been shaped by these queries.
- **MiniLM is not uniformly better.** Without rerank it trails the lexical baseline badly on Hinglish queries (19/40 against 38/40).
- **The lexical baseline is sensitive to ties.** 72 of 140 queries tie for the top score; averaging over tie orders gives about 93/140 rather than 85.
- Conventional recall@5 is only about 0.58 to 0.63 for all three.

Earlier project notes quote 108/139 for MiniLM without rerank (one failed query dropped from the denominator) and 0.384 for a different lexical script judged on 125 queries. Neither is comparable with this table.

## Other checks

- **Controlled split (418 generated rows):** keyword 0.507, Naive Bayes 0.952, Logistic Regression 0.971 (deployed), Linear SVM 0.976 (compared, not deployed). Test rows share templates with training rows, so this is not an estimate of accuracy on new phrasing.
- **Entity extraction:** 514/514 generated cases and 29/29 developer-written cases. The rules were tuned against these, so this is coverage, not generalization.
- **Not evaluated:** speech recognition accuracy, answer correctness, the Qwen rewrite, MongoDB persistence, usability.

## Reproduce

Run from the repository root with the Python environment from [SETUP.md](SETUP.md).

```powershell
# recompute every headline number from the saved per-example files (standard library only)
python evaluation\verify_results.py
```

```powershell
# re-run the three intent layers against the current code (needs npm ci in backend and the Python environment)
$env:PYTHON_BIN = (Resolve-Path '.venv\Scripts\python.exe').Path
node evaluation\reproduce_intent.js
```

```powershell
# re-run the three retrieval configurations (downloads MiniLM on first use)
python evaluation\reproduce_retrieval.py
```

The saved files are in `evaluation/results/`. `ml/compare_intent_models.py` overwrites `ml/model_comparison_results.csv` when run.
