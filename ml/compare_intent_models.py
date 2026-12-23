from pathlib import Path

import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, precision_recall_fscore_support
from sklearn.model_selection import train_test_split
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import Pipeline
from sklearn.svm import LinearSVC


ROOT = Path(__file__).resolve().parent
DATA_PATH = ROOT / "data" / "intent_training_data.csv"
OUTPUT_PATH = ROOT / "model_comparison_results.csv"

KEYWORDS = {
    "activity_log": ["irrigated", "applied", "sprayed", "weeded", "harvested", "paani", "डाला", "छिड़का"],
    "history_query": ["last", "history", "diary", "activities", "kab", "दिखाओ", "कब"],
    "knowledge_query": ["why", "what", "how", "kyu", "kaunsi", "क्यों", "कौन"],
    "crop_cycle_log": ["sowed", "started", "planted", "flowering", "boya", "बोया", "फूल"],
    "crop_cycle_query": ["active crops", "stage", "growing", "kaunsi crop", "चालू", "अवस्था"],
    "crop_health_log": ["yellow", "insects", "wilting", "spots", "peele", "keede", "पीले", "कीड़े"],
    "reminder_create": ["remind", "yaad", "याद"],
    "reminder_query": ["reminders", "रिमाइंडर"],
}


def keyword_predict(text: str) -> str:
    value = text.lower()
    for intent, words in KEYWORDS.items():
        if any(word.lower() in value for word in words):
            return intent
    return "unknown"


def metrics(y_true, y_pred) -> dict:
    precision, recall, f1, _ = precision_recall_fscore_support(y_true, y_pred, average="weighted", zero_division=0)
    return {
        "accuracy": accuracy_score(y_true, y_pred),
        "precision": precision,
        "recall": recall,
        "f1_score": f1,
    }


def main() -> None:
    data = pd.read_csv(DATA_PATH)
    x_train, x_test, y_train, y_test = train_test_split(
        data["text"],
        data["intent"],
        test_size=0.2,
        random_state=42,
        stratify=data["intent"],
    )

    rows = [{"model": "Keyword Baseline", **metrics(y_test, [keyword_predict(text) for text in x_test])}]
    models = [
        ("Naive Bayes + TF-IDF", MultinomialNB()),
        ("Logistic Regression + TF-IDF", LogisticRegression(max_iter=1000, class_weight="balanced", random_state=42)),
        ("Linear SVM + TF-IDF", LinearSVC(class_weight="balanced", random_state=42)),
    ]
    for name, classifier in models:
        pipeline = Pipeline(
            [
                ("tfidf", TfidfVectorizer(ngram_range=(1, 2), min_df=1, max_features=8000)),
                ("model", classifier),
            ]
        )
        pipeline.fit(x_train, y_train)
        rows.append({"model": name, **metrics(y_test, pipeline.predict(x_test))})

    result = pd.DataFrame(rows)
    result.to_csv(OUTPUT_PATH, index=False)
    print(result.to_string(index=False))
    print(f"\nsaved {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
