"""Error analysis for KrishiMitra AI.

Two parts, each independently runnable:

1. ENTITY error analysis (no ML packages needed): runs the real backend extractor
   via ``entity_predict_bridge.js`` over an entity CSV and reports, per language
   and per expected_intent, how many utterances had at least one entity-field
   mismatch, with a few concrete failure samples.

2. INTENT error analysis (optional): if ``joblib``/``scikit-learn`` are installed
   and a trained model exists, it classifies a held-out intent CSV and reports a
   per-language / per-intent confusion summary. Skipped gracefully otherwise.

Usage:
    python3 error_analysis.py
    python3 error_analysis.py --entity-file data/entity_test_cases.csv \
                              --intent-file data/intent_real_holdout.csv
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
from collections import defaultdict
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent
BRIDGE_PATH = ROOT / "entity_predict_bridge.js"
MULTI_SEP = ";"

FIELD_MAP = [
    ("expected_crops", "crops", "set"),
    ("expected_activity", "activity", "text"),
    ("expected_plot", "plot", "text"),
    ("expected_input", "inputUsed", "text"),
    ("expected_quantity", "quantity", "num"),
    ("expected_quantity_unit", "quantityUnit", "text"),
    ("expected_growth_stage", "growthStage", "text"),
    ("expected_symptom", "symptom", "set"),
]


def norm(value) -> str:
    return " ".join(str(value).strip().lower().split())


def to_set(value) -> set[str]:
    if isinstance(value, list):
        value = MULTI_SEP.join(value)
    return {norm(p) for p in str(value).split(MULTI_SEP) if norm(p)}


def num_equal(expected, predicted) -> bool:
    try:
        return float(expected) == float(predicted)
    except (TypeError, ValueError):
        return norm(expected) == norm(predicted)


def field_ok(kind, expected, predicted) -> bool:
    if kind == "set":
        return to_set(expected) == to_set(predicted)
    if kind == "num":
        return num_equal(expected, predicted)
    return norm(expected) == norm(predicted)


def run_bridge(rows: list[dict]) -> list[dict]:
    if not BRIDGE_PATH.exists():
        print(f"ERROR: bridge not found at {BRIDGE_PATH}", file=sys.stderr)
        raise SystemExit(2)
    payload = "\n".join(json.dumps(r, ensure_ascii=False) for r in rows)
    proc = subprocess.run(
        ["node", str(BRIDGE_PATH)], input=payload, text=True, encoding="utf-8", capture_output=True, timeout=300
    )
    if proc.returncode != 0:
        print("ERROR: bridge failed:", proc.stderr.strip(), file=sys.stderr)
        raise SystemExit(2)
    return [json.loads(l) for l in proc.stdout.splitlines() if l.strip()]


def entity_error_analysis(entity_file: Path) -> None:
    if not entity_file.exists():
        print(f"[entity] skipped: {entity_file} not found")
        return
    data = pd.read_csv(entity_file).fillna("")
    rows = [
        {"text": str(r.get("text", "")), "language": str(r.get("language", "")) or None,
         "intent": str(r.get("expected_intent", "")) or None}
        for _, r in data.iterrows()
    ]
    preds = run_bridge(rows)

    by_lang = defaultdict(lambda: [0, 0])      # lang -> [errors, total]
    by_intent = defaultdict(lambda: [0, 0])
    field_fail = defaultdict(int)
    samples = []

    for i, (_, row) in enumerate(data.iterrows()):
        pred = preds[i] if i < len(preds) else {}
        lang = str(row.get("language", "")) or "unknown"
        intent = str(row.get("expected_intent", "")) or "unknown"
        by_lang[lang][1] += 1
        by_intent[intent][1] += 1
        bad_fields = []
        for exp_col, pred_key, kind in FIELD_MAP:
            expected = str(row.get(exp_col, "")).strip()
            if not expected:
                continue
            if not field_ok(kind, expected, pred.get(pred_key, "")):
                bad_fields.append((exp_col, expected, pred.get(pred_key, "")))
                field_fail[exp_col] += 1
        if bad_fields:
            by_lang[lang][0] += 1
            by_intent[intent][0] += 1
            if len(samples) < 15:
                samples.append((row.get("text", ""), bad_fields))

    print("=== ENTITY error analysis ===")
    print(f"file: {entity_file.name}   rows: {len(data)}")
    print("\nby language (errors/total):")
    for lang, (err, tot) in sorted(by_lang.items()):
        print(f"  {lang:<10} {err}/{tot}  ({(err/tot if tot else 0):.3f})")
    print("\nby expected_intent (errors/total):")
    for intent, (err, tot) in sorted(by_intent.items()):
        print(f"  {intent:<18} {err}/{tot}  ({(err/tot if tot else 0):.3f})")
    if field_fail:
        print("\nfield failure counts:")
        for f, c in sorted(field_fail.items(), key=lambda x: -x[1]):
            print(f"  {f:<24} {c}")
    if samples:
        print("\nsample failures:")
        for text, bad in samples:
            print(f"  - {text}")
            for col, exp, got in bad:
                print(f"      {col}: expected={exp!r} got={got!r}")
    else:
        print("\nNo entity field mismatches found (expected on in-distribution "
              "synthetic data; use a real held-out set for a meaningful signal).")


def intent_error_analysis(intent_file: Path) -> None:
    if not intent_file.exists():
        print(f"\n[intent] skipped: {intent_file} not found "
              "(create data/intent_real_holdout.csv for a real signal)")
        return
    try:
        import joblib  # noqa: F401
    except ImportError:
        print("\n[intent] skipped: joblib/scikit-learn not installed. "
              "Run on a machine with ML deps to analyze intent errors.")
        return
    model_path = ROOT / "models" / "intent_model.joblib"
    vec_path = ROOT / "models" / "intent_vectorizer.joblib"
    if not model_path.exists() or not vec_path.exists():
        print("\n[intent] skipped: trained model not found. Run train_intent_model.py first.")
        return
    import joblib
    model = joblib.load(model_path)
    vectorizer = joblib.load(vec_path)
    data = pd.read_csv(intent_file).fillna("")
    if "intent" not in data.columns:
        print("\n[intent] skipped: intent column missing in holdout file.")
        return
    X = vectorizer.transform(data["text"].astype(str))
    preds = model.predict(X)
    by_lang = defaultdict(lambda: [0, 0])
    confusion = defaultdict(int)
    for (_, row), pred in zip(data.iterrows(), preds):
        lang = str(row.get("language", "")) or "unknown"
        gold = str(row.get("intent", ""))
        by_lang[lang][1] += 1
        if pred == gold:
            by_lang[lang][0] += 1
        else:
            confusion[(gold, pred)] += 1
    print("\n=== INTENT error analysis ===")
    print(f"file: {intent_file.name}   rows: {len(data)}")
    print("\nper-language accuracy:")
    for lang, (cor, tot) in sorted(by_lang.items()):
        print(f"  {lang:<10} {cor}/{tot}  ({(cor/tot if tot else 0):.3f})")
    if confusion:
        print("\ntop confusions (gold -> pred : count):")
        for (gold, pred), c in sorted(confusion.items(), key=lambda x: -x[1])[:15]:
            print(f"  {gold} -> {pred} : {c}")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--entity-file", default=str(ROOT / "data" / "entity_test_cases.csv"))
    ap.add_argument("--intent-file", default=str(ROOT / "data" / "intent_real_holdout.csv"))
    args = ap.parse_args()
    entity_error_analysis(Path(args.entity_file))
    intent_error_analysis(Path(args.intent_file))


if __name__ == "__main__":
    main()
