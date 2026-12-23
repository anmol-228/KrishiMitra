"""Build a semantic vector index over the knowledge base.

Encodes every KB record's searchableText with a multilingual MiniLM
sentence-transformer and stores a FAISS IndexFlatIP (cosine via normalized inner
product). Falls back to Annoy if FAISS is unavailable. Requires
`sentence-transformers` plus `faiss-cpu` or `annoy`; prints install guidance and
exits 0 if missing.

On 900 records, embeddings are ~1.3 MiB (900 x 384 x 4 bytes), so an exact flat
index is the right default.

Run on a machine with internet:
    pip install sentence-transformers faiss-cpu   # or: pip install annoy
    python3 build_vector_index.py
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"
MODELS = ROOT / "models"
KB_PATH = DATA / "knowledge_base_seed_review.csv"


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default="sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2")
    ap.add_argument("--index", choices=["faiss", "annoy"], default="faiss")
    ap.add_argument("--out", default=str(MODELS / "kb_index"))
    args = ap.parse_args()

    try:
        import pandas as pd
        import numpy as np
        from sentence_transformers import SentenceTransformer
    except ImportError:
        print("[deps missing] Install to build the index:")
        print("  pip install sentence-transformers faiss-cpu   # or annoy")
        return

    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    df = pd.read_csv(KB_PATH).fillna("")
    texts = df["searchableText"].astype(str).tolist()
    print(f"Encoding {len(texts)} KB records with {args.model} ...")
    encoder = SentenceTransformer(args.model)
    emb = encoder.encode(texts, normalize_embeddings=True, show_progress_bar=True).astype("float32")

    # Persist record metadata used at query time.
    meta = df[["crop", "category", "topic", "sourceName", "sourceUrl", "reviewed",
               "confidenceLevel", "riskLevel"]].to_dict(orient="records")
    (out_dir / "records.json").write_text(json.dumps(meta, ensure_ascii=False))
    np.save(out_dir / "embeddings.npy", emb)

    if args.index == "faiss":
        try:
            import faiss
        except ImportError:
            print("[faiss-cpu missing] Embeddings saved. Install faiss-cpu or rerun with --index annoy.")
            return
        index = faiss.IndexFlatIP(emb.shape[1])
        index.add(emb)
        faiss.write_index(index, str(out_dir / "kb.faiss"))
        print(f"Saved FAISS IndexFlatIP ({emb.shape[0]} vectors, dim {emb.shape[1]}) -> {out_dir/'kb.faiss'}")
    else:
        try:
            from annoy import AnnoyIndex
        except ImportError:
            print("[annoy missing] Embeddings saved. Install annoy or rerun with --index faiss.")
            return
        dim = emb.shape[1]
        index = AnnoyIndex(dim, "angular")
        for i, vec in enumerate(emb):
            index.add_item(i, vec)
        index.build(50)
        index.save(str(out_dir / "kb.annoy"))
        print(f"Saved Annoy index ({emb.shape[0]} vectors, dim {dim}) -> {out_dir/'kb.annoy'}")


if __name__ == "__main__":
    main()
