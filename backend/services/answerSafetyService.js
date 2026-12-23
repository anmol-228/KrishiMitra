const { localizedCaution } = require("./languageService");

function needsExpertReview(records = []) {
  return records.some((record) => !record.reviewed || record.riskLevel === "High" || record.confidenceLevel !== "High");
}

function buildCaution(records = [], language = "en") {
  if (!records.length) return localizedCaution("noSource", language);
  if (needsExpertReview(records)) return localizedCaution("expertReview", language);
  return localizedCaution("general", language);
}

function validateKnowledgeAnswer(answer, language = "en") {
  return {
    ...answer,
    caution: answer.caution || buildCaution(answer.sourcesUsed || [], language),
    requiresExpertReview: Boolean(answer.requiresExpertReview ?? needsExpertReview(answer.sourcesUsed || []))
  };
}

module.exports = { buildCaution, needsExpertReview, validateKnowledgeAnswer };
