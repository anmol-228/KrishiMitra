const assert = require("node:assert/strict");
const test = require("node:test");

const { extractEntities } = require("../services/entityExtractionService");

const cases = [
  {
    text: "I irrigated tomatoes today.",
    language: "en",
    intent: "activity_log",
    expected: { crop: "Tomato", activity: "Irrigation", dateReference: "today" }
  },
  {
    text: "Applied 5 kg urea to paddy.",
    language: "en",
    intent: "activity_log",
    expected: { crop: "Paddy", activity: "Fertilizer Application", inputUsed: "Urea", quantity: 5, quantityUnit: "kg" }
  },
  {
    text: "Sprayed 2 litres pesticide on wheat.",
    language: "en",
    intent: "activity_log",
    expected: { crop: "Wheat", activity: "Pesticide Spray", inputUsed: "Pesticide", quantity: 2, quantityUnit: "litres" }
  },
  {
    text: "I sowed tomato seeds in field one.",
    language: "en",
    intent: "crop_cycle_log",
    expected: { crop: "Tomato", activity: "Sowing", plot: "Field One" }
  },
  {
    text: "Tomato crop is flowering.",
    language: "en",
    intent: "crop_cycle_log",
    expected: { crop: "Tomato", growthStage: "Flowering" }
  },
  {
    text: "Tomato leaves are turning yellow.",
    language: "en",
    intent: "crop_health_log",
    expected: { crop: "Tomato", symptom: "Yellow Leaves" }
  },
  {
    text: "Remind me to irrigate tomatoes tomorrow.",
    language: "en",
    intent: "reminder_create",
    expected: { crop: "Tomato", activity: "Irrigation", dateReference: "tomorrow" }
  },
  {
    text: "Maine paddy mein 5 kg urea dala.",
    language: "hinglish",
    intent: "activity_log",
    expected: { crop: "Paddy", activity: "Fertilizer Application", inputUsed: "Urea", quantity: 5, quantityUnit: "kg" }
  },
  {
    text: "Tomato ke patte peele ho rahe hain.",
    language: "hinglish",
    intent: "crop_health_log",
    expected: { crop: "Tomato", symptom: "Yellow Leaves" }
  },
  {
    text: "मैंने धान में 5 किलो यूरिया डाला।",
    language: "hi",
    intent: "activity_log",
    expected: { crop: "Paddy", activity: "Fertilizer Application", inputUsed: "Urea", quantity: 5, quantityUnit: "किलो" }
  },
  {
    text: "I planted Barley today.",
    language: "en",
    intent: "crop_cycle_log",
    expected: { crop: "", activity: "Sowing", dateReference: "today" }
  },
  {
    text: "I irrigated tomato and paddy today.",
    language: "en",
    intent: "activity_log",
    expected: { crop: "Tomato", activity: "Irrigation", dateReference: "today" },
    expectedCrops: ["Tomato", "Paddy"]
  },
  {
    text: "Applied 2 bags compost to cotton.",
    language: "en",
    intent: "activity_log",
    expected: { crop: "Cotton", activity: "Fertilizer Application", inputUsed: "Compost", quantity: 2, quantityUnit: "bags" }
  },
  {
    text: "Maine pyaz aur mirch ko paani diya.",
    language: "hinglish",
    intent: "activity_log",
    expected: { crop: "Onion", activity: "Irrigation" },
    expectedCrops: ["Onion", "Chilli"]
  },
  {
    text: "मैंने कपास और गन्ना को पानी दिया।",
    language: "hi",
    intent: "activity_log",
    expected: { crop: "Cotton", activity: "Irrigation" },
    expectedCrops: ["Cotton", "Sugarcane"]
  }
];

test("extractEntities handles required multilingual farm commands", () => {
  for (const item of cases) {
    const actual = extractEntities(item.text, { language: item.language, intent: item.intent });
    for (const [key, value] of Object.entries(item.expected)) {
      assert.equal(actual[key], value, `${item.text} should extract ${key}`);
    }
    if (item.expectedCrops) {
      assert.deepEqual(actual.crops, item.expectedCrops, `${item.text} should extract all crops`);
    }
    assert.equal(actual.language, item.language);
  }
});

const hinglishCases = [
  { text: "Aaj Maine tamatar ki sinchai Kiya", crop: "Tomato", activity: "Irrigation", dateReference: "today" },
  { text: "Aaj maine tamatar ki sinchai ki", crop: "Tomato", activity: "Irrigation", dateReference: "today" },
  { text: "Aaj tomato ko paani diya", crop: "Tomato", activity: "Irrigation", dateReference: "today" },
  { text: "Maine gehu ko paani diya", crop: "Wheat", activity: "Irrigation" },
  { text: "Maine paddy mein irrigation kiya", crop: "Paddy", activity: "Irrigation" },
  { text: "Maine pyaz ki sinchai ki", crop: "Onion", activity: "Irrigation" },
  { text: "Maine pyaaz ki sinchai ki", crop: "Onion", activity: "Irrigation" },
  { text: "Tamatar ke patte peele ho rahe hain", crop: "Tomato", symptom: "Yellow Leaves" }
];

test("extractEntities understands Hinglish irrigation and crop aliases", () => {
  for (const item of hinglishCases) {
    const actual = extractEntities(item.text, { language: "hinglish", intent: "activity_log" });
    if (item.crop) assert.equal(actual.crop, item.crop, `${item.text} crop`);
    if (item.activity) assert.equal(actual.activity, item.activity, `${item.text} activity`);
    if (item.symptom) assert.equal(actual.symptom, item.symptom, `${item.text} symptom`);
    if (item.dateReference) assert.equal(actual.dateReference, item.dateReference, `${item.text} date`);
  }
});
