// Entity prediction bridge.
//
// Reads JSONL on stdin, one object per line: {"text": "...", "language": "en",
// "intent": "activity_log"}. Runs the REAL backend entity extractor on each and
// writes JSONL predictions on stdout. This keeps the Python entity evaluator
// aligned with the exact extraction logic the running app uses (single source of
// truth), instead of re-implementing the rules in Python.
//
// Usage (from ml/):
//   node entity_predict_bridge.js < input.jsonl > predictions.jsonl

const path = require("path");
const readline = require("readline");

const extractorPath = path.resolve(__dirname, "..", "backend", "services", "entityExtractionService.js");
let extractEntities;
try {
  ({ extractEntities } = require(extractorPath));
} catch (error) {
  process.stderr.write(`Failed to load entity extractor at ${extractorPath}: ${error.message}\n`);
  process.exit(2);
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

rl.on("line", (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let row;
  try {
    row = JSON.parse(trimmed);
  } catch (error) {
    process.stdout.write(JSON.stringify({ error: "bad_input_line" }) + "\n");
    return;
  }
  try {
    const result = extractEntities(row.text || "", {
      language: row.language || undefined,
      intent: row.intent || undefined
    });
    // Normalize for transport: dates -> ISO strings or null.
    const out = {
      crops: result.crops || [],
      crop: result.crop || "",
      activity: result.activity || "",
      plot: result.plot || "",
      inputUsed: result.inputUsed || "",
      quantity: result.quantity === null || result.quantity === undefined ? "" : result.quantity,
      quantityUnit: result.quantityUnit || "",
      growthStage: result.growthStage || "",
      symptom: result.symptom || "",
      disease: result.disease || "",
      pest: result.pest || "",
      dateReference: result.dateReference || "",
      reminderDate: result.reminderDate ? new Date(result.reminderDate).toISOString() : "",
      calendarDate: result.calendarDate ? new Date(result.calendarDate).toISOString() : "",
      language: result.language || ""
    };
    process.stdout.write(JSON.stringify(out) + "\n");
  } catch (error) {
    process.stdout.write(JSON.stringify({ error: String(error && error.message) }) + "\n");
  }
});
