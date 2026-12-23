const assert = require("node:assert/strict");
const test = require("node:test");

const { processVoice } = require("../controllers/voiceController");
const { extractEntities } = require("../services/entityExtractionService");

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

test("field extraction returns normalized fieldNumber and all crops", () => {
  const actual = extractEntities("Field 2 mein potato aur pea lagaya", { language: "hinglish", intent: "crop_cycle_log" });
  assert.equal(actual.fieldNumber, "2");
  assert.equal(actual.fieldName, "Field 2");
  assert.deepEqual(actual.crops, ["Potato", "Pea"]);
});

test("multi-crop crop-cycle command creates one user-scoped cycle per crop", async () => {
  const userId = `test_user_crop_${Date.now()}`;
  const result = await callProcessVoice({
    text: "Field 2 mein potato aur pea lagaya",
    language: "hinglish",
    userId
  });

  assert.equal(result.intent, "crop_cycle_log");
  assert.equal(result.actionType, "save");
  assert.equal(result.userId, userId);
  assert.equal(result.entities.fieldNumber, "2");
  assert.deepEqual(result.entities.crops, ["Potato", "Pea"]);
  assert.equal(Array.isArray(result.data), true);
  assert.equal(result.data.length, 2);
  assert.deepEqual(result.data.map((item) => item.crop), ["Potato", "Pea"]);
  assert.ok(result.data.every((item) => item.userId === userId));
});

test("user-specific reminder queries do not show another guest user's data", async () => {
  const userA = `test_user_a_${Date.now()}`;
  const userB = `test_user_b_${Date.now()}`;

  const created = await callProcessVoice({
    text: "Kal field 1 mein potato ko paani dena hai",
    language: "hinglish",
    userId: userA
  });
  assert.equal(created.intent, "reminder_create");
  assert.equal(created.saved, true);

  const userBQuery = await callProcessVoice({
    text: "What are my reminders?",
    language: "en",
    userId: userB
  });
  assert.equal(userBQuery.intent, "reminder_query");
  assert.equal(userBQuery.actionType, "query");
  assert.equal(Array.isArray(userBQuery.data), true);
  assert.equal(userBQuery.data.length, 0);
});

