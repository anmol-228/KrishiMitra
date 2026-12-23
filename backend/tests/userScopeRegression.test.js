const assert = require("node:assert/strict");
const test = require("node:test");

// Keep these tests hermetic: no Python subprocesses for retrieval, in-memory store only.
process.env.ENABLE_SEMANTIC_KB = "false";

const { processVoice } = require("../controllers/voiceController");
const reminderController = require("../controllers/reminderController");
const cropCycleController = require("../controllers/cropCycleController");
const memoryStore = require("../services/memoryStore");
const { scopedUserId, primitiveFilter } = require("../utils/userScope");
const { listCalendarEvents } = require("../services/calendarService");

function callProcessVoice(body) {
  return new Promise((resolve, reject) => {
    const req = { body };
    const res = { json: (payload) => resolve(payload), status: () => res };
    processVoice(req, res, reject);
  });
}

// Minimal Express-like harness for the REST controllers (asyncHandler-wrapped).
function callController(handler, { params = {}, query = {}, body = {} } = {}) {
  return new Promise((resolve, reject) => {
    const res = {
      statusCode: 200,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(payload) {
        resolve({ status: this.statusCode, body: payload });
        return this;
      }
    };
    handler({ params, query, body }, res, reject);
  });
}

const unique = (label) => `${label}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

test("scopedUserId only accepts plain strings/numbers; operator objects become the anonymous scope", () => {
  assert.equal(scopedUserId("  guest_1 "), "guest_1");
  assert.equal(scopedUserId(42), "42");
  assert.equal(scopedUserId(undefined), "");
  assert.equal(scopedUserId({ $ne: "x" }), "");
  assert.equal(scopedUserId(["a", "b"]), "");
  assert.deepEqual(primitiveFilter({ crop: "Tomato", userId: { $ne: "x" }, $where: "1", n: 2, ok: true, u: undefined }), {
    crop: "Tomato",
    userId: "",
    n: 2,
    ok: true
  });
});

test("an anonymous (no userId) history query does not see another user's activity", async () => {
  const owner = unique("owner");
  const saved = await callProcessVoice({ text: "I watered tomato today", language: "en", userId: owner });
  assert.equal(saved.intent, "activity_log");
  assert.equal(saved.saved, true);

  const ownerRead = await callProcessVoice({ text: "When did I water tomato?", language: "en", userId: owner });
  assert.equal(ownerRead.intent, "history_query");
  assert.ok(ownerRead.data.length >= 1);

  const anonymous = await callProcessVoice({ text: "When did I water tomato?", language: "en" });
  assert.equal(anonymous.intent, "history_query");
  assert.equal(anonymous.data.length, 0, "anonymous scope must not return another user's records");
  assert.ok(anonymous.data.every((item) => item.userId === ""));
});

test("an operator-style userId payload cannot widen the scope to every user", async () => {
  const owner = unique("owner_op");
  await callProcessVoice({ text: "I watered tomato today", language: "en", userId: owner });
  const attack = await callProcessVoice({ text: "When did I water tomato?", language: "en", userId: { $ne: "nobody" } });
  assert.equal(attack.userId, "");
  assert.equal(attack.data.length, 0);
});

test("anonymous reminder and crop-cycle queries do not leak other users' records", async () => {
  const owner = unique("owner_rem");
  const reminder = await callProcessVoice({ text: "Kal field 1 mein potato ko paani dena hai", language: "hinglish", userId: owner });
  assert.equal(reminder.intent, "reminder_create");
  const cycle = await callProcessVoice({ text: "Field 2 mein potato aur pea lagaya", language: "hinglish", userId: owner });
  assert.equal(cycle.intent, "crop_cycle_log");

  const anonReminders = await callProcessVoice({ text: "What are my reminders?", language: "en" });
  assert.equal(anonReminders.intent, "reminder_query");
  assert.ok(anonReminders.data.every((item) => item.userId === ""));
  const anonCycles = await callProcessVoice({ text: "Which crops do I have growing?", language: "en" });
  assert.equal(anonCycles.intent, "crop_cycle_query");
  assert.ok(Array.isArray(anonCycles.data));
  assert.ok(anonCycles.data.every((item) => item.userId === ""));
});

test("calendar events are scoped to the requesting user, and an empty id is its own scope", async () => {
  const owner = unique("owner_cal");
  await callProcessVoice({ text: "Kal field 1 mein potato ko paani dena hai", language: "hinglish", userId: owner });
  const start = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const end = new Date(Date.now() + 10 * 24 * 3600 * 1000).toISOString();
  const mine = await listCalendarEvents({ userId: owner, startDate: start, endDate: end });
  assert.ok(mine.length >= 1);
  assert.ok(mine.every((event) => event.userId === owner));
  const anon = await listCalendarEvents({ userId: "", startDate: start, endDate: end });
  assert.ok(anon.every((event) => !event.userId));
});

test("in-memory IDs stay unique after a user's data is reset", () => {
  const a = unique("id_a");
  const b = unique("id_b");
  const first = memoryStore.add("reminders", { userId: a, note: "a1" });
  const second = memoryStore.add("reminders", { userId: b, note: "b1" });
  memoryStore.resetUser(a);
  const third = memoryStore.add("reminders", { userId: a, note: "a2" });
  assert.notEqual(third._id, second._id, "a new record must not reuse a live record's _id");
  assert.notEqual(third._id, first._id);
  assert.equal(memoryStore.list("reminders").find((item) => item._id === second._id).userId, b);
});

test("memoryStore.update cannot be used to move a record to another user", () => {
  const a = unique("upd_a");
  const record = memoryStore.add("cropCycles", { userId: a, crop: "Tomato", status: "Active" });
  const updated = memoryStore.update("cropCycles", record._id, { userId: "someone_else", crop: "Potato" });
  assert.equal(updated.userId, a);
  assert.equal(updated.crop, "Potato");
  assert.equal(memoryStore.update("cropCycles", record._id, { crop: "Wheat" }, "someone_else"), null);
  assert.equal(memoryStore.update("cropCycles", record._id, { crop: "Wheat" }, a).crop, "Wheat");
});

test("REST: another user cannot complete or dismiss a reminder; the owner can", async () => {
  const owner = unique("rest_owner");
  const intruder = unique("rest_intruder");
  const created = await callController(reminderController.createReminder, {
    body: { userId: owner, message: "water tomato", crop: "Tomato", activity: "Irrigation" }
  });
  assert.equal(created.status, 201);
  const id = created.body._id;

  const denied = await callController(reminderController.completeReminder, { params: { id }, query: { userId: intruder } });
  assert.equal(denied.status, 404);
  const deniedDismiss = await callController(reminderController.dismissReminder, { params: { id }, query: { userId: { $ne: "x" } } });
  assert.equal(deniedDismiss.status, 404);

  const ok = await callController(reminderController.completeReminder, { params: { id }, query: { userId: owner } });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.status, "Completed");
});

test("REST: a crop cycle update cannot be taken over by another user or reassign its owner", async () => {
  const owner = unique("cc_owner");
  const intruder = unique("cc_intruder");
  const created = await callController(cropCycleController.createCropCycle, { body: { userId: owner, crop: "Tomato" } });
  assert.equal(created.status, 201);
  const id = created.body._id;

  const denied = await callController(cropCycleController.updateCropCycle, {
    params: { id },
    query: { userId: intruder },
    body: { growthStage: "Flowering" }
  });
  assert.equal(denied.status, 404);

  const updated = await callController(cropCycleController.updateCropCycle, {
    params: { id },
    query: { userId: owner },
    body: { growthStage: "Flowering", userId: intruder }
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.growthStage, "Flowering");
  assert.equal(updated.body.userId, owner, "body.userId must not reassign ownership");

  const intruderRead = await callController(cropCycleController.getCropCycle, { params: { id }, query: { userId: intruder } });
  assert.equal(intruderRead.status, 404);
});
