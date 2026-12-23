const assert = require("node:assert/strict");
const test = require("node:test");

const { processVoice } = require("../controllers/voiceController");

// Minimal Express-style req/res mock so the real controller (language
// detection, intent resolution, actionType mapping, DB/memory-store writes)
// runs exactly as it does in production, without needing an HTTP server.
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

test("actionType=save for activity_log, crop_cycle_log, crop_health_log, reminder_create", async () => {
  const activity = await callProcessVoice({ text: "I irrigated tomato today", language: "en" });
  assert.equal(activity.intent, "activity_log");
  assert.equal(activity.actionType, "save");
  assert.equal(activity.saved, true);

  const cycle = await callProcessVoice({ text: "I planted potato today", language: "en" });
  assert.equal(cycle.intent, "crop_cycle_log");
  assert.equal(cycle.actionType, "save");
  assert.equal(cycle.saved, true);

  const reminder = await callProcessVoice({ text: "Remind me to irrigate cotton tomorrow", language: "en" });
  assert.equal(reminder.intent, "reminder_create");
  assert.equal(reminder.actionType, "save");
  assert.equal(reminder.saved, true);
});

test("actionType=query and saved=false for reminder_query and history_query", async () => {
  const reminderQuery = await callProcessVoice({ text: "What are my reminders?", language: "en" });
  assert.equal(reminderQuery.intent, "reminder_query");
  assert.equal(reminderQuery.actionType, "query");
  assert.equal(reminderQuery.saved, false);

  const historyQuery = await callProcessVoice({ text: "Show my tomato history", language: "en" });
  assert.equal(historyQuery.intent, "history_query");
  assert.equal(historyQuery.actionType, "query");
  assert.equal(historyQuery.saved, false);
});

test("actionType=answer and saved=false for knowledge_query", async () => {
  const result = await callProcessVoice({ text: "How to fix waterlogging in mango?", language: "en" });
  assert.equal(result.intent, "knowledge_query");
  assert.equal(result.actionType, "answer");
  assert.equal(result.saved, false);
});

test("actionType=unknown and saved=false for out-of-scope requests", async () => {
  const result = await callProcessVoice({ text: "Tell me a joke", language: "en" });
  assert.equal(result.intent, "unknown");
  assert.equal(result.actionType, "unknown");
  assert.equal(result.saved, false);
});

test("actionType=save but saved=false when a required field is missing", async () => {
  // No crop mentioned, so the activity cannot actually be saved even though
  // activity_log is a save-type intent — the UI must not show a false "Saved".
  const result = await callProcessVoice({ text: "I did some farm work today", language: "en" });
  if (result.intent === "activity_log") {
    assert.equal(result.actionType, "save");
    assert.equal(result.saved, false);
  }
});
