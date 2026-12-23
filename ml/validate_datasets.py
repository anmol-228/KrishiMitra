from __future__ import annotations

from collections import Counter
from pathlib import Path
import re

import pandas as pd


ROOT = Path(__file__).resolve().parent
DATA_DIR = ROOT / "data"

FINAL_INTENTS = {
    "activity_log",
    "history_query",
    "knowledge_query",
    "crop_cycle_log",
    "crop_cycle_query",
    "crop_health_log",
    "reminder_create",
    "reminder_query",
    "unknown",
}

VALID_LANGUAGES = {"en", "hi", "hinglish"}

FINANCE_KEYWORDS = [
    "finance",
    "income",
    "expense",
    "profit",
    "loan",
    "bank",
    "payment",
    "market price",
    "mandi price",
]

REQUIRED_CROPS = {
    "Tomato",
    "Paddy",
    "Wheat",
    "Potato",
    "Maize",
    "Cotton",
    "Sugarcane",
    "Onion",
    "Chilli",
    "Mustard",
    "Soybean",
    "Groundnut",
    "Brinjal",
    "Cabbage",
    "Cauliflower",
    "Banana",
    "Mango",
    "Gram",
    "Pea",
    "Okra",
}

REQUIRED_KNOWLEDGE_CATEGORIES = {
    "Disease",
    "Pest",
    "Fertilizer",
    "Irrigation",
    "Sowing",
    "Harvesting",
    "Symptom",
    "Soil",
    "Weed",
    "General",
    "Growth Stage",
    "Nutrient Deficiency",
    "Post Harvest",
    "Storage",
    "Field Preparation",
}

DATASETS = {
    "intent_training_data.csv": {
        "required": True,
        "columns": ["text", "intent", "language"],
        "min_rows": 1500,
        "preferred_rows": 2000,
    },
    "entity_test_cases.csv": {
        "required": True,
        "columns": [
            "text",
            "language",
            "expected_crops",
            "expected_activity",
            "expected_plot",
            "expected_input",
            "expected_quantity",
            "expected_quantity_unit",
            "expected_growth_stage",
            "expected_symptom",
            "expected_reminder_date",
            "expected_calendar_date",
            "expected_intent",
        ],
        "min_rows": 500,
        "preferred_rows": 700,
    },
    "demo_commands.csv": {
        "required": True,
        "columns": ["text", "intent", "language", "expected_behavior"],
        "min_rows": 200,
        "preferred_rows": 300,
    },
    "knowledge_base_seed_review.csv": {
        "required": True,
        "columns": [
            "crop",
            "category",
            "topic",
            "growthStage",
            "season",
            "region",
            "symptoms",
            "causes",
            "recommendation",
            "preventiveMeasures",
            "safetyNotes",
            "keywords",
            "sourceName",
            "sourceUrl",
            "sourceType",
            "reviewed",
            "confidenceLevel",
            "riskLevel",
            "searchableText",
        ],
        "min_rows": 500,
        "preferred_rows": 800,
    },
    "llm_knowledge_eval_cases.csv": {
        "required": True,
        "columns": ["query", "language", "crop", "expected_topic", "requires_expert_review", "unsafe_if_hallucinated"],
        "min_rows": 100,
        "preferred_rows": 100,
    },
}


def read_csv(path: Path) -> pd.DataFrame:
    return pd.read_csv(path, keep_default_na=False)


def blank_counts(df: pd.DataFrame) -> dict[str, int]:
    blanks: dict[str, int] = {}
    for column in df.columns:
        count = int(df[column].astype(str).str.strip().eq("").sum())
        if count:
            blanks[column] = count
    return blanks


def finance_warnings(df: pd.DataFrame) -> list[str]:
    text = "\n".join(df.astype(str).agg(" ".join, axis=1).tolist()).lower()
    warnings: list[str] = []
    for keyword in FINANCE_KEYWORDS:
        if re.search(rf"\b{re.escape(keyword)}\b", text):
            warnings.append(keyword)
    return warnings


def script_counts(df: pd.DataFrame, column: str = "text") -> Counter:
    counts: Counter = Counter()
    if column not in df.columns:
        return counts
    for value in df[column].astype(str):
        if re.search(r"[\u0900-\u097F]", value):
            counts["contains_devanagari"] += 1
        if re.search(r"\b(maine|mujhe|dikhao|paani|khaad|patte|kaunsi|yaad|keede|field|crop)\b", value.lower()):
            counts["contains_hinglish_terms"] += 1
        if re.search(r"[A-Za-z]", value):
            counts["contains_latin"] += 1
    return counts


def print_distribution(df: pd.DataFrame, column: str) -> None:
    if column in df.columns:
        print(f"{column} distribution:")
        for key, count in df[column].value_counts().sort_index().items():
            print(f"  {key}: {count}")


def validate_dataset(name: str, config: dict) -> tuple[bool, pd.DataFrame | None]:
    path = DATA_DIR / name
    print(f"\n=== {name} ===")
    if not path.exists():
        ok = not config["required"]
        print("missing: yes")
        print(f"status: {'PASS optional missing' if ok else 'FAIL required missing'}")
        return ok, None

    df = read_csv(path)
    print(f"row count: {len(df)}")
    print(f"columns: {list(df.columns)}")
    ok = True

    if len(df) < config["min_rows"]:
        print(f"row count status: FAIL below minimum {config['min_rows']}")
        ok = False
    elif len(df) < config["preferred_rows"]:
        print(f"row count status: WARN below preferred {config['preferred_rows']}")
    else:
        print("row count status: PASS")

    missing_columns = [column for column in config["columns"] if column not in df.columns]
    extra_columns = [column for column in df.columns if column not in config["columns"]]
    print(f"missing columns: {missing_columns}")
    print(f"extra columns: {extra_columns}")
    if missing_columns:
        ok = False

    print_distribution(df, "intent")
    print_distribution(df, "expected_intent")
    print_distribution(df, "language")
    print_distribution(df, "category")
    print_distribution(df, "reviewed")
    print_distribution(df, "riskLevel")

    duplicate_rows = int(df.duplicated().sum())
    duplicate_texts = int(df["text"].duplicated().sum()) if "text" in df.columns else 0
    duplicate_queries = int(df["query"].duplicated().sum()) if "query" in df.columns else 0
    print(f"duplicate full rows: {duplicate_rows}")
    print(f"duplicate text rows: {duplicate_texts}")
    print(f"duplicate query rows: {duplicate_queries}")
    if duplicate_rows:
        ok = False

    blanks = blank_counts(df)
    print(f"blank or missing values: {blanks if blanks else '{}'}")

    if "intent" in df.columns:
        invalid_intents = sorted(set(df["intent"]) - FINAL_INTENTS)
        missing_intents = sorted(FINAL_INTENTS - set(df["intent"]))
        print(f"invalid intent labels: {invalid_intents}")
        print(f"missing final intent labels: {missing_intents}")
        if invalid_intents or missing_intents:
            ok = False

    if "expected_intent" in df.columns:
        invalid_expected = sorted(set(df["expected_intent"]) - FINAL_INTENTS)
        print(f"invalid expected intent labels: {invalid_expected}")
        if invalid_expected:
            ok = False

    if "language" in df.columns:
        invalid_languages = sorted(set(df["language"]) - VALID_LANGUAGES)
        missing_languages = sorted(VALID_LANGUAGES - set(df["language"]))
        print(f"invalid language labels: {invalid_languages}")
        print(f"missing language labels: {missing_languages}")
        if invalid_languages or missing_languages:
            ok = False

    counts = script_counts(df, "text")
    if not counts:
        counts = script_counts(df, "query")
    if counts:
        print(f"script/language signal counts: {dict(counts)}")

    warnings = finance_warnings(df)
    print(f"finance keyword warnings: {warnings}")
    if warnings:
        ok = False

    if name == "knowledge_base_seed_review.csv":
        crops = set(df.get("crop", []))
        categories = set(df.get("category", []))
        missing_crops = sorted(REQUIRED_CROPS - crops)
        missing_categories = sorted(REQUIRED_KNOWLEDGE_CATEGORIES - categories)
        no_fake_urls = bool((df["sourceUrl"].astype(str).str.strip() == "").all()) if "sourceUrl" in df.columns else False
        manual_review = bool((df["reviewed"].astype(str).str.lower() == "false").all()) if "reviewed" in df.columns else False
        safety_present = bool(df["safetyNotes"].astype(str).str.contains("manual agronomy review", case=False).all()) if "safetyNotes" in df.columns else False
        print(f"missing required crops: {missing_crops}")
        print(f"missing required categories: {missing_categories}")
        print(f"source URLs intentionally blank: {no_fake_urls}")
        print(f"all generated records reviewed=false: {manual_review}")
        print(f"safety notes present: {safety_present}")
        if missing_crops or missing_categories or not manual_review or not safety_present:
            ok = False

    if name == "entity_test_cases.csv" and "expected_crops" in df.columns:
        multi_crop_cases = int(df["expected_crops"].astype(str).str.contains(";").sum())
        unsupported_crop_cases = int(df["expected_crops"].astype(str).str.strip().eq("").sum())
        print(f"multi-crop entity cases: {multi_crop_cases}")
        print(f"unsupported/empty crop entity cases: {unsupported_crop_cases}")

    print(f"status: {'PASS' if ok else 'FAIL'}")
    return ok, df


def main() -> None:
    print("KrishiMitra AI dataset validation")
    print(f"data directory: {DATA_DIR}")
    print(f"final intents: {sorted(FINAL_INTENTS)}")
    print(f"valid languages: {sorted(VALID_LANGUAGES)}")

    results: list[bool] = []
    loaded: dict[str, pd.DataFrame] = {}
    for name, config in DATASETS.items():
        status, df = validate_dataset(name, config)
        results.append(status)
        if df is not None:
            loaded[name] = df

    print("\n=== Cross-dataset checks ===")
    intent_df = loaded.get("intent_training_data.csv")
    if intent_df is not None:
        represented = set(intent_df["intent"])
        print(f"all final intents represented in intent data: {FINAL_INTENTS <= represented}")
        print(f"Hindi examples exist: {bool((intent_df['language'] == 'hi').any())}")
        print(f"Hinglish examples exist: {bool((intent_df['language'] == 'hinglish').any())}")
        print(f"English examples exist: {bool((intent_df['language'] == 'en').any())}")

    knowledge_df = loaded.get("knowledge_base_seed_review.csv")
    if knowledge_df is not None:
        required_sources = {"sourceName", "sourceUrl", "reviewed", "confidenceLevel"} <= set(knowledge_df.columns)
        print(f"knowledge source fields present: {required_sources}")
        print(f"knowledge crops covered: {knowledge_df['crop'].nunique()}")

    print("\n=== Basic summary ===")
    print(f"overall status: {'PASS' if all(results) else 'FAIL'}")


if __name__ == "__main__":
    main()
