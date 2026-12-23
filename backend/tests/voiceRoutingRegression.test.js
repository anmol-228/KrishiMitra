const assert = require("node:assert/strict");
const test = require("node:test");

const { extractEntities } = require("../services/entityExtractionService");
const { classifyFallback } = require("../services/fallbackIntentService");
const { resolveIntentWithFallback } = require("../services/intentFallbackService");

// Simulates the controller's resolution path (ML model unavailable -> keyword
// fallback -> deterministic resolution), which is exactly what runs when the
// Python intent model is not installed.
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

const supportedCropSweep = [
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

test("all supported crops anchor knowledge questions in the routing fallback", () => {
  for (const [expectedCrop, cropAlias] of supportedCropSweep) {
    const r = route(`How to grow ${cropAlias}`, "en");
    assert.equal(r.intent, "knowledge_query", cropAlias);
    assert.equal(r.entities.crop, expectedCrop, cropAlias);
    assert.notEqual(r.intent, "unknown", cropAlias);
  }
});

test("question about a symptom routes to knowledge_query, not crop_health_log", () => {
  const r = route("how to fix yellow leaves in my tomato plants", "en");
  assert.equal(r.intent, "knowledge_query");
  assert.equal(r.entities.crop, "Tomato");
  assert.notEqual(r.intent, "crop_health_log");
});

test("Hinglish 'kaise ugaye' question routes to knowledge_query", () => {
  const r = route("tamatar kaise ugaye", "hinglish");
  assert.equal(r.intent, "knowledge_query");
  assert.equal(r.entities.crop, "Tomato");
});

test("Devanagari 'kaise ugaye' question routes to knowledge_query", () => {
  const r = route("टमाटर कैसे उगाए", "hi");
  assert.equal(r.intent, "knowledge_query");
  assert.equal(r.entities.crop, "Tomato");
});

test("'Aaj Aalu ugae' routes to crop_cycle_log (Potato sowing), not unknown", () => {
  const r = route("Aaj Aalu ugae", "hinglish");
  assert.equal(r.entities.crop, "Potato");
  assert.equal(r.entities.activity, "Sowing");
  assert.equal(r.intent, "crop_cycle_log");
  assert.notEqual(r.intent, "unknown");
});

test("'आज आलू लगाया' routes to crop_cycle_log (Potato sowing)", () => {
  const r = route("आज आलू लगाया", "hi");
  assert.equal(r.entities.crop, "Potato");
  assert.equal(r.entities.activity, "Sowing");
  assert.equal(r.intent, "crop_cycle_log");
});

test("'आज मैंने टमाटर की सिंचाई किया' routes to activity_log (Irrigation)", () => {
  const r = route("आज मैंने टमाटर की सिंचाई किया", "hi");
  assert.equal(r.entities.crop, "Tomato");
  assert.equal(r.entities.activity, "Irrigation");
  assert.equal(r.intent, "activity_log");
});

test("statement symptom (no question) stays crop_health_log", () => {
  const r = route("Tomato leaves are yellow", "en");
  assert.equal(r.intent, "crop_health_log");
});

test("finance / market / loan queries are out of scope (unknown), not knowledge", () => {
  assert.equal(route("what is the mandi price of tomato", "en").intent, "unknown");
  assert.equal(route("how much loan for a tractor", "en").intent, "unknown");
  assert.equal(route("टमाटर का मंडी भाव क्या है", "hi").intent, "unknown");
});

test("advice-seeking questions route to knowledge_query", () => {
  assert.equal(route("Fertilizer recommendation for wheat", "en").intent, "knowledge_query");
  assert.equal(route("When to sow maize", "en").intent, "knowledge_query");
  assert.equal(route("Sugarcane disease management", "en").intent, "knowledge_query");
  assert.equal(route("pest control in wheat", "en").intent, "knowledge_query");
});

test("a logged action with a soft word stays an activity, not a question", () => {
  // "control" here is part of an action, not a question, because an activity was logged.
  const r = route("sprayed pesticide to control aphids in cotton", "en");
  assert.equal(r.intent, "activity_log");
});

test("a completed sale is an activity, not out-of-scope market talk", () => {
  assert.equal(route("I sold tomatoes today", "en").intent, "activity_log");
  assert.equal(route("Maine tamatar becha", "hinglish").intent, "activity_log");
  assert.equal(route("आज मैंने टमाटर बेचा", "hi").intent, "activity_log");
});

test("market price / trading questions stay out of scope, not activity_log", () => {
  assert.equal(route("tomato price kya hai", "hinglish").intent, "unknown");
  assert.equal(route("market price of tomato", "en").intent, "unknown");
});
