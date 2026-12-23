"""Hindi/Hinglish query and KB-text normalization for semantic retrieval.

Multilingual MiniLM already handles Hindi vs English reasonably, but normalizing
common farmer aliases (tamatar -> tomato, sinchai -> irrigation, peele -> yellow)
adds a cheap lexical bridge that improves recall, especially for transliterated
Hinglish. Pure-Python, no dependencies — importable by the build/retrieve scripts
and runnable as a CLI.

Usage:
    python3 query_normalization.py "tamatar ke patte peele kyu hain"
"""

from __future__ import annotations

import re
import sys

# alias (lowercased) -> canonical english term appended to the text
ALIASES = {
    # crops
    "tamatar": "tomato", "टमाटर": "tomato",
    "gehu": "wheat", "gehun": "wheat", "गेहूं": "wheat", "गेहुं": "wheat",
    "makka": "maize", "makke": "maize", "makki": "maize", "मक्का": "maize", "मक्के": "maize",
    "pyaz": "onion", "pyaaz": "onion", "प्याज": "onion",
    "mirch": "chilli", "मिर्च": "chilli",
    "bhindi": "okra", "भिंडी": "okra",
    "aloo": "potato", "aalu": "potato", "आलू": "potato",
    "dhan": "paddy", "dhaan": "paddy", "धान": "paddy", "chawal": "paddy", "चावल": "paddy",
    "ganna": "sugarcane", "गन्ना": "sugarcane",
    "kapas": "cotton", "कपास": "cotton",
    "sarson": "mustard", "सरसों": "mustard",
    "aam": "mango", "आम": "mango",
    "kela": "banana", "केला": "banana",
    "chana": "gram", "चना": "gram",
    "matar": "pea", "मटर": "pea",
    # activities / topics
    "sinchai": "irrigation", "sichai": "irrigation", "सिंचाई": "irrigation",
    "paani": "water irrigation", "pani": "water irrigation", "पानी": "water irrigation",
    "khaad": "fertilizer", "खाद": "fertilizer", "urvarak": "fertilizer",
    "chidkaav": "pesticide spray", "छिड़काव": "pesticide spray", "dawai": "pesticide medicine",
    "boya": "sowing", "buvai": "sowing", "बुवाई": "sowing", "ropai": "transplanting", "रोपाई": "transplanting",
    "katai": "harvesting", "कटाई": "harvesting",
    "kheti": "farming cultivation", "खेती": "farming cultivation",
    "ugaye": "grow cultivation", "ugana": "grow cultivation", "उगाए": "grow cultivation", "उगा": "grow cultivation",
    # symptoms
    "patte peele": "yellow leaves", "पत्ते पीले": "yellow leaves",
    "peele": "yellow", "पीले": "yellow", "peela": "yellow",
    "keede": "pest insect", "कीड़े": "pest insect", "keeda": "insect pest",
    "murjha": "wilting", "मुरझा": "wilting",
    "dhabbe": "spots", "धब्बे": "spots",
    "rog": "disease", "रोग": "disease", "bimari": "disease", "बीमारी": "disease",
    # question words (help topical match)
    "rokna": "control prevent", "roko": "control prevent", "रोके": "control prevent", "रोकें": "control prevent",
    "kaise": "how", "कैसे": "how", "kyu": "why", "kyun": "why", "क्यों": "why",
}

CROP_TOPIC_EXPANSIONS = {
    "tomato": "sowing irrigation soil fertilizer harvesting",
    "potato": "sowing irrigation soil fertilizer harvesting",
    "paddy": "sowing irrigation water pest disease harvesting",
    "wheat": "sowing irrigation soil fertilizer harvesting",
    "maize": "sowing irrigation soil fertilizer harvesting",
    "onion": "sowing irrigation soil fertilizer harvesting",
    "chilli": "sowing irrigation pest disease harvesting",
    "okra": "sowing irrigation pest disease harvesting",
}


def normalize_query(text: str) -> str:
    """Return original text augmented with canonical english alias terms."""
    if not text:
        return ""
    lower = f" {text.lower()} "
    extra = []
    for alias, canonical in ALIASES.items():
        # word-ish boundary for latin; substring for devanagari (no \b support)
        if re.search(r"[a-z]", alias):
            if re.search(rf"(?<![a-z]){re.escape(alias)}(?![a-z])", lower):
                extra.append(canonical)
        elif alias in text:
            extra.append(canonical)
    seen = []
    for term in extra:
        for token in term.split():
            if token not in seen:
                seen.append(token)
    for crop, expansion in CROP_TOPIC_EXPANSIONS.items():
        if crop in seen and any(word in seen for word in ("how", "grow", "cultivation", "farming")):
            for token in expansion.split():
                if token not in seen:
                    seen.append(token)
    return (text + " " + " ".join(seen)).strip() if seen else text


def main() -> None:
    if len(sys.argv) < 2:
        print("Usage: python3 query_normalization.py \"<text>\"")
        raise SystemExit(1)
    print(normalize_query(" ".join(sys.argv[1:])))


if __name__ == "__main__":
    main()
