const assert = require("node:assert/strict");
const test = require("node:test");

const { answerKnowledgeQuery } = require("../services/ragKnowledgeService");
const { validateGroundedOutput } = require("../services/ollamaGroundedRewriteService");
const { containsForbiddenWording } = require("../services/farmerAnswerSanitizer");

function withEnv(next, fn) {
  const previous = {};
  for (const [key, value] of Object.entries(next)) {
    previous[key] = process.env[key];
    process.env[key] = value;
  }
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      for (const key of Object.keys(next)) {
        if (previous[key] === undefined) delete process.env[key];
        else process.env[key] = previous[key];
      }
    });
}

function withFetch(mock, fn) {
  const previous = global.fetch;
  global.fetch = mock;
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      global.fetch = previous;
    });
}

test("Qwen/Ollama rewrite is called only after retrieval evidence exists", async () => {
  let calls = 0;
  await withEnv({
    ENABLE_SEMANTIC_KB: "false",
    ENABLE_LLM_ASSISTANT: "true",
    LLM_PROVIDER: "ollama"
  }, () => withFetch(async () => {
    calls += 1;
    return {
      ok: true,
      json: async () => ({
        response: "Yellow leaves in tomato may come from water stress, nutrition gaps, or early pest or disease pressure. Check soil moisture first, avoid waterlogging, improve drainage, and remove badly affected leaves. If yellowing spreads quickly or spots appear, consult a local agriculture expert."
      })
    };
  }, async () => {
    const result = await answerKnowledgeQuery("How to fix yellow leaves in tomato?", 5, { language: "en", crop: "Tomato" });
    assert.equal(calls, 1);
    assert.equal(result.answer.answerMode, "semantic_kb_qwen_rewrite");
    assert.equal(result.developerDetails.llm.status, "used");
    assert.equal(containsForbiddenWording(result.answer.mainAnswer), false);
  }));
});

test("Ollama unavailable falls back without crashing", async () => {
  await withEnv({
    ENABLE_SEMANTIC_KB: "false",
    ENABLE_LLM_ASSISTANT: "true",
    LLM_PROVIDER: "ollama"
  }, () => withFetch(async () => {
    throw new Error("connection refused");
  }, async () => {
    const result = await answerKnowledgeQuery("How to fix yellow leaves in tomato?", 5, { language: "en", crop: "Tomato" });
    assert.equal(result.answer.answerMode, "semantic_kb_deterministic");
    assert.equal(result.developerDetails.llm.status, "unavailable");
    assert.ok(result.answer.mainAnswer.length > 20);
  }));
});

test("no-evidence questions do not call Qwen", async () => {
  let calls = 0;
  await withEnv({
    ENABLE_SEMANTIC_KB: "false",
    ENABLE_LLM_ASSISTANT: "true",
    LLM_PROVIDER: "ollama"
  }, () => withFetch(async () => {
    calls += 1;
    return { ok: true, json: async () => ({ response: "unsupported" }) };
  }, async () => {
    const result = await answerKnowledgeQuery("play music", 5, { language: "en", crop: "" });
    assert.equal(calls, 0);
    assert.equal(result.answer.answerMode, "safe_basic_fallback");
    assert.equal(result.developerDetails.llm.status, "rejected");
  }));
});

test("grounding validator rejects internal wording, unsupported dosage, finance, and unsafe claims", () => {
  const records = [{ crop: "Tomato", topic: "Yellow leaves", recommendation: "Check water and nutrients." }];
  assert.equal(validateGroundedOutput("According to record 1, use this.", "en", records).ok, false);
  assert.equal(validateGroundedOutput("Spray 20 ml chemical per litre.", "en", records).ok, false);
  assert.equal(validateGroundedOutput("Take a loan or sell at mandi price.", "en", records).ok, false);
  assert.equal(validateGroundedOutput("This is a guaranteed cure.", "en", records).ok, false);
  assert.equal(validateGroundedOutput("Check aphids and magnesium deficiency.", "en", records).ok, false);
});
