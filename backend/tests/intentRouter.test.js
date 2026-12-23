const assert = require("node:assert/strict");
const test = require("node:test");

const { extractEntities } = require("../services/entityExtractionService");
const { inferIntentFromEntities } = require("../services/intentRouter");

function infer(text) {
  const entities = extractEntities(text, { language: "hinglish", intent: "unknown" });
  return inferIntentFromEntities(entities, text);
}

test("infers activity_log from crop + activity when classifier is unsure", () => {
  assert.equal(infer("Aaj Maine tamatar ki sinchai Kiya"), "activity_log");
  assert.equal(infer("Maine gehu ko paani diya"), "activity_log");
  assert.equal(infer("Maine paddy mein irrigation kiya"), "activity_log");
});

test("infers crop_health_log from crop + symptom", () => {
  assert.equal(infer("Tamatar ke patte peele ho rahe hain"), "crop_health_log");
});

test("infers reminder_create from crop + reminder phrasing", () => {
  assert.equal(infer("Kal tamatar ko paani dena hai"), "reminder_create");
});

test("infers knowledge_query from crop + question", () => {
  // Explicit question ("kyu") about a symptom seeks knowledge, not a health log.
  assert.equal(infer("Tamatar ke patte peele kyu ho rahe hain"), "knowledge_query");
  assert.equal(infer("Tomato ki sinchai kaise karein"), "knowledge_query");
  assert.equal(infer("tamatar kaise ugaye"), "knowledge_query");
});

test("handles Devanagari activity and knowledge commands", () => {
  assert.equal(infer("आज मैंने टमाटर की सिंचाई किया"), "activity_log");
  assert.equal(infer("टमाटर कैसे उगाए"), "knowledge_query");
});

function entitiesFor(text) {
  return extractEntities(text, { language: "hi", intent: "activity_log" });
}

test("extracts Devanagari activity command fully", () => {
  const e = entitiesFor("आज मैंने टमाटर की सिंचाई किया");
  assert.equal(e.crop, "Tomato");
  assert.equal(e.activity, "Irrigation");
  assert.equal(e.dateReference, "today");
});

test("returns null when there is no crop to anchor on", () => {
  const entities = extractEntities("hello there", { language: "en", intent: "unknown" });
  assert.equal(inferIntentFromEntities(entities, "hello there"), null);
});
