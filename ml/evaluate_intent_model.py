from pathlib import Path

import joblib
import pandas as pd
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import train_test_split


ROOT = Path(__file__).resolve().parent
DATA_PATH = ROOT / "data" / "intent_training_data.csv"
MODEL_PATH = ROOT / "models" / "intent_model.joblib"
VECTORIZER_PATH = ROOT / "models" / "intent_vectorizer.joblib"


def main() -> None:
    data = pd.read_csv(DATA_PATH)
    if not MODEL_PATH.exists() or not VECTORIZER_PATH.exists():
        raise SystemExit("Model files not found. Run python train_intent_model.py first.")

    model = joblib.load(MODEL_PATH)
    vectorizer = joblib.load(VECTORIZER_PATH)
    _, x_test, _, y_test, _, lang_test = train_test_split(
        data["text"],
        data["intent"],
        data["language"],
        test_size=0.2,
        random_state=42,
        stratify=data["intent"],
    )
    predictions = model.predict(vectorizer.transform(x_test))
    result = pd.DataFrame({"text": x_test, "intent": y_test, "prediction": predictions, "language": lang_test})

    print(f"overall accuracy: {accuracy_score(y_test, predictions):.4f}")
    print("\nper-language accuracy:")
    for language, group in result.groupby("language"):
        print(f"{language}: {accuracy_score(group['intent'], group['prediction']):.4f}")
    print("\nper-intent accuracy:")
    for intent, group in result.groupby("intent"):
        print(f"{intent}: {accuracy_score(group['intent'], group['prediction']):.4f}")
    print("\nclassification report:")
    print(classification_report(y_test, predictions, zero_division=0))
    print("confusion matrix:")
    print(confusion_matrix(y_test, predictions, labels=sorted(data["intent"].unique())))
    print("\nsample predictions:")
    print(result.head(12).to_string(index=False))


if __name__ == "__main__":
    main()
