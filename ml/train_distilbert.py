"""STRETCH: fine-tune multilingual DistilBERT for intent classification.

Per the roadmap this is a stretch goal only — CPU fine-tuning is slow on a no-GPU
machine, and MiniLM + Logistic Regression is the recommended primary modern path.
Ship this model only if it clearly beats MiniLM/LR on the real held-out set and
fits the runtime budget.

Requires `transformers`, `datasets`, `torch`, `scikit-learn`. Prints install
guidance and exits 0 if missing.

Run on a capable machine:
    pip install transformers datasets torch scikit-learn
    python3 train_distilbert.py --epochs 3
"""

from __future__ import annotations

import argparse
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"
MODELS = ROOT / "models"


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default="distilbert-base-multilingual-cased")
    ap.add_argument("--train", default=str(DATA / "intent_training_data.csv"))
    ap.add_argument("--valid", default=str(DATA / "intent_real_holdout.csv"))
    ap.add_argument("--output", default=str(MODELS / "distilbert_intent"))
    ap.add_argument("--epochs", type=int, default=3)
    ap.add_argument("--batch-size", type=int, default=4)
    ap.add_argument("--max-length", type=int, default=128)
    ap.add_argument("--lr", type=float, default=2e-5)
    args = ap.parse_args()

    try:
        import numpy as np
        import pandas as pd
        from datasets import Dataset
        from sklearn.preprocessing import LabelEncoder
        from sklearn.metrics import accuracy_score, f1_score
        from transformers import (AutoTokenizer, AutoModelForSequenceClassification,
                                  TrainingArguments, Trainer)
    except ImportError:
        print("[deps missing] Install to run the stretch transformer experiment:")
        print("  pip install transformers datasets torch scikit-learn")
        return

    tr = pd.read_csv(args.train).fillna("")
    va = pd.read_csv(args.valid).fillna("") if Path(args.valid).exists() else tr.sample(frac=0.1, random_state=42)
    le = LabelEncoder().fit(tr["intent"])
    tr_ds = Dataset.from_dict({"text": tr["text"].tolist(), "label": le.transform(tr["intent"]).tolist()})
    va_ds = Dataset.from_dict({"text": va["text"].tolist(), "label": le.transform(va["intent"]).tolist()})

    tok = AutoTokenizer.from_pretrained(args.model)

    def encode(batch):
        return tok(batch["text"], truncation=True, max_length=args.max_length, padding="max_length")

    tr_ds = tr_ds.map(encode, batched=True)
    va_ds = va_ds.map(encode, batched=True)
    model = AutoModelForSequenceClassification.from_pretrained(args.model, num_labels=len(le.classes_))

    def metrics(eval_pred):
        logits, labels = eval_pred
        preds = np.argmax(logits, axis=-1)
        return {"accuracy": accuracy_score(labels, preds),
                "macro_f1": f1_score(labels, preds, average="macro")}

    targs = TrainingArguments(
        output_dir=args.output, num_train_epochs=args.epochs,
        per_device_train_batch_size=args.batch_size, per_device_eval_batch_size=args.batch_size,
        learning_rate=args.lr, gradient_accumulation_steps=2,
        eval_strategy="epoch", save_strategy="epoch",
        load_best_model_at_end=True, metric_for_best_model="macro_f1", logging_steps=50,
    )
    trainer = Trainer(model=model, args=targs, train_dataset=tr_ds, eval_dataset=va_ds, compute_metrics=metrics)
    trainer.train()
    print("\nFinal held-out metrics:", trainer.evaluate())
    trainer.save_model(args.output)
    tok.save_pretrained(args.output)
    print(f"Saved DistilBERT intent model -> {args.output}")


if __name__ == "__main__":
    main()
