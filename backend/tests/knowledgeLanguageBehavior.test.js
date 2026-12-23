const assert = require("node:assert/strict");
const test = require("node:test");

const { answerKnowledgeQuery } = require("../services/ragKnowledgeService");

async function deterministicAnswer(query, language, crop) {
  const previousSemantic = process.env.ENABLE_SEMANTIC_KB;
  const previousLlm = process.env.ENABLE_LLM_ASSISTANT;
  process.env.ENABLE_SEMANTIC_KB = "false";
  process.env.ENABLE_LLM_ASSISTANT = "false";
  try {
    return await answerKnowledgeQuery(query, 5, { language, crop });
  } finally {
    if (previousSemantic === undefined) delete process.env.ENABLE_SEMANTIC_KB;
    else process.env.ENABLE_SEMANTIC_KB = previousSemantic;
    if (previousLlm === undefined) delete process.env.ENABLE_LLM_ASSISTANT;
    else process.env.ENABLE_LLM_ASSISTANT = previousLlm;
  }
}

test("English knowledge answer stays English", async () => {
  const result = await deterministicAnswer("How to fix yellow leaves in tomato?", "en", "Tomato");
  assert.doesNotMatch(result.answer.mainAnswer, /[ऀ-ॿ]/);
  assert.match(result.answer.mainAnswer, /Yellowing leaves|yellow/i);
});

test("Hindi knowledge answer stays Devanagari Hindi", async () => {
  const result = await deterministicAnswer("टमाटर के पत्ते पीले क्यों हो रहे हैं?", "hi", "Tomato");
  assert.match(result.answer.mainAnswer, /[ऀ-ॿ]/);
  assert.match(result.answer.mainAnswer, /टमाटर/);
});

test("Hinglish knowledge answer stays Latin-script Hinglish", async () => {
  const result = await deterministicAnswer("tamatar ke patte peele kyu hain", "hinglish", "Tomato");
  assert.doesNotMatch(result.answer.mainAnswer, /[ऀ-ॿ]/);
  assert.match(result.answer.mainAnswer, /peele|paani|soil/i);
});
