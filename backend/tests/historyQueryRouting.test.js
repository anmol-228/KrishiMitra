const assert = require("node:assert/strict");
const test = require("node:test");

const { processVoice } = require("../controllers/voiceController");
const { containsForbiddenWording } = require("../services/farmerAnswerSanitizer");

// Minimal Express-style req/res mock, same pattern as responseActionType.test.js.
function callProcessVoice(body) {
  return new Promise((resolve, reject) => {
    const req = { body };
    const res = { json: (payload) => resolve(payload), status: () => res };
    processVoice(req, res, reject);
  });
}

function uniqueUserId(label) {
  return `history-test-${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// This is the exact farmer-reported bug: a Hindi "when did I do X" question
// must never be answered from the knowledge base — it is a memory lookup.
test("Hindi 'मैंने सिंचाई कब किया था' routes to history_query, not knowledge_query", async () => {
  const result = await callProcessVoice({ text: "मैंने सिंचाई कब किया था", language: "hi" });
  assert.equal(result.intent, "history_query");
  assert.equal(result.actionType, "query");
  assert.equal(result.saved, false);
});

test("Hinglish 'maine sinchai kab ki thi' routes to history_query", async () => {
  const result = await callProcessVoice({ text: "maine sinchai kab ki thi", language: "hinglish" });
  assert.equal(result.intent, "history_query");
});

test("English 'When did I irrigate?' routes to history_query", async () => {
  const result = await callProcessVoice({ text: "When did I irrigate?", language: "en" });
  assert.equal(result.intent, "history_query");
});

test("Crop-specific history 'टमाटर में सिंचाई कब की थी' still routes to history_query, not knowledge_query", async () => {
  const result = await callProcessVoice({ text: "टमाटर में सिंचाई कब की थी", language: "hi" });
  assert.equal(result.intent, "history_query");
});

test("save irrigation then ask when it was done in the same user session", async () => {
  const userId = uniqueUserId("save-then-query");

  const save = await callProcessVoice({ text: "मैंने टमाटर में सिंचाई की", language: "hi", userId });
  assert.equal(save.intent, "activity_log");
  assert.equal(save.saved, true);

  const query = await callProcessVoice({ text: "मैंने सिंचाई कब किया था", language: "hi", userId });
  assert.equal(query.intent, "history_query");
  assert.equal(query.saved, false);
  // Farmer gets a direct answer, not a KB "no strong match" message.
  assert.match(query.userMessage, /सिंचाई/);
  assert.doesNotMatch(query.userMessage, /ज्ञान-आधार|knowledge base/i);
});

test("no matching record for an activity never logged yields a graceful no-record answer, not a KB miss", async () => {
  const userId = uniqueUserId("no-record");
  const result = await callProcessVoice({ text: "गेहूं में दवा कब डाली थी", language: "hi", userId });
  assert.equal(result.intent, "history_query");
  assert.equal(result.saved, false);
  assert.doesNotMatch(result.userMessage, /ज्ञान-आधार|knowledge base|मजबूत मिलान/i);
});

test("a genuine knowledge question still routes to knowledge_query after the history fix", async () => {
  const result = await callProcessVoice({ text: "टमाटर के पत्ते पीले क्यों हो रहे हैं?", language: "hi" });
  assert.equal(result.intent, "knowledge_query");
  assert.equal(result.actionType, "answer");
});

test("unknown chit-chat does not hit the knowledge base", async () => {
  const result = await callProcessVoice({ text: "hello how are you", language: "en" });
  assert.equal(result.intent, "unknown");
  assert.equal(result.actionType, "unknown");
});

test("history answers never leak raw IDs, scores, or JSON to the farmer", async () => {
  const userId = uniqueUserId("no-leak");
  await callProcessVoice({ text: "मैंने आलू में खाद डाली", language: "hi", userId });
  const result = await callProcessVoice({ text: "मेरे पिछले काम दिखाओ", language: "hi", userId });
  assert.equal(result.intent, "history_query");
  assert.equal(containsForbiddenWording(result.userMessage), false);
  assert.doesNotMatch(result.userMessage, /[{}]/);
  assert.doesNotMatch(result.userMessage, /_id|ObjectId/i);
});

test("history answer localizes crop/activity instead of leaking English canonical values into Hindi", async () => {
  const userId = uniqueUserId("localized");
  await callProcessVoice({ text: "मैंने टमाटर में सिंचाई की", language: "hi", userId });
  const result = await callProcessVoice({ text: "मैंने सिंचाई कब किया था", language: "hi", userId });
  assert.doesNotMatch(result.userMessage, /\bIrrigation\b/);
  assert.doesNotMatch(result.userMessage, /\bTomato\b/);
});
