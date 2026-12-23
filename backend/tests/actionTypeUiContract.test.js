const assert = require("node:assert/strict");
const test = require("node:test");

const { processVoice } = require("../controllers/voiceController");
const { containsForbiddenWording } = require("../services/farmerAnswerSanitizer");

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

// UI contract the frontend relies on for card title/button per intent (see
// spec Phase 8): knowledge_query -> answer/ask_another_question,
// reminder_query/history_query -> query/ask_again,
// activity_log/crop_cycle_log/crop_health_log/reminder_create ->
// save/record_another.
const CONTRACT = {
  knowledge_query: { actionType: "answer", saved: false, buttonHint: "ask_another_question" },
  reminder_query: { actionType: "query", saved: false, buttonHint: "ask_again" },
  history_query: { actionType: "query", saved: false, buttonHint: "ask_again" },
  activity_log: { actionType: "save", saved: true, buttonHint: "record_another" },
  reminder_create: { actionType: "save", saved: true, buttonHint: "record_another" }
};

const PHRASES = {
  knowledge_query: "How to protect potato crop from disease?",
  reminder_query: "What are my reminders?",
  history_query: "Show my tomato history",
  activity_log: "I irrigated tomato today",
  reminder_create: "Remind me to irrigate cotton tomorrow"
};

for (const [intent, expected] of Object.entries(CONTRACT)) {
  test(`${intent} UI contract: actionType=${expected.actionType}, saved=${expected.saved}, buttonHint=${expected.buttonHint}`, async () => {
    const result = await callProcessVoice({ text: PHRASES[intent], language: "en" });
    assert.equal(result.intent, intent, `expected intent ${intent}, got ${result.intent}`);
    assert.equal(result.actionType, expected.actionType);
    assert.equal(result.saved, expected.saved);
    assert.equal(result.buttonHint, expected.buttonHint);
  });
}

test("knowledge_query never has saved=true or a record_another buttonHint", async () => {
  const result = await callProcessVoice({ text: "How to protect potato crop from disease?", language: "en" });
  assert.equal(result.saved, false);
  assert.notEqual(result.buttonHint, "record_another");
});

test("reminder_query never has a save-flavored buttonHint", async () => {
  const result = await callProcessVoice({ text: "What are my reminders?", language: "en" });
  assert.equal(result.saved, false);
  assert.notEqual(result.buttonHint, "record_another");
});

test("knowledge_query userMessage never contains forbidden internal wording", async () => {
  const cases = [
    "How to protect potato crop from disease?",
    "How to fix waterlogging in mango?"
  ];
  for (const text of cases) {
    const result = await callProcessVoice({ text, language: "en" });
    assert.equal(
      containsForbiddenWording(result.userMessage),
      false,
      `forbidden wording leaked for "${text}": ${result.userMessage}`
    );
  }
});
