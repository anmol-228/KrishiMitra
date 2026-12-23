from pathlib import Path

import joblib
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, precision_recall_fscore_support
from sklearn.model_selection import train_test_split


ROOT = Path(__file__).resolve().parent
DATA_PATH = ROOT / "data" / "intent_training_data.csv"
MODEL_DIR = ROOT / "models"


def main() -> None:
    data = pd.read_csv(DATA_PATH)
    x_train, x_test, y_train, y_test = train_test_split(
        data["text"],
        data["intent"],
        test_size=0.2,
        random_state=42,
        stratify=data["intent"],
    )

    vectorizer = TfidfVectorizer(ngram_range=(1, 2), min_df=1, max_features=8000)
    x_train_vec = vectorizer.fit_transform(x_train)
    x_test_vec = vectorizer.transform(x_test)

    model = LogisticRegression(max_iter=1000, class_weight="balanced", random_state=42)
    model.fit(x_train_vec, y_train)
    predictions = model.predict(x_test_vec)

    precision, recall, f1, _ = precision_recall_fscore_support(y_test, predictions, average="weighted", zero_division=0)
    print(f"accuracy: {accuracy_score(y_test, predictions):.4f}")
    print(f"precision: {precision:.4f}")
    print(f"recall: {recall:.4f}")
    print(f"f1-score: {f1:.4f}")
    print("\nclassification report:")
    print(classification_report(y_test, predictions, zero_division=0))
    print("confusion matrix:")
    print(confusion_matrix(y_test, predictions, labels=sorted(data["intent"].unique())))

    MODEL_DIR.mkdir(exist_ok=True)
    joblib.dump(model, MODEL_DIR / "intent_model.joblib")
    joblib.dump(vectorizer, MODEL_DIR / "intent_vectorizer.joblib")
    print(f"\nsaved model files to {MODEL_DIR}")


if __name__ == "__main__":
    main()
