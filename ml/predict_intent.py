import json
import sys
from pathlib import Path

import joblib


ROOT = Path(__file__).resolve().parent
MODEL_PATH = ROOT / "models" / "intent_model.joblib"
VECTORIZER_PATH = ROOT / "models" / "intent_vectorizer.joblib"


def predict(text: str) -> dict:
    if not MODEL_PATH.exists() or not VECTORIZER_PATH.exists():
        return {"intent": "unknown", "confidence": 0.0, "error": "model_not_trained"}
    model = joblib.load(MODEL_PATH)
    vectorizer = joblib.load(VECTORIZER_PATH)
    vector = vectorizer.transform([text])
    intent = model.predict(vector)[0]
    confidence = 0.0
    if hasattr(model, "predict_proba"):
        confidence = float(model.predict_proba(vector).max())
    return {"intent": intent, "confidence": round(confidence, 4)}


def main() -> None:
    if len(sys.argv) < 2:
        print(json.dumps({"error": "Pass text to classify."}))
        raise SystemExit(1)
    print(json.dumps(predict(" ".join(sys.argv[1:])), ensure_ascii=False))


if __name__ == "__main__":
    main()
