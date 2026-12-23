const { getBasicFallback, detectTopic } = require("./basicAgricultureFallbackService");
const { buildCaution, needsExpertReview } = require("./answerSafetyService");
const { sanitizeFarmerText } = require("./farmerAnswerSanitizer");

// Builds the deterministic, always-coherent, correctly-localized farmer
// answer used when a KB match is found. Manual testing found the synthetic
// KB dataset's own `recommendation`/`preventiveMeasures` fields are
// near-identical generic boilerplate across almost every record ("Use this
// as a field note, not as a final diagnosis... Record crop, plot, date...")
// rather than real per-topic advice — showing that text directly (the old
// behavior) is exactly the "raw record-like answer" problem, in every
// language, regardless of whether Ollama is available. So the topic-aware,
// curated, multilingual templates in basicAgricultureFallbackService are
// used as the real answer content; the matched records are kept only as
// developer-facing provenance (sourcesUsed), never quoted directly.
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

function buildFarmerKnowledgeAnswer({ query = "", crop = "", records = [], language = "en" }) {
  const best = records[0] || {};
  const anchorCrop = crop || best.crop || "";
  const basic = getBasicFallback({ query, language, crop: anchorCrop });
  const topic = detectTopic(query);

  const mainAnswer = basic
    ? basic.mainAnswer
    : sanitizeFarmerText(
        language === "hi"
          ? `${anchorCrop || "इस फसल"} के लिए खेत साफ रखें, पानी जमा न होने दें, और पत्तों की नियमित जांच करें।`
          : language === "hinglish"
            ? `${anchorCrop || "Is fasal"} ke liye khet saaf rakhein, paani jama na hone dein, aur patton ki niyamit jaanch karein.`
            : `Keep the field clean, avoid waterlogging, and check ${anchorCrop || "the crop"}'s leaves regularly.`,
        language
      );

  return {
    answerMode: "kb_structured",
    mainAnswer,
    extraInfo: "",
    caution: buildCaution(records, language),
    sourcesUsed: records.map(summarizeRecord),
    confidence: best.confidenceLevel || "Low",
    requiresExpertReview: needsExpertReview(records),
    retrieval: { topic, crop: anchorCrop }
  };
}

module.exports = { buildFarmerKnowledgeAnswer };
