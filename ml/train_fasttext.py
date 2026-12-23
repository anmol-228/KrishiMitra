"""Train and evaluate a fastText supervised intent classifier.

Zero-cost CPU model from the roadmap. Exports the intent CSVs to fastText format,
trains, and evaluates on the real held-out set. Requires the `fasttext` package;
if it is not installed the script prints clear install guidance and exits 0 so it
never breaks a pipeline run.

Run on a machine with internet:
    pip install fasttext
    python3 train_fasttext.py
"""

from __future__ import annotations

import argparse
import csv
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"
MODELS = ROOT / "models"
LABEL_PREFIX = "__label__"


def to_fasttext_line(text: str, label: str) -> str:
    clean = " ".join(str(text).replace("\n", " ").split())
    return f"{LABEL_PREFIX}{label} {clean}"


def export(csv_path: Path, out_path: Path, text_col: str, label_col: str) -> int:
    rows = 0
    with csv_path.open(encoding="utf-8") as fh, out_path.open("w", encoding="utf-8") as out:
        for row in csv.DictReader(fh):
            text = row.get(text_col, "")
            label = row.get(label_col, "")
            if not text or not label:
                continue
            out.write(to_fasttext_line(text, label) + "\n")
            rows += 1
    return rows


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--train", default=str(DATA / "intent_training_data.csv"))
    ap.add_argument("--valid", default=str(DATA / "intent_real_holdout.csv"))
    ap.add_argument("--lr", type=float, default=0.8)
    ap.add_argument("--epoch", type=int, default=25)
    ap.add_argument("--wordNgrams", type=int, default=2)
    ap.add_argument("--dim", type=int, default=100)
    ap.add_argument("--minn", type=int, default=2)
    ap.add_argument("--maxn", type=int, default=5)
    ap.add_argument("--loss", default="ova")
    ap.add_argument("--export-only", action="store_true")
    args = ap.parse_args()

    MODELS.mkdir(exist_ok=True)
    train_ft = DATA / "intent_training_data_fasttext.train"
    valid_ft = DATA / "intent_real_holdout_fasttext.valid"
    n_train = export(Path(args.train), train_ft, "text", "intent")
    n_valid = export(Path(args.valid), valid_ft, "text", "intent") if Path(args.valid).exists() else 0
    print(f"Exported {n_train} train rows -> {train_ft.name}")
    if n_valid:
        print(f"Exported {n_valid} valid rows -> {valid_ft.name}")
    if args.export_only:
        return

    try:
        import fasttext
    except ImportError:
        print("\n[fasttext not installed] Export complete. To train, run:")
        print("  pip install fasttext")
        print("  python3 train_fasttext.py")
        return

    model = fasttext.train_supervised(
        input=str(train_ft), lr=args.lr, epoch=args.epoch, wordNgrams=args.wordNgrams,
        dim=args.dim, minn=args.minn, maxn=args.maxn, loss=args.loss, bucket=200000,
    )
    model.save_model(str(MODELS / "intent_fasttext.bin"))
    print(f"Saved model -> {MODELS / 'intent_fasttext.bin'}")
    if n_valid:
        n, p, r = model.test(str(valid_ft))
        print(f"\nHeld-out results ({n} examples): P@1={p:.4f}  R@1={r:.4f}  F1={2*p*r/(p+r) if (p+r) else 0:.4f}")


if __name__ == "__main__":
    main()
