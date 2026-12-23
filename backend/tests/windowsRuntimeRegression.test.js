const assert = require("node:assert/strict");
const test = require("node:test");

process.env.ENABLE_SEMANTIC_KB = "false";

const { resolvePythonBin, runPython } = require("../utils/pythonRunner");
const { buildFarmerKnowledgeAnswer } = require("../services/farmerKnowledgeAnswerBuilder");

test("resolvePythonBin honours PYTHON_BIN, then ML_PYTHON_PATH, then a platform default", () => {
  assert.equal(resolvePythonBin({ PYTHON_BIN: "C:\\venv\\python.exe", ML_PYTHON_PATH: "other" }, "win32"), "C:\\venv\\python.exe");
  assert.equal(resolvePythonBin({ ML_PYTHON_PATH: "legacy" }, "win32"), "legacy");
  // Windows has no python3 (Microsoft Store stub), so the default there is `python`.
  assert.equal(resolvePythonBin({}, "win32"), "python");
  assert.equal(resolvePythonBin({}, "darwin"), "python3");
  assert.equal(resolvePythonBin({}, "linux"), "python3");
});

test("runPython rejects instead of hanging when the interpreter never exits", async () => {
  const node = process.execPath;
  const previous = process.env.PYTHON_BIN;
  process.env.PYTHON_BIN = node; // stand-in "interpreter" that sleeps
  try {
    await assert.rejects(runPython(["-e", "setTimeout(() => {}, 30000)"], { timeoutMs: 300 }), /timed out/);
  } finally {
    if (previous === undefined) delete process.env.PYTHON_BIN;
    else process.env.PYTHON_BIN = previous;
  }
});

test("runPython passes UTF-8 (Hindi) arguments through unchanged", async () => {
  const previous = process.env.PYTHON_BIN;
  process.env.PYTHON_BIN = process.execPath;
  try {
    const out = await runPython(["-e", "process.stdout.write(process.argv[1])", "मैंने आज टमाटर में पानी दिया"], { timeoutMs: 5000 });
    assert.equal(out, "मैंने आज टमाटर में पानी दिया");
  } finally {
    if (previous === undefined) delete process.env.PYTHON_BIN;
    else process.env.PYTHON_BIN = previous;
  }
});

test("knowledge answer builder does not throw when no crop anchor exists", () => {
  for (const language of ["en", "hi", "hinglish"]) {
    const answer = buildFarmerKnowledgeAnswer({ query: "how to improve yield", crop: "", records: [{ topic: "general" }], language });
    assert.equal(typeof answer.mainAnswer, "string");
    assert.ok(answer.mainAnswer.length > 10);
  }
});
