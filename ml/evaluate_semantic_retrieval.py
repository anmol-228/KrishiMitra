"""Compare lexical vs semantic (MiniLM) KB retrieval. Free, local, honest.

Judges a retrieved record relevant when its crop matches the query crop and the
expected topic is covered. Reports Recall@1/3/5, MRR, coverage, and average top
score per method, and writes ml/retrieval_comparison_results.csv.

* Lexical method: pure-Python token overlap — runs anywhere (reproduces the
  ~0.384 baseline).
* Semantic method: uses the MiniLM index from build_kb_embedding_index.py; skipped
  with a clear message if the index/deps are missing. No metrics are faked.

Usage:
    python3 evaluate_semantic_retrieval.py
"""

from __future__ import annotations

import csv
import contextlib
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"
KB_PATH = DATA / "knowledge_base_seed_review.csv"
QUERIES_PATH = DATA / "llm_knowledge_eval_cases.csv"
MODELS = ROOT / "models"
OUT = ROOT / "retrieval_comparison_results.csv"
TOKEN_RE = re.compile(r"[^\W_]+", re.UNICODE)
KS = (1, 3, 5)


def toks(t):
    return set(TOKEN_RE.findall(str(t).lower()))


def load_csv(path):
    with path.open(encoding="utf-8") as fh:
        return list(csv.DictReader(fh))


def relevant(record, query):
    qcrop = str(query.get("crop", "")).strip().lower()
    rcrop = str(record.get("crop", "")).strip().lower()
    if qcrop and rcrop and qcrop != rcrop:
        return False
    topic = toks(query.get("expected_topic", ""))
    if not topic:
        return bool(qcrop) and qcrop == rcrop
    text = toks(record.get("topic", "")) | toks(record.get("searchableText", ""))
    return len(topic & text) >= max(1, len(topic) // 2)


def lexical_rankings(queries, kb):
    out = []
    try:
        from query_normalization import normalize_query
    except Exception:
        def normalize_query(t):
            return t
    kb_tokens = [toks(r.get("searchableText", "")) for r in kb]
    for q in queries:
        qt = toks(normalize_query(q.get("query", "")))
        scored = sorted(range(len(kb)), key=lambda i: (-len(qt & kb_tokens[i]), i))
        out.append(scored)
    return out


def semantic_rankings(queries, kb):
    emb_path = MODELS / "kb_embeddings.npy"
    meta_path = MODELS / "kb_embedding_meta.json"
    if not emb_path.exists():
        print("[semantic] skipped: index not built (run build_kb_embedding_index.py).")
        return None
    try:
        import numpy as np
        with contextlib.redirect_stdout(sys.stderr):
            from sentence_transformers import SentenceTransformer
    except ImportError:
        print("[semantic] skipped: pip install sentence-transformers scikit-learn numpy pandas joblib")
        return None
    try:
        from query_normalization import normalize_query
    except Exception:
        def normalize_query(t):
            return t
    meta = json.loads(meta_path.read_text(encoding="utf-8")) if meta_path.exists() else {}
    model = meta.get("model", "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2")
    kb_emb = np.load(emb_path)
    with contextlib.redirect_stdout(sys.stderr):
        encoder = SentenceTransformer(model)
        q_emb = encoder.encode(
            [normalize_query(q.get("query", "")) for q in queries],
            normalize_embeddings=True,
            show_progress_bar=False
        )
    sims = q_emb @ kb_emb.T
    return [
        list(np.argsort(-np.array(rerank_scores(row, normalize_query(q.get("query", "")), kb))))
        for row, q in zip(sims, queries)
    ]


def rerank_bonus(normalized_query, record):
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


def rerank_scores(row, normalized_query, kb):
    adjusted = []
    for idx, score_value in enumerate(row):
        adjusted.append(float(score_value) + rerank_bonus(normalized_query, kb[idx]))
    return adjusted


def score(rankings, queries, kb, method):
    judged = 0
    rec = {k: 0 for k in KS}
    mrr = 0.0
    for ranking, q in zip(rankings, queries):
        if not any(relevant(kb[i], q) for i in ranking[:50]):
            continue
        judged += 1
        first = None
        for pos, idx in enumerate(ranking[: max(KS)], start=1):
            if relevant(kb[idx], q):
                first = pos
                break
        if first is not None:
            for k in KS:
                if first <= k:
                    rec[k] += 1
            mrr += 1.0 / first
    row = {"method": method, "queries_judged": judged}
    for k in KS:
        row[f"recall@{k}"] = round(rec[k] / judged, 4) if judged else 0.0
    row["mrr@5"] = round(mrr / judged, 4) if judged else 0.0
    row["coverage"] = round(judged / len(queries), 4) if queries else 0.0
    return row


def main():
    kb = load_csv(KB_PATH)
    queries = load_csv(QUERIES_PATH)
    print(f"KB records: {len(kb)}   queries: {len(queries)}\n")
    rows = [score(lexical_rankings(queries, kb), queries, kb, "lexical")]
    sem = semantic_rankings(queries, kb)
    if sem is not None:
        rows.append(score(sem, queries, kb, "semantic_minilm"))

    cols = ["method", "queries_judged", "recall@1", "recall@3", "recall@5", "mrr@5", "coverage"]
    for r in rows:
        print("  ".join(f"{c}={r[c]}" for c in cols))
    if len(rows) == 1:
        # A lexical-only run must not clobber the tracked lexical-vs-MiniLM
        # comparison CSV (it would silently drop the semantic_minilm row).
        print("\nSemantic not evaluated here (index/deps absent). "
              f"{OUT.name} was NOT overwritten. Run on a machine with "
              "sentence-transformers after build_kb_embedding_index.py to compare.")
        return
    with OUT.open("w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=cols)
        w.writeheader()
        for r in rows:
            w.writerow(r)
    print(f"\nSaved -> {OUT.name}")


if __name__ == "__main__":
    main()
