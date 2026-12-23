"""Train a multilingual sentence-embedding intent classifier.

Encodes commands with a multilingual MiniLM sentence-transformer, then fits a
Logistic Regression head. This is the roadmap's highest-priority modern upgrade
because the same embeddings also power semantic retrieval (see
build_vector_index.py). Requires `sentence-transformers` + `scikit-learn`; if they
are missing the script prints install guidance and exits 0.

Run on a machine with internet:
    pip install sentence-transformers scikit-learn joblib
    python3 train_sentence_embeddings.py
"""

from __future__ import annotations

import argparse
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"
MODELS = ROOT / "models"


def load_xy(csv_path: Path, text_col: str, label_col: str):
    import pandas as pd
    df = pd.read_csv(csv_path).fillna("")
    df = df[(df[text_col] != "") & (df[label_col] != "")]
    return df[text_col].astype(str).tolist(), df[label_col].astype(str).tolist()


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default="sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2")
    ap.add_argument("--train", default=str(DATA / "intent_training_data.csv"))
    ap.add_argument("--valid", default=str(DATA / "intent_real_holdout.csv"))
    ap.add_argument("--output", default=str(MODELS / "minilm_lr"))
    ap.add_argument("--C", type=float, default=2.0)
    args = ap.parse_args()

    try:
        from sentence_transformers import SentenceTransformer
        from sklearn.linear_model import LogisticRegression
        from sklearn.metrics import accuracy_score, f1_score, classification_report
        import joblib
        import numpy as np
    except ImportError:
        print("[deps missing] Install to run this experiment:")
        print("  pip install sentence-transformers scikit-learn joblib numpy")
        return

    out_dir = Path(args.output)
    out_dir.mkdir(parents=True, exist_ok=True)

    print(f"Loading embedding model: {args.model}")
    encoder = SentenceTransformer(args.model)
    Xtr_text, ytr = load_xy(Path(args.train), "text", "intent")
    Xtr = encoder.encode(Xtr_text, normalize_embeddings=True, show_progress_bar=True)
    clf = LogisticRegression(C=args.C, max_iter=2000, class_weight="balanced")
    clf.fit(Xtr, ytr)
    joblib.dump(clf, out_dir / "intent_head.joblib")
    with (out_dir / "encoder_name.txt").open("w") as fh:
        fh.write(args.model)
    print(f"Saved classifier head -> {out_dir / 'intent_head.joblib'}")

    if Path(args.valid).exists():
        Xva_text, yva = load_xy(Path(args.valid), "text", "intent")
        Xva = encoder.encode(Xva_text, normalize_embeddings=True)
        preds = clf.predict(Xva)
        print(f"\nHeld-out accuracy: {accuracy_score(yva, preds):.4f}")
        print(f"Held-out macro-F1: {f1_score(yva, preds, average='macro'):.4f}")
        print("\n" + classification_report(yva, preds))


if __name__ == "__main__":
    main()
