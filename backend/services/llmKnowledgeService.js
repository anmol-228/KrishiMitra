const { validateKnowledgeAnswer, buildCaution, needsExpertReview } = require("./answerSafetyService");

function listText(value) {
  if (Array.isArray(value)) return value.join(" ");
  return value || "";
}

function summarizeRecord(record) {
  return {
    sourceName: record.sourceName,
    sourceUrl: record.sourceUrl,
    sourceType: record.sourceType,
    reviewed: Boolean(record.reviewed),
    confidenceLevel: record.confidenceLevel || "Low",
    riskLevel: record.riskLevel || "Medium",
    crop: record.crop,
    topic: record.topic,
    category: record.category
  };
}

function buildStructuredAnswer(query, records = [], language = "en") {
  if (!records.length) {
    return validateKnowledgeAnswer({
      answerMode: "kb_fallback",
      mainAnswer: "No matching knowledge-base record was found for this farm question.",
      extraInfo: "Try mentioning the crop and visible symptom, for example tomato yellow leaves.",
      sourcesUsed: [],
      confidence: "Low",
      requiresExpertReview: true
    }, language);
  }

  const best = records[0];
  const recommendation = listText(best.recommendation);
  const preventive = listText(best.preventiveMeasures);
  return validateKnowledgeAnswer({
    answerMode: "kb_structured",
    mainAnswer: `${best.crop} - ${best.topic}: ${recommendation}`,
    extraInfo: preventive,
    caution: buildCaution(records, language),
    sourcesUsed: records.map(summarizeRecord),
    confidence: best.confidenceLevel || "Low",
    requiresExpertReview: needsExpertReview(records)
  }, language);
}

async function generateKnowledgeAnswer({ query, records }) {
  const enabled = process.env.ENABLE_LLM_ASSISTANT === "true";
  const provider = process.env.LLM_PROVIDER || "none";
  const apiKey = process.env.LLM_API_KEY || "";

  if (!enabled || provider === "none" || !apiKey) {
    return buildStructuredAnswer(query, records);
  }

  // Provider calls are intentionally not implemented in the prototype without an explicit reviewed integration.
  return {
    ...buildStructuredAnswer(query, records),
    answerMode: "llm_not_configured",
    extraInfo: "LLM mode was requested, but no reviewed provider integration is active. Structured KB answer returned instead."
  };
}

module.exports = { generateKnowledgeAnswer, buildStructuredAnswer };
