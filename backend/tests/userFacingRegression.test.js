const assert = require("node:assert/strict");
const test = require("node:test");

const { processVoice } = require("../controllers/voiceController");

const DEVANAGARI = /[ऀ-ॿ]/;

function callProcessVoice(body) {
  return new Promise((resolve, reject) => {
    const req = { body };
    const res = {
      json: (payload) => resolve(payload),
      status: () => res
    };
    processVoice(req, res, reject);
  });
}

test("'What are my reminders?' -> en / reminder_query / query / not saved / English message", async () => {
  const r = await callProcessVoice({ text: "What are my reminders?", language: "en" });
  assert.equal(r.detectedInputLanguage, "en");
  assert.equal(r.responseLanguage, "en");
  assert.equal(r.intent, "reminder_query");
  assert.equal(r.actionType, "query");
  assert.equal(r.saved, false);
  assert.ok(!DEVANAGARI.test(r.userMessage), "English reply should not contain Devanagari");
});

test("'मेरे रिमाइंडर दिखाओ' -> hi / reminder_query / query / not saved / Hindi message", async () => {
  const r = await callProcessVoice({ text: "मेरे रिमाइंडर दिखाओ", language: "hi" });
  assert.equal(r.detectedInputLanguage, "hi");
  assert.equal(r.responseLanguage, "hi");
  assert.equal(r.intent, "reminder_query");
  assert.equal(r.actionType, "query");
  assert.equal(r.saved, false);
  assert.ok(DEVANAGARI.test(r.userMessage), "Hindi reply should contain Devanagari");
});

test("'How to fix waterlogging in mango?' -> en / knowledge_query / answer / not saved", async () => {
  const r = await callProcessVoice({ text: "How to fix waterlogging in mango?", language: "en" });
  assert.equal(r.detectedInputLanguage, "en");
  assert.equal(r.responseLanguage, "en");
  assert.equal(r.intent, "knowledge_query");
  assert.equal(r.actionType, "answer");
  assert.equal(r.saved, false);
  assert.ok(r.userMessage.length > 0);
});

test("'आम में जलभराव कैसे ठीक करें?' -> hi / knowledge_query / answer / not saved", async () => {
  const r = await callProcessVoice({ text: "आम में जलभराव कैसे ठीक करें?", language: "hi" });
  assert.equal(r.detectedInputLanguage, "hi");
  assert.equal(r.responseLanguage, "hi");
  assert.equal(r.intent, "knowledge_query");
  assert.equal(r.actionType, "answer");
  assert.equal(r.saved, false);
});

test("'tamatar ke patte peele kyu hain' -> hinglish / knowledge_query / answer / not saved", async () => {
  const r = await callProcessVoice({ text: "tamatar ke patte peele kyu hain", language: "hinglish" });
  assert.equal(r.detectedInputLanguage, "hinglish");
  assert.equal(r.responseLanguage, "hinglish");
  assert.equal(r.intent, "knowledge_query");
  assert.equal(r.actionType, "answer");
  assert.equal(r.saved, false);
});

test("'I irrigated tomato today' -> en / activity_log / save / saved / English message", async () => {
  const r = await callProcessVoice({ text: "I irrigated tomato today", language: "en" });
  assert.equal(r.detectedInputLanguage, "en");
  assert.equal(r.responseLanguage, "en");
  assert.equal(r.intent, "activity_log");
  assert.equal(r.actionType, "save");
  assert.equal(r.saved, true);
  assert.ok(!DEVANAGARI.test(r.userMessage));
});

test("'आज मैंने टमाटर की सिंचाई किया' -> hi / activity_log / save / saved / Hindi message", async () => {
  const r = await callProcessVoice({ text: "आज मैंने टमाटर की सिंचाई किया", language: "hi" });
  assert.equal(r.detectedInputLanguage, "hi");
  assert.equal(r.responseLanguage, "hi");
  assert.equal(r.intent, "activity_log");
  assert.equal(r.actionType, "save");
  assert.equal(r.saved, true);
  assert.ok(DEVANAGARI.test(r.userMessage));
});

test("'Kal tamatar ko paani dena hai' -> hinglish / reminder_create / save / saved / Hinglish message", async () => {
  const r = await callProcessVoice({ text: "Kal tamatar ko paani dena hai", language: "hinglish" });
  assert.equal(r.detectedInputLanguage, "hinglish");
  assert.equal(r.responseLanguage, "hinglish");
  assert.equal(r.intent, "reminder_create");
  assert.equal(r.actionType, "save");
  assert.equal(r.saved, true);
  assert.ok(!DEVANAGARI.test(r.userMessage), "Hinglish reply should stay in Latin script");
});

test("'Aaj Aalu ugae' -> crop_cycle_log (Potato, Sowing) regardless of ML confidence", async () => {
  const r = await callProcessVoice({ text: "Aaj Aalu ugae", language: "hinglish" });
  assert.equal(r.intent, "crop_cycle_log");
  assert.equal(r.actionType, "save");
  assert.equal(r.saved, true);
  assert.equal(r.entities.crop, "Potato");
});

test("'I planted potato today' -> crop_cycle_log too (same real-world action as Hinglish 'ugae', consistent across languages)", async () => {
  const r = await callProcessVoice({ text: "I planted potato today", language: "en" });
  assert.equal(r.intent, "crop_cycle_log");
  assert.equal(r.actionType, "save");
  assert.equal(r.saved, true);
  assert.equal(r.entities.crop, "Potato");
});
