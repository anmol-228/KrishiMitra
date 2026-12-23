"""Build a multilingual MiniLM embedding index over the knowledge base.

Free, local, no paid API. Encodes a rich, alias-normalized text per KB record and
saves the embedding matrix + record metadata for semantic retrieval.

Outputs:
    ml/models/kb_embeddings.npy        float32 [records, dim]
    ml/models/kb_records.json          list of record dicts (aligned to rows)
    ml/models/kb_embedding_meta.json   { model, records, embeddingDimension, createdAt }

Requires sentence-transformers + numpy + pandas. Prints install guidance and
exits 0 if missing (so it never breaks a pipeline run).

Run on a machine with internet:
    python3 -m pip install sentence-transformers scikit-learn numpy pandas joblib
    python3 build_kb_embedding_index.py
"""

from __future__ import annotations

import contextlib
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data" / "knowledge_base_seed_review.csv"
MODELS = ROOT / "models"
DEFAULT_MODEL = os.environ.get(
    "KB_EMBEDDING_MODEL", "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
)

RICH_FIELDS = [
    "crop", "category", "topic", "growthStage", "season",
    "symptoms", "causes", "recommendation", "preventiveMeasures",
    "safetyNotes", "keywords", "searchableText",
]


def build_rich_text(row, normalize) -> str:
    parts = [str(row.get(field, "")).strip() for field in RICH_FIELDS]
    text = " | ".join(p for p in parts if p)
    return normalize(text)


def main() -> None:
    try:
        import numpy as np
        import pandas as pd
        with contextlib.redirect_stdout(sys.stderr):
            from sentence_transformers import SentenceTransformer
    except ImportError:
        print("[deps missing] Install with: python3 -m pip install "
              "sentence-transformers scikit-learn numpy pandas joblib")
        return

    try:
        from query_normalization import normalize_query as normalize
    except Exception:
        def normalize(t):
            return t

    MODELS.mkdir(exist_ok=True)
    df = pd.read_csv(DATA).fillna("")
    texts = [build_rich_text(row, normalize) for _, row in df.iterrows()]
    print(f"Encoding {len(texts)} KB records with {DEFAULT_MODEL} ...")
    with contextlib.redirect_stdout(sys.stderr):
        encoder = SentenceTransformer(DEFAULT_MODEL)
        emb = encoder.encode(texts, normalize_embeddings=True, show_progress_bar=True).astype("float32")

    records = df.to_dict(orient="records")
    np.save(MODELS / "kb_embeddings.npy", emb)
    (MODELS / "kb_records.json").write_text(json.dumps(records, ensure_ascii=False))
    (MODELS / "kb_embedding_meta.json").write_text(json.dumps({
        "model": DEFAULT_MODEL,
        "records": int(emb.shape[0]),
        "embeddingDimension": int(emb.shape[1]),
        "createdAt": datetime.now(timezone.utc).isoformat(),
        "sourceFile": "ml/data/knowledge_base_seed_review.csv",
    }, ensure_ascii=False, indent=2))
    print(f"Saved {emb.shape[0]} embeddings (dim {emb.shape[1]}) -> {MODELS}")


if __name__ == "__main__":
    main()
