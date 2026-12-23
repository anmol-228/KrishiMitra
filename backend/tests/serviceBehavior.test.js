const assert = require("node:assert/strict");
const test = require("node:test");
const childProcess = require("node:child_process");

const { extractEntities } = require("../services/entityExtractionService");
const { createActivityLogs } = require("../services/activityService");
const { createReminder } = require("../services/reminderService");
const { listCalendarEvents } = require("../services/calendarService");
const { answerKnowledgeQuery } = require("../services/ragKnowledgeService");
const { transcribeAudio } = require("../services/speechToTextService");

test("createActivityLogs writes one record per detected crop", async () => {
  const text = "I irrigated tomato and paddy today.";
  const entities = extractEntities(text, { language: "en", intent: "activity_log" });
  const records = await createActivityLogs({ text, language: "en", entities });
  assert.equal(records.length, 2);
  assert.deepEqual(records.map((item) => item.crop), ["Tomato", "Paddy"]);
  assert.ok(records.every((item) => item.batchId));
});

test("calendar service returns activity and reminder events", async () => {
  const reminderText = "Remind me to irrigate cotton tomorrow.";
  const entities = extractEntities(reminderText, { language: "en", intent: "reminder_create" });
  await createReminder({ text: reminderText, language: "en", entities });
  const startDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const endDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
  const events = await listCalendarEvents({ startDate, endDate });
  assert.ok(events.some((event) => event.eventType === "activity"));
  assert.ok(events.some((event) => event.eventType === "reminder"));
});

test("RAG knowledge service returns structured fallback when LLM is disabled", async () => {
  const result = await answerKnowledgeQuery("Why are tomato leaves yellow?", 3);
  assert.equal(result.found, true);
  // With the LLM disabled, this remains a deterministic grounded answer.
  assert.equal(result.answer.answerMode, "semantic_kb_deterministic");
  assert.ok(result.answer.sourcesUsed.length > 0);
  assert.equal(result.answer.requiresExpertReview, true);
  assert.ok(result.answer.retrieval && result.answer.retrieval.method);
});

test("speech-to-text service reports disabled provider fallback", async () => {
  const previousEnabled = process.env.ENABLE_SERVER_STT;
  const previousProvider = process.env.STT_PROVIDER;
  process.env.ENABLE_SERVER_STT = "false";
  process.env.STT_PROVIDER = "none";
  const result = await transcribeAudio({
    language: "en",
    mimeType: "audio/webm",
    audioBase64: "UklGRg=="
  });
  assert.equal(result.configured, false);
  assert.match(result.message, /speech-to-text provider is not configured/i);
  if (previousEnabled === undefined) delete process.env.ENABLE_SERVER_STT;
  else process.env.ENABLE_SERVER_STT = previousEnabled;
  if (previousProvider === undefined) delete process.env.STT_PROVIDER;
  else process.env.STT_PROVIDER = previousProvider;
});

function enableVosk(t) {
  const previousEnabled = process.env.ENABLE_SERVER_STT;
  const previousProvider = process.env.STT_PROVIDER;
  process.env.ENABLE_SERVER_STT = "true";
  process.env.STT_PROVIDER = "vosk";
  t.after(() => {
    if (previousEnabled === undefined) delete process.env.ENABLE_SERVER_STT;
    else process.env.ENABLE_SERVER_STT = previousEnabled;
    if (previousProvider === undefined) delete process.env.STT_PROVIDER;
    else process.env.STT_PROVIDER = previousProvider;
  });
}

for (const message of ["VOSK_MODEL_PATH points to a missing model.", "Vosk Python package is not installed."]) {
  test(`speech-to-text forwards Python setup-needed: ${message}`, async (t) => {
    enableVosk(t);
    const spawn = t.mock.method(childProcess, "spawnSync", () => ({
      status: 0,
      stdout: JSON.stringify({ success: false, error: "setup_needed", message })
    }));
    const result = await transcribeAudio({
      language: "hi",
      mimeType: "audio/wav",
      audioBase64: "UklGRg=="
    });
    assert.equal(result.configured, false);
    assert.equal(result.error, "setup_needed");
    assert.equal(result.message, message);
    assert.match(spawn.mock.calls[0].arguments[1][0], /transcribe_vosk\.py$/);
  });
}

test("speech-to-text reports setup-needed when FFmpeg is missing", async (t) => {
  enableVosk(t);
  const spawn = t.mock.method(childProcess, "spawnSync", () => ({
    status: null,
    error: { code: "ENOENT" }
  }));
  const result = await transcribeAudio({ language: "en", mimeType: "audio/webm", audioBase64: "UklGRg==" });
  assert.equal(result.error, "setup_needed");
  assert.match(result.message, /ffmpeg/i);
  assert.equal(spawn.mock.calls[0].arguments[0], "ffmpeg");
});

test("unsupported crop does not produce a crop entity", () => {
  const entities = extractEntities("I planted barley today", {
    language: "en",
    intent: "crop_cycle_log"
  });
  assert.equal(entities.crop, "");
  assert.deepEqual(entities.crops, []);
});

test("calendar service filters events by crop", async () => {
  const cottonText = "Remind me to spray cotton tomorrow.";
  const cottonEntities = extractEntities(cottonText, { language: "en", intent: "reminder_create" });
  await createReminder({ text: cottonText, language: "en", entities: cottonEntities });
  const startDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const endDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
  const events = await listCalendarEvents({ startDate, endDate, crop: "Cotton" });
  assert.ok(events.length > 0);
  assert.ok(events.every((event) => event.crop === "Cotton"));
});
