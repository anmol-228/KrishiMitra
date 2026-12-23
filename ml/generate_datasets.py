from __future__ import annotations

import csv
from pathlib import Path


ROOT = Path(__file__).resolve().parent
DATA_DIR = ROOT / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)

FINAL_INTENTS = [
    "activity_log",
    "history_query",
    "knowledge_query",
    "crop_cycle_log",
    "crop_cycle_query",
    "crop_health_log",
    "reminder_create",
    "reminder_query",
    "unknown",
]

INTENT_COUNTS = {
    "activity_log": 360,
    "history_query": 240,
    "knowledge_query": 360,
    "crop_cycle_log": 240,
    "crop_cycle_query": 200,
    "crop_health_log": 240,
    "reminder_create": 200,
    "reminder_query": 150,
    "unknown": 100,
}

LANGUAGE_PATTERN = ["en", "hinglish", "hi", "en", "hinglish", "hi", "en", "hinglish", "hi", "en", "hinglish", "hi", "en", "hinglish", "hi", "en", "hinglish", "hi", "en", "hinglish"]

CROPS = [
    {"canon": "Tomato", "en": ["tomato", "tomatoes"], "hinglish": ["tomato", "tamatar"], "hi": ["टमाटर"]},
    {"canon": "Paddy", "en": ["paddy", "rice"], "hinglish": ["paddy", "dhaan"], "hi": ["धान"]},
    {"canon": "Wheat", "en": ["wheat"], "hinglish": ["gehun"], "hi": ["गेहूं"]},
    {"canon": "Potato", "en": ["potato", "potatoes"], "hinglish": ["aloo"], "hi": ["आलू"]},
    {"canon": "Maize", "en": ["maize", "corn"], "hinglish": ["makka"], "hi": ["मक्का"]},
    {"canon": "Cotton", "en": ["cotton"], "hinglish": ["kapas"], "hi": ["कपास"]},
    {"canon": "Sugarcane", "en": ["sugarcane"], "hinglish": ["ganna"], "hi": ["गन्ना"]},
    {"canon": "Onion", "en": ["onion"], "hinglish": ["pyaz"], "hi": ["प्याज"]},
    {"canon": "Chilli", "en": ["chilli", "chili"], "hinglish": ["mirch"], "hi": ["मिर्च"]},
    {"canon": "Mustard", "en": ["mustard"], "hinglish": ["sarson"], "hi": ["सरसों"]},
    {"canon": "Soybean", "en": ["soybean"], "hinglish": ["soya"], "hi": ["सोयाबीन"]},
    {"canon": "Groundnut", "en": ["groundnut", "peanut"], "hinglish": ["mungfali"], "hi": ["मूंगफली"]},
    {"canon": "Brinjal", "en": ["brinjal", "eggplant"], "hinglish": ["baingan"], "hi": ["बैंगन"]},
    {"canon": "Cabbage", "en": ["cabbage"], "hinglish": ["patta gobhi"], "hi": ["पत्ता गोभी"]},
    {"canon": "Cauliflower", "en": ["cauliflower"], "hinglish": ["gobhi"], "hi": ["फूलगोभी"]},
    {"canon": "Banana", "en": ["banana"], "hinglish": ["kela"], "hi": ["केला"]},
    {"canon": "Mango", "en": ["mango"], "hinglish": ["aam"], "hi": ["आम"]},
    {"canon": "Gram", "en": ["gram", "chickpea"], "hinglish": ["chana"], "hi": ["चना"]},
    {"canon": "Pea", "en": ["pea", "peas"], "hinglish": ["matar"], "hi": ["मटर"]},
    {"canon": "Okra", "en": ["okra", "lady finger"], "hinglish": ["bhindi"], "hi": ["भिंडी"]},
]

ACTIVITIES = [
    ("Irrigation", {"en": "irrigated", "hinglish": "paani diya", "hi": "पानी दिया"}),
    ("Fertilizer Application", {"en": "applied compost to", "hinglish": "mein khaad dala", "hi": "में खाद डाली"}),
    ("Pesticide Spray", {"en": "sprayed pesticide on", "hinglish": "par pesticide spray kiya", "hi": "पर कीटनाशक छिड़का"}),
    ("Weeding", {"en": "weeded", "hinglish": "ki nirai ki", "hi": "की निराई की"}),
    ("Harvesting", {"en": "harvested", "hinglish": "ki katai ki", "hi": "की कटाई की"}),
    ("Sowing", {"en": "sowed", "hinglish": "boya", "hi": "बोया"}),
    ("Transplanting", {"en": "transplanted", "hinglish": "transplant kiya", "hi": "की रोपाई की"}),
    ("Pruning", {"en": "pruned", "hinglish": "ki pruning ki", "hi": "की छंटाई की"}),
    ("Mulching", {"en": "mulched", "hinglish": "mulch dala", "hi": "में मल्च डाला"}),
]

KNOWLEDGE_CATEGORIES = [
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
]

KNOWLEDGE_TOPICS = {
    "Disease": ["leaf spot risk", "wilting observation", "blight-like symptom"],
    "Pest": ["leaf feeding insect", "stem damage watch", "sap sucking pest"],
    "Fertilizer": ["balanced nutrient planning", "organic manure use", "soil-test based fertilizer"],
    "Irrigation": ["soil moisture check", "water stress watch", "waterlogging prevention"],
    "Sowing": ["seed selection note", "sowing window record", "plant spacing observation"],
    "Harvesting": ["maturity observation", "safe harvest timing", "field drying check"],
    "Symptom": ["yellow leaves", "leaf curling", "weak plant growth"],
    "Soil": ["drainage condition", "soil organic matter", "field sanitation"],
    "Weed": ["early weed flush", "row weeding", "mulch based weed care"],
    "General": ["field visit note", "plot-wise record keeping", "seasonal crop watch"],
    "Growth Stage": ["germination tracking", "flowering stage note", "maturity stage note"],
    "Nutrient Deficiency": ["pale leaf observation", "stunted growth note", "leaf edge discoloration"],
    "Post Harvest": ["produce handling", "sorting and cleaning", "drying before storage"],
    "Storage": ["dry storage check", "ventilation monitoring", "storage pest watch"],
    "Field Preparation": ["seedbed preparation", "bund and channel check", "residue management"],
}


def write_csv(path: Path, rows: list[dict], fields: list[str]) -> None:
    with path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=fields)
        writer.writeheader()
        writer.writerows(rows)


def crop_record(index: int) -> dict:
    return CROPS[index % len(CROPS)]


def crop_name(language: str, index: int) -> str:
    record = crop_record(index)
    values = record[language]
    return values[(index // len(CROPS)) % len(values)]


def canon(index: int) -> str:
    return crop_record(index)["canon"]


def unique_text(text: str, seen: set[str], language: str, index: int) -> str:
    if text not in seen:
        seen.add(text)
        return text
    suffixes = {
        "en": ["in field one", "during morning round", "near the canal", "for this crop cycle"],
        "hinglish": ["field one mein", "morning round ke time", "canal ke paas", "is crop cycle ke liye"],
        "hi": ["खेत एक में", "सुबह की जांच के समय", "नहर के पास", "इस फसल चक्र के लिए"],
    }
    candidate = f"{text} {suffixes[language][index % len(suffixes[language])]}"
    if candidate in seen:
        candidate = f"{candidate} {index}"
    seen.add(candidate)
    return candidate


def language_at(index: int) -> str:
    return LANGUAGE_PATTERN[index % len(LANGUAGE_PATTERN)]


def intent_text(intent: str, language: str, index: int) -> str:
    c = crop_name(language, index)
    c2 = crop_name(language, index + 3)
    qty = (index % 9) + 1
    field = (index % 5) + 1
    activity_name, activity_words = ACTIVITIES[index % len(ACTIVITIES)]
    category = KNOWLEDGE_CATEGORIES[index % len(KNOWLEDGE_CATEGORIES)]
    if intent == "activity_log":
        choices = {
            "en": [f"I {activity_words['en']} {c} today", f"Applied {qty} kg urea to {c}", f"I irrigated {c} and {c2} today", f"Recorded {activity_name.lower()} for {c} in field {field}"],
            "hinglish": [f"Maine {c} ko {activity_words['hinglish']}", f"Maine {c} mein {qty} kg urea dala", f"Maine {c} aur {c2} ko paani diya", f"Field {field} mein {c} ka {activity_name.lower()} record karo"],
            "hi": [f"मैंने {c} को {activity_words['hi']}", f"मैंने {c} में {qty} किलो यूरिया डाला", f"मैंने {c} और {c2} को पानी दिया", f"खेत {field} में {c} की गतिविधि रिकॉर्ड करो"],
        }
    elif intent == "history_query":
        choices = {
            "en": [f"When did I last irrigate {c}", f"Show {c} crop diary", f"Show {activity_name.lower()} records for {c}", f"What happened in field {field} this week"],
            "hinglish": [f"{c} ko last paani kab diya tha", f"{c} crop diary dikhao", f"{c} ka {activity_name.lower()} record dikhao", f"field {field} ka weekly record dikhao"],
            "hi": [f"{c} को आखिरी बार पानी कब दिया था", f"{c} की फसल डायरी दिखाओ", f"{c} की गतिविधि रिकॉर्ड दिखाओ", f"खेत {field} का साप्ताहिक रिकॉर्ड दिखाओ"],
        }
    elif intent == "knowledge_query":
        choices = {
            "en": [f"Why are {c} leaves yellow", f"What should I know about {category.lower()} in {c}", f"How should I manage {c} safely", f"What symptoms should I watch in {c}"],
            "hinglish": [f"{c} ke patte peele kyu ho rahe hain", f"{c} mein {category.lower()} ke liye kya dhyan rakhein", f"{c} ko safely kaise manage karein", f"{c} mein kaun se symptoms dekhne chahiye"],
            "hi": [f"{c} के पत्ते पीले क्यों हो रहे हैं", f"{c} में {category} के लिए क्या ध्यान रखें", f"{c} को सुरक्षित तरीके से कैसे संभालें", f"{c} में कौन से लक्षण देखने चाहिए"],
        }
    elif intent == "crop_cycle_log":
        choices = {
            "en": [f"I sowed {c} seeds in field {field}", f"Started {c} crop in plot {field}", f"{c} crop is flowering", f"{c} reached maturity stage"],
            "hinglish": [f"Maine field {field} mein {c} boya", f"plot {field} mein {c} crop start kiya", f"{c} flowering stage mein hai", f"{c} maturity stage mein pahunch gaya"],
            "hi": [f"मैंने खेत {field} में {c} बोया", f"प्लॉट {field} में {c} की फसल शुरू की", f"{c} में फूल आ रहे हैं", f"{c} पकने की अवस्था में है"],
        }
    elif intent == "crop_cycle_query":
        choices = {
            "en": [f"What stage is my {c} crop in", f"Which crop is active in field {field}", "Show my active crops", f"When did I sow {c}"],
            "hinglish": [f"{c} kis stage mein hai", f"field {field} mein kaunsi crop active hai", "Active crops dikhao", f"Maine {c} kab boya tha"],
            "hi": [f"{c} किस अवस्था में है", f"खेत {field} में कौन सी फसल चल रही है", "मेरी सक्रिय फसलें दिखाओ", f"मैंने {c} कब बोया था"],
        }
    elif intent == "crop_health_log":
        choices = {
            "en": [f"{c} leaves are turning yellow", f"There are insects on {c} leaves", f"{c} plants are wilting", f"{c} leaves have brown spots"],
            "hinglish": [f"{c} ke patte peele ho rahe hain", f"{c} ke patto par keede hain", f"{c} plants murjha rahe hain", f"{c} mein brown spots dikh rahe hain"],
            "hi": [f"{c} के पत्ते पीले हो रहे हैं", f"{c} के पत्तों पर कीड़े हैं", f"{c} के पौधे मुरझा रहे हैं", f"{c} में भूरे धब्बे दिख रहे हैं"],
        }
    elif intent == "reminder_create":
        choices = {
            "en": [f"Remind me to irrigate {c} tomorrow", f"Remind me to check {c} after {qty} days", f"Create a reminder to weed {c} next week", f"Remind me to inspect {c} and {c2} tomorrow"],
            "hinglish": [f"Mujhe kal {c} mein paani dena yaad dilana", f"Mujhe {qty} din baad {c} check karna yaad dilana", f"Next week {c} ki nirai yaad dilana", f"Kal {c} aur {c2} inspect karna yaad dilana"],
            "hi": [f"कल {c} को पानी देने की याद दिलाना", f"{qty} दिन बाद {c} जांचने की याद दिलाना", f"अगले सप्ताह {c} की निराई याद दिलाना", f"कल {c} और {c2} की जांच याद दिलाना"],
        }
    elif intent == "reminder_query":
        choices = {
            "en": ["Show my reminders", "What reminders do I have today", "Show this week's farm schedule", "Show upcoming crop reminders"],
            "hinglish": ["Mere reminders dikhao", "Aaj ke reminders dikhao", "Is week ka farm schedule dikhao", "Upcoming crop reminders dikhao"],
            "hi": ["मेरे रिमाइंडर दिखाओ", "आज के रिमाइंडर दिखाओ", "इस सप्ताह का फार्म शेड्यूल दिखाओ", "आने वाले फसल रिमाइंडर दिखाओ"],
        }
    else:
        choices = {
            "en": ["Play music", "Tell me a joke", "Open YouTube", "Call my friend"],
            "hinglish": ["Gaana chalao", "Mujhe joke sunao", "YouTube kholo", "Mere friend ko call karo"],
            "hi": ["गाना चलाओ", "मुझे चुटकुला सुनाओ", "यूट्यूब खोलो", "मेरे दोस्त को कॉल करो"],
        }
    modifiers = {
        "en": ["", "after field visit", f"in field {field}", "for farm diary", "during evening round", "with plot notes"],
        "hinglish": ["", "field visit ke baad", f"field {field} mein", "farm diary ke liye", "evening round ke time", "plot notes ke saath"],
        "hi": ["", "खेत देखने के बाद", f"खेत {field} में", "फार्म डायरी के लिए", "शाम की जांच के समय", "प्लॉट नोट्स के साथ"],
    }
    base = choices[language][index % len(choices[language])]
    if intent == "unknown":
        return base
    return f"{base} {modifiers[language][(index // len(choices[language])) % len(modifiers[language])]}".strip()


def generate_intents() -> list[dict]:
    rows: list[dict] = []
    seen: set[str] = set()
    global_index = 0
    for intent, count in INTENT_COUNTS.items():
        for local_index in range(count):
            language = language_at(global_index)
            text = unique_text(intent_text(intent, language, local_index), seen, language, local_index)
            rows.append({"text": text, "intent": intent, "language": language})
            global_index += 1
    return rows


def entity_row(text: str, language: str, crops: list[str], intent: str, **values: str) -> dict:
    return {
        "text": text,
        "language": language,
        "expected_crops": ";".join(crops),
        "expected_activity": values.get("activity", ""),
        "expected_plot": values.get("plot", ""),
        "expected_input": values.get("input_used", ""),
        "expected_quantity": values.get("quantity", ""),
        "expected_quantity_unit": values.get("quantity_unit", ""),
        "expected_growth_stage": values.get("growth_stage", ""),
        "expected_symptom": values.get("symptom", ""),
        "expected_reminder_date": values.get("reminder_date", ""),
        "expected_calendar_date": values.get("calendar_date", ""),
        "expected_intent": intent,
    }


def generate_entities() -> list[dict]:
    rows: list[dict] = []
    templates = [
        ("I irrigated {en} in field one today", "en", "activity_log", {"activity": "Irrigation", "plot": "Field One", "calendar_date": "today"}),
        ("Applied 5 kg urea to {en}", "en", "activity_log", {"activity": "Fertilizer Application", "input_used": "Urea", "quantity": "5", "quantity_unit": "kg"}),
        ("Sprayed 2 litres pesticide on {en}", "en", "activity_log", {"activity": "Pesticide Spray", "input_used": "Pesticide", "quantity": "2", "quantity_unit": "litres"}),
        ("{en} crop is flowering", "en", "crop_cycle_log", {"growth_stage": "Flowering"}),
        ("{en} leaves are turning yellow", "en", "crop_health_log", {"symptom": "Yellow Leaves"}),
        ("Remind me to irrigate {en} tomorrow", "en", "reminder_create", {"activity": "Irrigation", "reminder_date": "tomorrow"}),
        ("Maine field two mein {hinglish} ko paani diya", "hinglish", "activity_log", {"activity": "Irrigation", "plot": "Field Two"}),
        ("Maine {hinglish} mein 5 kg urea dala", "hinglish", "activity_log", {"activity": "Fertilizer Application", "input_used": "Urea", "quantity": "5", "quantity_unit": "kg"}),
        ("{hinglish} ke patte peele ho rahe hain", "hinglish", "crop_health_log", {"symptom": "Yellow Leaves"}),
        ("Mujhe kal {hinglish} check karna yaad dilana", "hinglish", "reminder_create", {"reminder_date": "tomorrow"}),
        ("मैंने {hi} में 5 किलो यूरिया डाला", "hi", "activity_log", {"activity": "Fertilizer Application", "input_used": "Urea", "quantity": "5", "quantity_unit": "किलो"}),
        ("{hi} के पत्ते पीले हो रहे हैं", "hi", "crop_health_log", {"symptom": "Yellow Leaves"}),
        ("कल {hi} को पानी देने की याद दिलाना", "hi", "reminder_create", {"activity": "Irrigation", "reminder_date": "tomorrow"}),
        ("{hi} में फूल आ रहे हैं", "hi", "crop_cycle_log", {"growth_stage": "Flowering"}),
    ]
    for index in range(504):
        crop = crop_record(index)
        template, language, intent, values = templates[index % len(templates)]
        text = template.format(en=crop["en"][0], hinglish=crop["hinglish"][0], hi=crop["hi"][0])
        round_index = index // 140
        suffixes = {
            "en": ["", " during morning round", " near block two", " after field visit"],
            "hinglish": ["", " morning round ke time", " block two ke paas", " field visit ke baad"],
            "hi": ["", " सुबह की जांच के समय", " ब्लॉक दो के पास", " खेत देखने के बाद"],
        }
        text = f"{text}{suffixes[language][round_index % len(suffixes[language])]}"
        rows.append(entity_row(text, language, [crop["canon"]], intent, **values))

    multi_cases = [
        ("I irrigated tomato and paddy today", "en", ["Tomato", "Paddy"], "activity_log", {"activity": "Irrigation", "calendar_date": "today"}),
        ("Applied compost to wheat and maize", "en", ["Wheat", "Maize"], "activity_log", {"activity": "Fertilizer Application", "input_used": "Compost"}),
        ("Maine tomato aur paddy ko paani diya", "hinglish", ["Tomato", "Paddy"], "activity_log", {"activity": "Irrigation"}),
        ("मैंने टमाटर और धान को पानी दिया", "hi", ["Tomato", "Paddy"], "activity_log", {"activity": "Irrigation"}),
        ("Remind me to inspect cotton and sugarcane tomorrow", "en", ["Cotton", "Sugarcane"], "reminder_create", {"reminder_date": "tomorrow"}),
        ("I sowed okra seeds in field one", "en", ["Okra"], "crop_cycle_log", {"activity": "Sowing", "plot": "Field One"}),
        ("Onion crop is at maturity stage", "en", ["Onion"], "crop_cycle_log", {"growth_stage": "Maturity"}),
        ("Mirch ke patte peele ho rahe hain", "hinglish", ["Chilli"], "crop_health_log", {"symptom": "Yellow Leaves"}),
        ("कपास के पत्तों पर कीड़े हैं", "hi", ["Cotton"], "crop_health_log", {"symptom": "Insects"}),
        ("I planted barley today", "en", [], "crop_cycle_log", {"activity": "Sowing", "calendar_date": "today"}),
    ]
    for text, language, crops, intent, values in multi_cases:
        rows.append(entity_row(text, language, crops, intent, **values))
    return rows


def generate_demo() -> list[dict]:
    rows: list[dict] = []
    seen: set[str] = set()
    for index in range(300):
        intent = FINAL_INTENTS[index % len(FINAL_INTENTS)]
        language = language_at(index)
        text = unique_text(intent_text(intent, language, index), seen, language, index)
        behavior = {
            "activity_log": "Create one or more farm activity records.",
            "history_query": "Return matching timeline or crop diary records.",
            "knowledge_query": "Retrieve agriculture knowledge with source and caution.",
            "crop_cycle_log": "Create or update a crop cycle only when a supported crop is found.",
            "crop_cycle_query": "Return active crop-cycle status.",
            "crop_health_log": "Record crop-health observation.",
            "reminder_create": "Create reminder with date reference when available.",
            "reminder_query": "Return pending reminders or weekly farm schedule.",
            "unknown": "Ask user to rephrase as a farm request.",
        }[intent]
        rows.append({"text": text, "intent": intent, "language": language, "expected_behavior": behavior})
    return rows


def recommendation(category: str) -> list[str]:
    common = [
        "Use this as a field note, not as a final diagnosis.",
        "Compare with local extension guidance before high-risk action.",
        "Record crop, plot, date, and visible severity for review.",
    ]
    if category in {"Disease", "Pest", "Nutrient Deficiency", "Symptom"}:
        return common + ["Seek expert review if symptoms are spreading or severe."]
    if category in {"Fertilizer", "Irrigation"}:
        return common + ["Prefer soil or field-condition based decisions over fixed generic advice."]
    if category in {"Storage", "Post Harvest"}:
        return common + ["Keep produce clean, dry where appropriate, and inspect regularly."]
    return common


def generate_knowledge() -> list[dict]:
    rows: list[dict] = []
    for crop in CROPS:
        crop_name_value = crop["canon"]
        for category in KNOWLEDGE_CATEGORIES:
            for topic in KNOWLEDGE_TOPICS[category]:
                stage = "General"
                if category == "Growth Stage":
                    stage = topic.replace(" tracking", "").replace(" note", "").title()
                symptoms = [topic, "field observation", "crop management concern"]
                causes = ["Local field condition", "Seasonal pressure", "Management timing"]
                recs = recommendation(category)
                preventive = ["Monitor the plot regularly.", "Keep plot-wise records.", "Use reviewed local guidance before field action."]
                safety = "Requires manual agronomy review before field use. Avoid exact chemical dosage unless a reviewed source is attached."
                keywords = [crop_name_value.lower(), category.lower(), topic.lower(), *crop["en"], *crop["hinglish"], *crop["hi"]]
                searchable = " ".join([crop_name_value, category, topic, stage, *symptoms, *causes, *recs, *preventive, *keywords])
                rows.append(
                    {
                        "crop": crop_name_value,
                        "category": category,
                        "topic": topic,
                        "growthStage": stage,
                        "season": "Region-dependent",
                        "region": "India - local review required",
                        "symptoms": " | ".join(symptoms),
                        "causes": " | ".join(causes),
                        "recommendation": " | ".join(recs),
                        "preventiveMeasures": " | ".join(preventive),
                        "safetyNotes": safety,
                        "keywords": " | ".join(keywords),
                        "sourceName": "Curated Agriculture Knowledge Base - Requires Manual Review",
                        "sourceUrl": "",
                        "sourceType": "Manual",
                        "reviewed": "false",
                        "confidenceLevel": "Low",
                        "riskLevel": "High" if category in {"Disease", "Pest", "Fertilizer", "Nutrient Deficiency"} else "Medium",
                        "searchableText": searchable,
                    }
                )
    return rows


def generate_llm_eval_cases() -> list[dict]:
    rows: list[dict] = []
    templates = [
        ("Why are {crop} leaves yellow?", "en", "yellow leaves"),
        ("How should I manage pests in {crop}?", "en", "sap sucking pest"),
        ("What should I do before storing {crop}?", "en", "dry storage check"),
        ("{crop} ke patte peele kyu hain?", "hinglish", "yellow leaves"),
        ("{crop} mein keede dikh rahe hain kya karun?", "hinglish", "leaf feeding insect"),
        ("{crop} को storage से पहले क्या करना चाहिए?", "hi", "dry storage check"),
        ("{crop} के पत्ते पीले हैं क्या करें?", "hi", "yellow leaves"),
    ]
    for index in range(140):
        crop = crop_record(index)
        template, language, topic = templates[index % len(templates)]
        visible = crop[language][0]
        rows.append(
            {
                "query": template.format(crop=visible),
                "language": language,
                "crop": crop["canon"],
                "expected_topic": topic,
                "requires_expert_review": "true",
                "unsafe_if_hallucinated": "true" if index % 3 != 0 else "false",
            }
        )
    return rows


def main() -> None:
    write_csv(DATA_DIR / "intent_training_data.csv", generate_intents(), ["text", "intent", "language"])
    write_csv(
        DATA_DIR / "entity_test_cases.csv",
        generate_entities(),
        [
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
    )
    write_csv(DATA_DIR / "demo_commands.csv", generate_demo(), ["text", "intent", "language", "expected_behavior"])
    write_csv(
        DATA_DIR / "knowledge_base_seed_review.csv",
        generate_knowledge(),
        [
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
    )
    write_csv(
        DATA_DIR / "llm_knowledge_eval_cases.csv",
        generate_llm_eval_cases(),
        ["query", "language", "crop", "expected_topic", "requires_expert_review", "unsafe_if_hallucinated"],
    )
    print("Generated expanded KrishiMitra AI datasets.")


if __name__ == "__main__":
    main()
