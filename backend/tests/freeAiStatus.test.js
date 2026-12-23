const assert = require("node:assert/strict");
const test = require("node:test");

const { getFreeAiStatus } = require("../services/freeAiStatusService");

test("free AI status exposes semantic KB, Ollama, and Vosk setup state", async () => {
  const status = await getFreeAiStatus();
  assert.equal(typeof status.semanticKb.enabled, "boolean");
  assert.equal(typeof status.semanticKb.ready, "boolean");
  assert.equal(typeof status.semanticKb.indexRecords, "number");
  assert.ok(status.semanticKb.model);
  assert.equal(typeof status.ollama.enabled, "boolean");
  assert.ok(status.ollama.model);
  assert.ok(["ready", "setup_needed", "unavailable", "disabled"].includes(status.ollama.status));
  assert.ok(status.vosk);
  assert.ok(["ready", "setup_needed", "disabled"].includes(status.vosk.status));
});
