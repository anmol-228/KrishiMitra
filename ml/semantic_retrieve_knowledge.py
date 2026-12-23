"""Semantic KB retrieval over the MiniLM index (free, local).

Loads the index built by build_kb_embedding_index.py, encodes the (normalized)
query with the same model, ranks by cosine similarity, and prints a JSON result
the backend consumes. Degrades gracefully: if the model/index/deps are missing it
emits a JSON object with an explanatory message and empty topK (never crashes the
caller).

Usage:
    python3 semantic_retrieve_knowledge.py "tamatar kaise ugaye"
    python3 semantic_retrieve_knowledge.py "टमाटर कैसे उगाए" --top-k 5
"""

from __future__ import annotations

import argparse
import contextlib
import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
MODELS = ROOT / "models"
EMB_PATH = MODELS / "kb_embeddings.npy"
REC_PATH = MODELS / "kb_records.json"
META_PATH = MODELS / "kb_embedding_meta.json"


def emit(obj):
    print(json.dumps(obj, ensure_ascii=False))


def rerank_bonus(normalized_query: str, record: dict) -> float:
    q = normalized_query.lower()
    crop = str(record.get("crop", "")).lower()
    category = str(record.get("category", "")).lower()
    topic = str(record.get("topic", "")).lower()
    bonus = 0.0
    has_grow = any(token in q for token in ("grow", "cultivation", "farming", "sowing", "उगाए", "kheti"))
    has_pest = any(token in q for token in ("pest", "insect", "borer", "stem", "छेदक", "control", "prevent", "कीड़े"))
    if crop and crop in q:
        bonus += 0.08
    if has_grow:
        if category in ("sowing", "field preparation", "soil", "growth stage"):
            bonus += 0.15
        elif category in ("irrigation", "fertilizer"):
            bonus += 0.01
    if any(token in q for token in ("yellow", "leaves", "peele", "पीले")):
        if category in ("symptom", "nutrient deficiency", "disease"):
            bonus += 0.10
        if "yellow" in topic:
            bonus += 0.08
    if has_pest:
        if category == "pest":
            bonus += 0.22
        elif category == "disease":
            bonus += 0.03
    if (
        any(token in q for token in ("irrigation", "water", "sinchai", "paani", "सिंचाई"))
        and category == "irrigation"
        and not has_pest
        and not has_grow
    ):
        bonus += 0.08
    return bonus


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("query", nargs="+")
    ap.add_argument("--top-k", type=int, default=int(os.environ.get("KB_TOP_K", "5")))
    args = ap.parse_args()
    query = " ".join(args.query)

    try:
        from query_normalization import normalize_query
    except Exception:
        def normalize_query(t):
            return t
    normalized = normalize_query(query)

    if not EMB_PATH.exists() or not REC_PATH.exists():
        emit({"query": query, "normalizedQuery": normalized, "method": "semantic_minilm",
              "available": False, "topK": [],
              "message": "KB embedding index not built. Run build_kb_embedding_index.py."})
        return

    try:
        import numpy as np
        with contextlib.redirect_stdout(sys.stderr):
            from sentence_transformers import SentenceTransformer
    except ImportError:
        emit({"query": query, "normalizedQuery": normalized, "method": "semantic_minilm",
              "available": False, "topK": [],
              "message": "Install with: python3 -m pip install sentence-transformers scikit-learn numpy pandas joblib"})
        return

    meta = json.loads(META_PATH.read_text(encoding="utf-8")) if META_PATH.exists() else {}
    model_name = meta.get("model", os.environ.get(
        "KB_EMBEDDING_MODEL", "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"))
    kb_emb = np.load(EMB_PATH)
    records = json.loads(REC_PATH.read_text(encoding="utf-8"))

    with contextlib.redirect_stdout(sys.stderr):
        encoder = SentenceTransformer(model_name)
        q = encoder.encode([normalized], normalize_embeddings=True, show_progress_bar=False)[0]
    scores = kb_emb @ q
    adjusted = []
    for idx, raw_score in enumerate(scores):
        adjusted.append(float(raw_score) + rerank_bonus(normalized, records[idx]))
    order = np.argsort(-np.array(adjusted))[: args.top_k]

    top = []
    for i in order:
        r = records[int(i)]
        top.append({
            "score": round(float(adjusted[int(i)]), 4),
            "semanticScore": round(float(scores[int(i)]), 4),
            "crop": r.get("crop", ""),
            "category": r.get("category", ""),
            "topic": r.get("topic", ""),
            "recommendation": r.get("recommendation", ""),
            "symptoms": r.get("symptoms", ""),
            "causes": r.get("causes", ""),
            "preventiveMeasures": r.get("preventiveMeasures", ""),
            "safetyNotes": r.get("safetyNotes", ""),
            "sourceName": r.get("sourceName", ""),
            "sourceUrl": r.get("sourceUrl", ""),
            "reviewed": str(r.get("reviewed", "")).lower() in ("true", "1", "yes"),
            "confidenceLevel": r.get("confidenceLevel", "Low"),
            "riskLevel": r.get("riskLevel", "Medium"),
        })
    emit({"query": query, "normalizedQuery": normalized, "method": "semantic_minilm",
          "available": True, "model": model_name, "topK": top})


if __name__ == "__main__":
    main()
