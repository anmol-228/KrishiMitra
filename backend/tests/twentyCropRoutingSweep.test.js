const assert = require("node:assert/strict");
const test = require("node:test");

const { extractEntities } = require("../services/entityExtractionService");
const { classifyFallback } = require("../services/fallbackIntentService");
const { resolveIntentWithFallback } = require("../services/intentFallbackService");

function route(text, language = "en") {
  const entities = extractEntities(text, { language, intent: "unknown" });
  const ml = classifyFallback(text);
  const resolved = resolveIntentWithFallback({
    text,
    language,
    mlIntent: ml.intent,
    confidence: ml.confidence,
    entities
  });
  return { ...resolved, entities };
}

const crops = [
  ["Tomato", "tomato"],
  ["Paddy", "paddy"],
  ["Wheat", "wheat"],
  ["Potato", "potato"],
  ["Maize", "maize"],
  ["Cotton", "cotton"],
  ["Sugarcane", "sugarcane"],
  ["Onion", "onion"],
  ["Chilli", "chilli"],
  ["Mustard", "mustard"],
  ["Soybean", "soybean"],
  ["Groundnut", "groundnut"],
  ["Brinjal", "brinjal"],
  ["Cabbage", "cabbage"],
  ["Cauliflower", "cauliflower"],
  ["Banana", "banana"],
  ["Mango", "mango"],
  ["Gram", "gram"],
  ["Pea", "pea"],
  ["Okra", "okra"]
];

test("20-crop knowledge routing sweep stays in agriculture scope", () => {
  for (const [expectedCrop, alias] of crops) {
    const result = route(`How to grow ${alias}`, "en");
    assert.equal(result.intent, "knowledge_query", alias);
    assert.equal(result.entities.crop, expectedCrop, alias);
  }
});

test("20-crop sweep includes activity, crop-cycle, reminder, and out-of-scope guards", () => {
  const activity = route("I irrigated cotton today", "en");
  assert.equal(activity.intent, "activity_log");
  assert.equal(activity.entities.crop, "Cotton");
  assert.equal(activity.entities.activity, "Irrigation");

  const cycle = route("Aaj Aalu ugae", "hinglish");
  assert.equal(cycle.intent, "crop_cycle_log");
  assert.equal(cycle.entities.crop, "Potato");
  assert.equal(cycle.entities.activity, "Sowing");

  const reminder = route("Kal tamatar ko paani dena hai", "hinglish");
  assert.equal(reminder.intent, "reminder_create");
  assert.equal(reminder.entities.crop, "Tomato");
  assert.equal(reminder.entities.activity, "Irrigation");

  const outOfScope = route("what is the mandi price of wheat", "en");
  assert.equal(outOfScope.intent, "unknown");
  assert.equal(outOfScope.intentSource, "out_of_scope");
});
