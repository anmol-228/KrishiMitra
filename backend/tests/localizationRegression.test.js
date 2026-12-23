const assert = require("node:assert/strict");
const test = require("node:test");

const { answerKnowledgeQuery } = require("../services/ragKnowledgeService");
const { getBasicFallback } = require("../services/basicAgricultureFallbackService");

const DEVANAGARI = /[ऀ-ॿ]/;

test("Hindi knowledge query returns a Hindi (Devanagari) answer", async () => {
  const result = await answerKnowledgeQuery("टमाटर कैसे उगाए", 5, { language: "hi", crop: "Tomato" });
  assert.ok(result.answer.mainAnswer.length > 20);
  assert.ok(DEVANAGARI.test(result.answer.mainAnswer), "Hindi answer should contain Devanagari");
});

test("basic fallback is localized per language", () => {
  const en = getBasicFallback({ query: "how to grow tomato", language: "en", crop: "Tomato" });
  const hi = getBasicFallback({ query: "टमाटर कैसे उगाए", language: "hi", crop: "Tomato" });
  const hg = getBasicFallback({ query: "tamatar kaise ugaye", language: "hinglish", crop: "Tomato" });
  assert.equal(en.answerMode, "safe_basic_fallback");
  assert.ok(!DEVANAGARI.test(en.mainAnswer));
  assert.ok(DEVANAGARI.test(hi.mainAnswer));
  assert.ok(hg.mainAnswer.length > 20);
});

test("basic fallback returns null without a crop (lets caller localize no-match)", () => {
  assert.equal(getBasicFallback({ query: "how to grow", language: "en", crop: "" }), null);
});
