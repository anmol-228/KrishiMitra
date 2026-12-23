const { spawn } = require("child_process");
const path = require("path");
const { resolvePythonBin } = require("../utils/pythonRunner");

// Bridges Node -> ml/semantic_retrieve_knowledge.py (multilingual MiniLM).
// Node never loads sentence-transformers directly. Hardened: timeout, never
// throws, and returns { available:false } on any problem so the caller can fall
// back to lexical retrieval without crashing voice processing.
function semanticSearch(query, topK = 5) {
  return new Promise((resolve) => {
    if (process.env.ENABLE_SEMANTIC_KB === "false") {
      resolve({ available: false, topK: [], message: "semantic_kb_disabled" });
      return;
    }
    const python = resolvePythonBin();
    const mlDir = path.resolve(__dirname, "..", "..", "ml");
    const script = path.join(mlDir, "semantic_retrieve_knowledge.py");
    const timeoutMs = Number(process.env.KB_TIMEOUT_MS || process.env.SEMANTIC_TIMEOUT_MS || 15000);
    const minScore = Number(process.env.KNOWLEDGE_MIN_SEMANTIC_SCORE || process.env.KB_MIN_SCORE || 0.45);
    const strongScore = Number(process.env.KNOWLEDGE_STRONG_SEMANTIC_SCORE || 0.62);

    let child;
    try {
      child = spawn(python, [script, String(query), "--top-k", String(topK)], { cwd: mlDir });
    } catch (spawnError) {
      resolve({ available: false, topK: [], message: "spawn_failed" });
      return;
    }

    let out = "";
    let err = "";
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(value);
    };
    const timer = setTimeout(() => {
      try { child.kill("SIGKILL"); } catch (e) { /* ignore */ }
      finish({ available: false, topK: [], message: "semantic_timeout" });
    }, timeoutMs);

    child.stdout.on("data", (d) => (out += d.toString()));
    child.stderr.on("data", (d) => (err += d.toString()));
    child.on("error", () => finish({ available: false, topK: [], message: "python_error" }));
    child.on("close", () => {
      try {
        const parsed = JSON.parse(out.trim());
        const topKRecords = Array.isArray(parsed.topK) ? parsed.topK : [];
        const bestScore = Number(topKRecords[0]?.score || 0);
        const coverage = bestScore >= strongScore ? "strong" : bestScore >= minScore ? "weak" : "none";
        finish({
          available: Boolean(parsed.available),
          method: parsed.method || "semantic_minilm",
          topK: topKRecords,
          bestScore,
          coverage,
          query: parsed.query,
          normalizedQuery: parsed.normalizedQuery,
          model: parsed.model,
          message: parsed.message
        });
      } catch (parseError) {
        finish({ available: false, topK: [], message: "parse_failed", stderr: err.slice(-500) });
      }
    });
  });
}

module.exports = { semanticSearch };
