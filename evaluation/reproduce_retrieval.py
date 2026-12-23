"""Re-run lexical / MiniLM / MiniLM+rerank Hit@1 on the 140 generated queries.

Uses the functions in ml/evaluate_semantic_retrieval.py and the stored KB
embeddings. Writes nothing. The denominator is always 140: a query with no
relevant first result is a miss. "Relevant" is a keyword predicate, so this
measures retrieval matching, not answer correctness.

    python evaluation/reproduce_retrieval.py

Needs ml/requirements.txt; the MiniLM model is downloaded on first use.
"""
import contextlib
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "ml"))

import json  # noqa: E402

import numpy as np  # noqa: E402

import evaluate_semantic_retrieval as ev  # noqa: E402
from query_normalization import normalize_query  # noqa: E402


def main():
    kb = ev.load_csv(ev.KB_PATH)
    queries = ev.load_csv(ev.QUERIES_PATH)
    if (len(kb), len(queries)) != (900, 140):
        sys.exit(f"unexpected inputs: {len(kb)} records, {len(queries)} queries")

    with contextlib.redirect_stdout(sys.stderr):
        from sentence_transformers import SentenceTransformer

        meta = json.loads((ev.MODELS / "kb_embedding_meta.json").read_text(encoding="utf-8"))
        encoder = SentenceTransformer(meta["model"])
        normalized = [normalize_query(q["query"]) for q in queries]
        q_emb = encoder.encode(normalized, normalize_embeddings=True, show_progress_bar=False)
    sims = q_emb @ np.load(ev.MODELS / "kb_embeddings.npy").T

    configs = [
        ("Lexical baseline", 85, [r[0] for r in ev.lexical_rankings(queries, kb)]),
        ("MiniLM, no rerank", 108, [int(np.argsort(-row)[0]) for row in sims]),
        ("MiniLM + rerank", 124, [
            int(np.argsort(-np.array(ev.rerank_scores(row, text, kb)))[0])
            for row, text in zip(sims, normalized)
        ]),
    ]

    mismatch = False
    for label, published, top in configs:
        hits = [ev.relevant(kb[i], q) for i, q in zip(top, queries)]
        parts = []
        for lang in ("en", "hi", "hinglish"):
            sel = [h for h, q in zip(hits, queries) if q["language"] == lang]
            parts.append(f"{lang} {sum(sel)}/{len(sel)}")
        total = sum(hits)
        mismatch |= total != published
        print(f"{label:<20} {total}/140 = {100 * total / 140:.2f}% (published {published})  [{', '.join(parts)}]")

    print("FAIL: differs from the published run" if mismatch else "PASS: matches the published run")
    sys.exit(1 if mismatch else 0)


if __name__ == "__main__":
    main()
