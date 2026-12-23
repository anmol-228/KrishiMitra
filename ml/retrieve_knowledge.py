import csv
import json
import sys
from pathlib import Path

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity


ROOT = Path(__file__).resolve().parent
DATA_PATH = ROOT / "data" / "knowledge_base_seed_review.csv"
THRESHOLD = 0.25


def load_records() -> list[dict]:
    with DATA_PATH.open(encoding="utf-8") as handle:
        return list(csv.DictReader(handle))


def retrieve(query: str) -> dict:
    records = load_records()
    corpus = [record["searchableText"] for record in records] + [query]
    vectors = TfidfVectorizer(ngram_range=(1, 2)).fit_transform(corpus)
    scores = cosine_similarity(vectors[-1], vectors[:-1]).flatten()
    best_index = int(scores.argmax())
    score = float(scores[best_index])
    return {
        "bestIndex": best_index,
        "score": round(score, 4),
        "matched": score >= THRESHOLD,
        "record": records[best_index] if score >= THRESHOLD else None,
    }


def main() -> None:
    if len(sys.argv) < 2:
        raise SystemExit('Usage: python retrieve_knowledge.py "Why are tomato leaves yellow"')
    print(json.dumps(retrieve(" ".join(sys.argv[1:])), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
