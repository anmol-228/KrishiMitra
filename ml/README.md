# KrishiMitra ML/NLP

This folder contains the local ML and NLP scripts used by KrishiMitra.

## Contents

- `data/` - generated training, holdout, entity, retrieval, and demo datasets.
- `models/` - lightweight tracked ML artifacts for TF-IDF intent and MiniLM retrieval indexes.
- `train_intent_model.py` - trains the deployed TF-IDF intent model.
- `compare_intent_models.py` - compares keyword baseline, Naive Bayes, Logistic Regression, and Linear SVM.
- `evaluate_intent_model.py` - evaluates the intent model.
- `evaluate_entities.py` - evaluates rule-based entity extraction.
- `evaluate_retrieval.py` - lexical retrieval evaluation.
- `build_kb_embedding_index.py` - builds the MiniLM semantic retrieval index.
- `evaluate_semantic_retrieval.py` - compares lexical and MiniLM retrieval.
- `transcribe_vosk.py` - optional local Vosk STT helper.

## Notes

- `retrieval_comparison_results.csv` is kept as the script writes it. Its `semantic_minilm` row is MiniLM **with** the rerank, and its `recall@k` columns are query-level Hit@k (see [docs/EVALUATION.md](../docs/EVALUATION.md)).
- `train_distilbert.py`, `train_fasttext.py`, `train_sentence_embeddings.py`, `build_vector_index.py` and the fastText data files are unused experiments. No results from them are reported, and they are not part of the app.

## Setup

```bash
cd ml
python3 -m venv ../.venv
source ../.venv/bin/activate
pip install -r requirements.txt
```

## Useful Checks

```bash
python validate_datasets.py
python evaluate_entities.py
python evaluate_entities.py --data-file data/entity_real_holdout.csv
python evaluate_intent_model.py
python evaluate_semantic_retrieval.py
```

Do not commit virtual environments, downloaded Vosk models, or large local-only model weights. Optional local model downloads should live outside Git-tracked files.
