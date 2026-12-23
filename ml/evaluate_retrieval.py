"""Evaluate knowledge retrieval quality.

Reports Recall@1, Recall@3, and MRR over a query set, judging a retrieved KB
record relevant when its crop matches the query crop and its topic/text covers the
expected topic. Two methods:

* ``lexical`` (default): pure-Python token-overlap ranking. No extra dependencies,
  so it runs anywhere and gives a baseline equivalent in spirit to the current
  TF-IDF retrieval.
* ``embedding``: uses a saved MiniLM + FAISS/Annoy index from build_vector_index.py
  (requires sentence-transformers + faiss/annoy). Prints guidance if unavailable.

Query set defaults to data/llm_knowledge_eval_cases.csv (columns: query, language,
crop, expected_topic, ...).

Usage:
    python3 evaluate_retrieval.py
    python3 evaluate_retrieval.py --method embedding --index models/kb_index
"""

from __future__ import annotations

import argparse
import csv
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"
KB_PATH = DATA / "knowledge_base_seed_review.csv"
QUERIES_PATH = DATA / "llm_knowledge_eval_cases.csv"
TOKEN_RE = re.compile(r"[^\W_]+", re.UNICODE)
TOPK = 3


def tokens(text: str) -> set[str]:
    return set(TOKEN_RE.findall(str(text).lower()))


def load_kb() -> list[dict]:
    with KB_PATH.open(encoding="utf-8") as fh:
        return list(csv.DictReader(fh))


def load_queries() -> list[dict]:
    with QUERIES_PATH.open(encoding="utf-8") as fh:
        return list(csv.DictReader(fh))


def is_relevant(record: dict, query: dict) -> bool:
    qcrop = str(query.get("crop", "")).strip().lower()
    rcrop = str(record.get("crop", "")).strip().lower()
    if qcrop and rcrop and qcrop != rcrop:
        return False
    topic_tokens = tokens(query.get("expected_topic", ""))
    if not topic_tokens:
        return bool(qcrop) and qcrop == rcrop
    record_text = tokens(record.get("topic", "")) | tokens(record.get("searchableText", ""))
    # relevant if the expected topic words are largely present
    overlap = topic_tokens & record_text
    return len(overlap) >= max(1, len(topic_tokens) // 2)


def lexical_rank(query: dict, kb: list[dict]) -> list[int]:
    q = tokens(query.get("query", ""))
    scored = []
    for i, rec in enumerate(kb):
        score = len(q & tokens(rec.get("searchableText", "")))
        scored.append((score, i))
    scored.sort(key=lambda x: (-x[0], x[1]))
    return [i for _, i in scored]


def embedding_rank_all(queries, kb, index_dir):
    try:
        import numpy as np
        from sentence_transformers import SentenceTransformer
    except ImportError:
        print("[deps missing] pip install sentence-transformers faiss-cpu (or annoy)")
        return None
    name_file = Path(index_dir) / "encoder_name.txt"
    model_name = name_file.read_text(encoding="utf-8").strip() if name_file.exists() else \
        "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
    encoder = SentenceTransformer(model_name)
    emb_path = Path(index_dir) / "embeddings.npy"
    if not emb_path.exists():
        print(f"[index missing] Run build_vector_index.py first ({emb_path} not found).")
        return None
    kb_emb = np.load(emb_path)
    q_emb = encoder.encode([q.get("query", "") for q in queries], normalize_embeddings=True)
    sims = q_emb @ kb_emb.T
    return [list(np.argsort(-row)) for row in sims]


def evaluate(rankings, queries, kb) -> None:
    r1 = r3 = mrr = judged = 0
    for ranking, query in zip(rankings, queries):
        relevant_exists = any(is_relevant(kb[i], query) for i in ranking[:50])
        if not relevant_exists:
            continue
        judged += 1
        rank_of_first = None
        for pos, idx in enumerate(ranking[:TOPK], start=1):
            if is_relevant(kb[idx], query):
                rank_of_first = pos
                break
        if rank_of_first == 1:
            r1 += 1
        if rank_of_first is not None:
            r3 += 1
            mrr += 1.0 / rank_of_first
    if not judged:
        print("No judgeable queries (no relevant KB record found).")
        return
    print(f"queries judged: {judged}")
    print(f"Recall@1: {r1/judged:.4f}")
    print(f"Recall@{TOPK}: {r3/judged:.4f}")
    print(f"MRR@{TOPK}: {mrr/judged:.4f}")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--method", choices=["lexical", "embedding"], default="lexical")
    ap.add_argument("--index", default=str(ROOT / "models" / "kb_index"))
    args = ap.parse_args()

    kb = load_kb()
    queries = load_queries()
    print(f"KrishiMitra AI — retrieval evaluation ({args.method})")
    print(f"KB records: {len(kb)}   queries: {len(queries)}\n")

    if args.method == "lexical":
        rankings = [lexical_rank(q, kb) for q in queries]
    else:
        rankings = embedding_rank_all(queries, kb, args.index)
        if rankings is None:
            return
    evaluate(rankings, queries, kb)


if __name__ == "__main__":
    main()
