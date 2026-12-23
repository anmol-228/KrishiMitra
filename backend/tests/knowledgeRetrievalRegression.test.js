const assert = require("node:assert/strict");
const test = require("node:test");

const { answerKnowledgeQuery } = require("../services/ragKnowledgeService");

const USEFUL_MODES = ["semantic_kb_deterministic", "semantic_kb_qwen_rewrite", "safe_basic_fallback"];

test("obvious crop question never returns a bare no-match", async () => {
  const result = await answerKnowledgeQuery("tamatar kaise ugaye", 5, { language: "hinglish", crop: "Tomato" });
  assert.ok(result.answer.mainAnswer && result.answer.mainAnswer.length > 20);
  assert.ok(USEFUL_MODES.includes(result.answer.answerMode), `unexpected mode ${result.answer.answerMode}`);
  assert.ok(result.answer.retrieval && result.answer.retrieval.method);
});

test("English tomato question returns a useful answer with guidance", async () => {
  const result = await answerKnowledgeQuery("how to fix yellow leaves in my tomato plants", 5, { language: "en", crop: "Tomato" });
  assert.ok(result.answer.mainAnswer && result.answer.mainAnswer.length > 20);
  assert.ok(USEFUL_MODES.includes(result.answer.answerMode));
});

test("answer always carries an expert-review flag and caution", async () => {
  const result = await answerKnowledgeQuery("tomato cultivation tips", 5, { language: "en", crop: "Tomato" });
  assert.equal(result.answer.requiresExpertReview, true);
  assert.ok(result.answer.caution && result.answer.caution.length > 0);
});
