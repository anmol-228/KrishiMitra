const path = require("path");
const { runPython } = require("../utils/pythonRunner");
const { classifyFallback } = require("./fallbackIntentService");

async function predictIntent(text) {
  try {
    const scriptPath = path.join("ml", "predict_intent.py");
    const stdout = await runPython([scriptPath, text]);
    const result = JSON.parse(stdout);
    if (result.error || !result.intent || result.confidence < 0.35) {
      return classifyFallback(text);
    }
    return {
      intent: result.intent,
      confidence: result.confidence,
      modelName: "tfidf_logistic_regression",
      fallbackUsed: false
    };
  } catch (error) {
    return classifyFallback(text);
  }
}

module.exports = { predictIntent };
