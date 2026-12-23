"""Field-level entity-extraction evaluator.

Replaces the previous stub (which only printed counts). This runs the REAL
backend entity extractor on every row of ``data/entity_test_cases.csv`` via the
Node bridge ``entity_predict_bridge.js`` and computes, per field:

* exact-match accuracy (over rows where a value is expected)
* token-overlap F1 (micro, over the same rows)

plus micro/macro summaries across fields and a command-level
"all expected fields correct" success rate.

Dependencies: pandas (already available) and Node.js (uses the backend
extractor, so results match the running app exactly). No ML packages required.

Usage:
    python3 evaluate_entities.py
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent
DEFAULT_DATA_PATH = ROOT / "data" / "entity_test_cases.csv"
BRIDGE_PATH = ROOT / "entity_predict_bridge.js"
MULTI_SEP = ";"

# CSV expected column -> (prediction key, comparison kind)
# kind: "set" (semicolon multi-value), "text", "num", "date"
FIELD_MAP = [
    ("expected_crops", "crops", "set"),
    ("expected_activity", "activity", "text"),
    ("expected_plot", "plot", "text"),
    ("expected_input", "inputUsed", "text"),
    ("expected_quantity", "quantity", "num"),
    ("expected_quantity_unit", "quantityUnit", "text"),
    ("expected_growth_stage", "growthStage", "text"),
    ("expected_symptom", "symptom", "set"),
    ("expected_date", "dateReference", "date"),  # synthesized below
]

TOKEN_RE = re.compile(r"[^\W_]+", re.UNICODE)


def tokenize(value: str) -> list[str]:
    return TOKEN_RE.findall(str(value).lower())


def norm_text(value: str) -> str:
    return " ".join(str(value).strip().lower().split())


def to_set(value: str) -> set[str]:
    return {norm_text(part) for part in str(value).split(MULTI_SEP) if norm_text(part)}


def run_bridge(rows: list[dict]) -> list[dict]:
    if not BRIDGE_PATH.exists():
        print(f"ERROR: bridge not found at {BRIDGE_PATH}", file=sys.stderr)
        raise SystemExit(2)
    payload = "\n".join(json.dumps(r, ensure_ascii=False) for r in rows)
    try:
        proc = subprocess.run(
            ["node", str(BRIDGE_PATH)],
            input=payload,
            text=True,
            encoding="utf-8",
            capture_output=True,
            timeout=300,
        )
    except FileNotFoundError:
        print("ERROR: Node.js not found. Install Node to run the entity evaluator.", file=sys.stderr)
        raise SystemExit(2)
    if proc.returncode != 0:
        print("ERROR: bridge failed:", proc.stderr.strip(), file=sys.stderr)
        raise SystemExit(2)
    preds = []
    for line in proc.stdout.splitlines():
        line = line.strip()
        if line:
            preds.append(json.loads(line))
    return preds


def num_equal(expected: str, predicted) -> bool:
    try:
        return float(expected) == float(predicted)
    except (TypeError, ValueError):
        return norm_text(expected) == norm_text(predicted)


def field_exact(kind: str, expected: str, predicted) -> bool:
    if kind == "set":
        return to_set(expected) == to_set(predicted if isinstance(predicted, str) else MULTI_SEP.join(predicted or []))
    if kind == "num":
        return num_equal(expected, predicted)
    # text / date
    return norm_text(expected) == norm_text(predicted)


def token_prf(expected: str, predicted) -> tuple[int, int, int]:
    """Return (tp, fp, fn) at token level for micro F1."""
    if isinstance(predicted, list):
        predicted = MULTI_SEP.join(predicted)
    exp = {}
    for t in tokenize(expected):
        exp[t] = exp.get(t, 0) + 1
    pred = {}
    for t in tokenize(predicted):
        pred[t] = pred.get(t, 0) + 1
    tp = sum(min(c, pred.get(t, 0)) for t, c in exp.items())
    fp = sum(pred.values()) - tp
    fn = sum(exp.values()) - tp
    return tp, fp, fn


def main() -> None:
    ap = argparse.ArgumentParser(description="Field-level entity-extraction evaluator.")
    ap.add_argument("--data-file", default=str(DEFAULT_DATA_PATH),
                    help="Entity CSV to evaluate (default: data/entity_test_cases.csv)")
    args = ap.parse_args()
    data_path = Path(args.data_file)
    if not data_path.exists():
        print(f"ERROR: dataset not found at {data_path}", file=sys.stderr)
        raise SystemExit(1)
    data = pd.read_csv(data_path).fillna("")

    # Synthesize a unified expected date reference column from reminder/calendar.
    rem = data.get("expected_reminder_date", "")
    cal = data.get("expected_calendar_date", "")
    data["expected_date"] = [
        (str(r).strip() or str(c).strip())
        for r, c in zip(rem if hasattr(rem, "__iter__") else [""] * len(data),
                        cal if hasattr(cal, "__iter__") else [""] * len(data))
    ]

    rows = [
        {
            "text": str(row.get("text", "")),
            "language": str(row.get("language", "")) or None,
            "intent": str(row.get("expected_intent", "")) or None,
        }
        for _, row in data.iterrows()
    ]
    preds = run_bridge(rows)
    if len(preds) != len(data):
        print(f"WARNING: {len(preds)} predictions for {len(data)} rows", file=sys.stderr)

    per_field = {}
    micro_correct = micro_total = 0
    command_success = 0
    command_total = 0

    for i, (_, row) in enumerate(data.iterrows()):
        pred = preds[i] if i < len(preds) else {}
        all_ok = True
        has_expected = False
        for exp_col, pred_key, kind in FIELD_MAP:
            expected = str(row.get(exp_col, "")).strip()
            if not expected:
                continue
            has_expected = True
            predicted = pred.get(pred_key, "")
            ok = field_exact(kind, expected, predicted)
            tp, fp, fn = token_prf(expected, predicted)
            st = per_field.setdefault(exp_col, {"correct": 0, "total": 0, "tp": 0, "fp": 0, "fn": 0})
            st["total"] += 1
            st["correct"] += 1 if ok else 0
            st["tp"] += tp
            st["fp"] += fp
            st["fn"] += fn
            micro_total += 1
            micro_correct += 1 if ok else 0
            if not ok:
                all_ok = False
        if has_expected:
            command_total += 1
            if all_ok:
                command_success += 1

    def f1(tp: int, fp: int, fn: int) -> float:
        denom = 2 * tp + fp + fn
        return (2 * tp / denom) if denom else 1.0

    print("KrishiMitra AI — entity extraction evaluation")
    print(f"dataset: {data_path.name}   rows: {len(data)}   fields evaluated: {len(per_field)}")
    print()
    print(f"{'field':<24}{'support':>9}{'exact_acc':>11}{'token_f1':>10}")
    print("-" * 54)
    macro_acc = []
    macro_f1 = []
    for exp_col, _, _ in FIELD_MAP:
        st = per_field.get(exp_col)
        if not st or st["total"] == 0:
            continue
        acc = st["correct"] / st["total"]
        tf1 = f1(st["tp"], st["fp"], st["fn"])
        macro_acc.append(acc)
        macro_f1.append(tf1)
        print(f"{exp_col:<24}{st['total']:>9}{acc:>11.4f}{tf1:>10.4f}")
    print("-" * 54)
    micro_acc = micro_correct / micro_total if micro_total else 0.0
    print(f"{'MICRO exact accuracy':<24}{micro_total:>9}{micro_acc:>11.4f}")
    if macro_acc:
        print(f"{'MACRO exact accuracy':<24}{'':>9}{sum(macro_acc)/len(macro_acc):>11.4f}{sum(macro_f1)/len(macro_f1):>10.4f}")
    cmd_rate = command_success / command_total if command_total else 0.0
    print()
    print(f"complete-command success (all expected fields correct): "
          f"{command_success}/{command_total} = {cmd_rate:.4f}")
    print()
    print("Note: complete-command success here measures entity extraction only. "
          "Intent accuracy is measured by evaluate_intent_model.py; the overall "
          "'understood enough to act' metric combines both.")


if __name__ == "__main__":
    main()
