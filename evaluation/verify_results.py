"""Recompute the headline numbers from the per-example / per-query CSVs.

Standard library only; reads files, writes nothing. Exit code 0 = every
recomputed value matches the aggregate JSON and the published headline counts.

    python evaluation/verify_results.py
"""
import csv
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
E1 = HERE / "results" / "exp001"
E2 = HERE / "results" / "exp002"
LANGS = ("en", "hi", "hinglish")
failures = []


def rows(path):
    with path.open(encoding="utf-8-sig", newline="") as fh:
        return list(csv.DictReader(fh))


def load_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def check(name, got, expected):
    if got != expected:
        failures.append(f"{name}: recomputed {got!r}, expected {expected!r}")


def exp001():
    items = rows(E1 / "exp001_per_example_predictions.csv")
    source = rows(ROOT / "ml" / "data" / "intent_real_holdout.csv")
    agg = load_json(E1 / "exp001_aggregate_metrics.json")["layers"]
    check("EXP-001 rows", len(items), 72)
    check("EXP-001 texts/labels match ml/data/intent_real_holdout.csv",
          [(r["text"], r["reference_language"], r["reference_intent"]) for r in items],
          [(r["text"], r["language"], r["intent"]) for r in source])

    ok = {}
    print("EXP-001: intent classification, 72 developer-written commands")
    for layer, label, headline in (("raw", "Standalone classifier", 42),
                                   ("wrapper", "Backend wrapper", 44),
                                   ("router", "Integrated router", 56)):
        ok[layer] = [r[f"{layer}_pred"] == r["reference_intent"] for r in items]
        total = sum(ok[layer])
        check(f"{layer} correct", total, headline)
        check(f"{layer} correct vs JSON", total, agg[layer]["correct"])
        check(f"{layer} correct-flag column", sum(int(r[f"{layer}_correct"]) for r in items), total)
        parts = []
        for lang in LANGS:
            sel = [c for c, r in zip(ok[layer], items) if r["reference_language"] == lang]
            entry = agg[layer]["per_language"][lang]
            check(f"{layer} {lang} correct/n", (sum(sel), len(sel)), (entry["correct"], entry["n"]))
            parts.append(f"{lang} {sum(sel)}/{len(sel)}")
        print(f"  {label:<24} {total}/{len(items)} = {100 * total / len(items):.2f}%   ({', '.join(parts)})")

    fixed = sum(1 for a, b in zip(ok["raw"], ok["router"]) if not a and b)
    broken = sum(1 for a, b in zip(ok["raw"], ok["router"]) if a and not b)
    check("standalone -> router corrected/broken", (fixed, broken), (18, 4))
    print(f"  standalone -> router: {fixed} corrected, {broken} broken")


def exp002():
    per_query = rows(E2 / "exp002_per_query_results.csv")
    judged = rows(E2 / "exp002_relevance_judgments.csv")
    agg = load_json(E2 / "exp002_aggregate_metrics.json")
    relevant_column = next(c for c in judged[0] if c.startswith("relevant_kb_rows"))
    relevant = {r["query_id"]: {int(x) for x in r[relevant_column].split(";") if x} for r in judged}
    check("EXP-002 judged queries", len(relevant), 140)

    print("\nEXP-002: retrieval matching, 140 generated queries, 900 records (keyword relevance)")
    for config, label, headline in (("A_lexical", "Lexical baseline", 85),
                                    ("B_minilm_norerank", "MiniLM, no rerank", 108),
                                    ("C_minilm_rerank", "MiniLM + rerank", 124)):
        sel = [r for r in per_query if r["config"] == config]
        check(f"{config} rows", len(sel), 140)
        hits = {}
        for r in sel:
            top = int(r["ranked_top10_kb_ids"].split(";")[0][2:])  # KB0018 -> row 18
            hits[r["query_id"]] = top in relevant[r["query_id"]]
            check(f"{config} {r['query_id']} hit_at_1 column", int(r["hit_at_1"]), int(hits[r["query_id"]]))
        total = sum(hits.values())
        check(f"{config} Hit@1", total, headline)
        check(f"{config} Hit@1 vs JSON", total,
              agg["primary_full_benchmark_140"][config]["hit@1"]["numerator"])
        parts = []
        for lang in LANGS:
            lang_sel = [hits[r["query_id"]] for r in sel if r["language"] == lang]
            entry = agg["by_language"][lang][config]
            check(f"{config} {lang} Hit@1/n", (sum(lang_sel), len(lang_sel)), (entry["hit@1"], entry["n"]))
            parts.append(f"{lang} {sum(lang_sel)}/{len(lang_sel)}")
        print(f"  {label:<24} {total}/{len(sel)} = {100 * total / len(sel):.2f}%   ({', '.join(parts)})")


exp001()
exp002()
if failures:
    print(f"\nFAIL: {len(failures)} mismatch(es)")
    for line in failures[:40]:
        print("  " + line)
    sys.exit(1)
print("\nPASS: all recomputed values match the saved results")
