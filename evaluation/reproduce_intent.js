/* Re-run the three intent layers on ml/data/intent_real_holdout.csv with the current code.
 *
 *   standalone  ml/predict_intent.py on the raw text
 *   wrapper     backend/services/mlIntentService (normalisation + keyword fallback)
 *   router      backend/controllers/voiceController processVoice, called in-process
 *
 * In-memory storage, semantic KB and LLM off. Writes no files.
 * Needs `npm ci` in backend/ and a Python with ml/requirements.txt (set PYTHON_BIN).
 * Every command starts Python, so allow a few minutes.
 *
 *   node evaluation/reproduce_intent.js
 */
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

Object.assign(process.env, {
  ENABLE_SEMANTIC_KB: "false",
  ENABLE_LLM_ASSISTANT: "false",
  ENABLE_SERVER_STT: "false",
  MONGODB_URI: "",
  MONGO_URI: "",
  PYTHONUTF8: "1",
  PYTHONDONTWRITEBYTECODE: "1",
});

const ROOT = path.resolve(__dirname, "..");
const backend = (...parts) => require(path.join(ROOT, "backend", ...parts));

function parseCsv(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  text = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') { field += '"'; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
    else if (c !== "\r") field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const head = rows.shift();
  return rows.filter((r) => r.length > 1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

const read = (...parts) => parseCsv(fs.readFileSync(path.join(ROOT, ...parts), "utf8"));

function standalone(texts) {
  const { resolvePythonBin } = backend("utils", "pythonRunner");
  const code = [
    "import sys, json",
    "sys.path.insert(0, 'ml')",
    "import predict_intent",
    "print(json.dumps([predict_intent.predict(t) for t in json.load(sys.stdin)]))",
  ].join("\n");
  const run = spawnSync(resolvePythonBin(), ["-c", code], { cwd: ROOT, input: JSON.stringify(texts), encoding: "utf8" });
  if (run.status !== 0) {
    throw new Error(`Python intent model did not run (set PYTHON_BIN):\n${run.stderr || run.error}`);
  }
  const out = JSON.parse(run.stdout);
  if (out.some((p) => p.error)) throw new Error("intent model files are missing in ml/models/");
  return out;
}

async function route(processVoice, text, userId) {
  let body = null, failure = null;
  const res = { status() { return res; }, json(value) { body = value; return res; } };
  await processVoice({ body: { text, userId } }, res, (error) => { failure = error; });
  if (failure) throw failure;
  return body;
}

(async () => {
  const items = read("ml", "data", "intent_real_holdout.csv");
  const saved = read("evaluation", "results", "exp001", "exp001_per_example_predictions.csv");
  if (items.length !== 72) throw new Error(`expected 72 commands, found ${items.length}`);

  const raw = standalone(items.map((r) => r.text));
  const { normalizeText } = backend("utils", "textNormalizer");
  const { predictIntent } = backend("services", "mlIntentService");
  const { processVoice } = backend("controllers", "voiceController");

  const predictions = { standalone: raw.map((p) => p.intent), wrapper: [], router: [] };
  for (let i = 0; i < items.length; i++) {
    predictions.wrapper.push((await predictIntent(normalizeText(items[i].text))).intent);
    predictions.router.push((await route(processVoice, items[i].text, `reproduce_${i + 1}`)).intent);
    if ((i + 1) % 12 === 0) console.error(`  ${i + 1}/${items.length}`);
  }

  const layers = { standalone: ["raw_pred", 42], wrapper: ["wrapper_pred", 44], router: ["router_pred", 56] };
  let mismatch = false;
  for (const [name, [column, expected]] of Object.entries(layers)) {
    const hit = predictions[name].map((p, i) => p === items[i].intent);
    const count = (selected) => `${selected.filter(Boolean).length}/${selected.length}`;
    const byLanguage = ["en", "hi", "hinglish"]
      .map((lang) => `${lang} ${count(hit.filter((_, i) => items[i].language === lang))}`)
      .join(", ");
    const changed = predictions[name].filter((p, i) => p !== saved[i][column]).length;
    const total = hit.filter(Boolean).length;
    if (total !== expected || changed) mismatch = true;
    console.log(`${name.padEnd(11)} ${count(hit)} (published ${expected}/72; ${changed} predictions differ from the saved run)  [${byLanguage}]`);
  }
  console.log(mismatch ? "FAIL: differs from the published run" : "PASS: identical to the published run");
  process.exit(mismatch ? 1 : 0);
})().catch((error) => { console.error(error.message || error); process.exit(2); });
