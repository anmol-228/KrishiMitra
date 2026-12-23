const fs = require("fs");
const path = require("path");
const { checkOllamaStatus } = require("./ollamaService");

function resolveProjectPath(value = "") {
  if (!value) return "";
  return path.isAbsolute(value) ? value : path.resolve(__dirname, "..", value);
}

function readSemanticStatus() {
  const modelsDir = path.resolve(__dirname, "..", "..", "ml", "models");
  const emb = path.join(modelsDir, "kb_embeddings.npy");
  const metaPath = path.join(modelsDir, "kb_embedding_meta.json");
  let meta = {};
  try {
    meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
  } catch (error) {
    meta = {};
  }
  const enabled = process.env.ENABLE_SEMANTIC_KB !== "false";
  const indexExists = fs.existsSync(emb);
  return {
    enabled,
    ready: enabled && indexExists,
    indexExists,
    model: meta.model || process.env.KB_EMBEDDING_MODEL || "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2",
    records: meta.records || 0,
    indexRecords: meta.records || 0,
    embeddingDimension: meta.embeddingDimension || null,
    status: enabled && indexExists ? "ready" : enabled ? "setup_needed" : "disabled"
  };
}

function readSttStatus() {
  const enabled = process.env.ENABLE_SERVER_STT === "true";
  const provider = process.env.STT_PROVIDER || "none";
  const modelPath = resolveProjectPath(process.env.VOSK_MODEL_PATH || "");
  const modelPathExists = Boolean(modelPath && fs.existsSync(modelPath));
  const modelPathHi = resolveProjectPath(process.env.VOSK_MODEL_PATH_HI || process.env.VOSK_MODEL_PATH || "");
  const modelPathEn = resolveProjectPath(process.env.VOSK_MODEL_PATH_EN || "");
  return {
    enabled,
    provider,
    modelPath: process.env.VOSK_MODEL_PATH || "",
    modelPathExists,
    // Per-language model paths actually used to pick the STT model for a
    // request (see speechToTextService.resolveVoskModelPath).
    modelPathHi: process.env.VOSK_MODEL_PATH_HI || process.env.VOSK_MODEL_PATH || "",
    modelPathHiExists: Boolean(modelPathHi && fs.existsSync(modelPathHi)),
    modelPathEn: process.env.VOSK_MODEL_PATH_EN || "",
    modelPathEnExists: Boolean(modelPathEn && fs.existsSync(modelPathEn)),
    status: enabled && provider === "vosk" && modelPathExists ? "ready" : enabled ? "setup_needed" : "disabled"
  };
}

async function getFreeAiStatus() {
  const vosk = readSttStatus();
  return {
    semanticKb: readSemanticStatus(),
    ollama: await checkOllamaStatus(),
    vosk,
    stt: vosk
  };
}

module.exports = { getFreeAiStatus };
