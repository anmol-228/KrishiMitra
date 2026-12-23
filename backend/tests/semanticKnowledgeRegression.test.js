const assert = require("node:assert/strict");
const test = require("node:test");

const { semanticSearch } = require("../services/semanticKnowledgeService");
const { answerKnowledgeQuery } = require("../services/ragKnowledgeService");
const { getFreeAiStatus } = require("../services/freeAiStatusService");

test("semantic service degrades cleanly when disabled", async () => {
  const previous = process.env.ENABLE_SEMANTIC_KB;
  process.env.ENABLE_SEMANTIC_KB = "false";
  try {
    const result = await semanticSearch("tamatar kaise ugaye", 3);
    assert.equal(result.available, false);
    assert.deepEqual(result.topK, []);
    assert.match(result.message, /disabled/i);
  } finally {
    if (previous === undefined) delete process.env.ENABLE_SEMANTIC_KB;
    else process.env.ENABLE_SEMANTIC_KB = previous;
  }
});

test("knowledge query always returns a useful safe answer for obvious Hindi crop question", async () => {
  const previousSemantic = process.env.ENABLE_SEMANTIC_KB;
  const previousLlm = process.env.ENABLE_LLM_ASSISTANT;
  process.env.ENABLE_SEMANTIC_KB = "false";
  process.env.ENABLE_LLM_ASSISTANT = "false";
  try {
    const result = await answerKnowledgeQuery("टमाटर कैसे उगाए", 5, { language: "hi", crop: "Tomato" });
    assert.equal(result.answer.answerMode, "safe_basic_fallback");
    assert.match(result.answer.mainAnswer, /टमाटर/);
    assert.doesNotMatch(result.answer.mainAnswer, /No matching/i);
    assert.equal(result.answer.requiresExpertReview, true);
  } finally {
    if (previousSemantic === undefined) delete process.env.ENABLE_SEMANTIC_KB;
    else process.env.ENABLE_SEMANTIC_KB = previousSemantic;
    if (previousLlm === undefined) delete process.env.ENABLE_LLM_ASSISTANT;
    else process.env.ENABLE_LLM_ASSISTANT = previousLlm;
  }
});

test("free AI status endpoint service reports semantic, Ollama, and STT blocks", async () => {
  const status = await getFreeAiStatus();
  assert.ok(status.semanticKb);
  assert.ok(status.ollama);
  assert.ok(status.stt);
  assert.ok(["ready", "setup_needed", "disabled"].includes(status.semanticKb.status));
  assert.ok(["ready", "setup_needed", "unavailable", "disabled"].includes(status.ollama.status));
  assert.ok(["ready", "setup_needed", "disabled"].includes(status.vosk.status));
});
