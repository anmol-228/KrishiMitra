# Data, models and third-party components

## Datasets (`ml/data/`)

All datasets were created for this project. None contains farmer data.

| File | Rows | How it was made | Used for |
|---|---:|---|---|
| `intent_training_data.csv` | 2,090 | `ml/generate_datasets.py` (templates, 20 crops, three languages) | intent training and the 1,672 / 418 split |
| `intent_real_holdout.csv` | 72 | written by hand for the project | EXP-001 |
| `entity_test_cases.csv` | 514 | generated | entity rule coverage |
| `entity_real_holdout.csv` | 29 | written by hand for the project, and used while tuning rules | entity rule coverage |
| `knowledge_base_seed_review.csv` | 900 | generated (20 crops x 45 topics) | retrieval |
| `llm_knowledge_eval_cases.csv` | 140 | generated (7 templates x 20 crops) | EXP-002 |
| `demo_commands.csv` | 300 | generated | demos |

"Real holdout" in a file name means "written by a person, outside the generator". It does **not** mean collected from farmers.

The knowledge records are marked `reviewed=false` with no source URL. They are placeholders for testing retrieval, share only four distinct recommendation strings, and must not be used as farming guidance.

## Model artifacts (`ml/models/`)

| File | Content |
|---|---|
| `intent_model.joblib`, `intent_vectorizer.joblib` | Logistic Regression and TF-IDF vectorizer trained with scikit-learn 1.6.1 |
| `kb_embeddings.npy`, `kb_records.json`, `kb_embedding_meta.json` | 900 MiniLM vectors and their records |

`joblib` files are Python pickles. Loading a pickle runs code, so only load files you trust, or rebuild them with `python ml/train_intent_model.py`. Use the pinned scikit-learn version.

## Third-party components

No third-party model weights are redistributed here.

| Component | Licence | Notes |
|---|---|---|
| [paraphrase-multilingual-MiniLM-L12-v2](https://huggingface.co/sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2) | Apache-2.0 | downloaded on first use; the stored vectors were produced with it |
| [Vosk models](https://alphacephei.com/vosk/models) (`small-en-us-0.15`, `small-hi-0.22`) | Apache-2.0 | optional, download separately |
| Qwen2.5-3B (through Ollama) | Qwen Research License | optional; check the licence before any non-research use |
| [Lucide](https://lucide.dev) icons | ISC | installed from npm and used in the app and graphics |

JavaScript and Python libraries are installed from their registries under their own licences; see `package.json` and `ml/requirements.txt`.
