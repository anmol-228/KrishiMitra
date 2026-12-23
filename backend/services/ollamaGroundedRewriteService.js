const ollamaService = require("./ollamaService");
const { localizedCaution } = require("./languageService");
const { sanitizeFarmerText, containsForbiddenWording } = require("./farmerAnswerSanitizer");
const { checkAnswerQuality } = require("./languageQualityService");

const LANG_NAME = { en: "English", hi: "Hindi", hinglish: "Hinglish" };

const LANGUAGE_RULES = {
  en: "Answer in simple English.",
  hi: "Answer in natural Hindi using Devanagari. Avoid English unless the crop name is commonly used.",
  hinglish: "Answer in natural Hinglish using Latin script. Do not convert to Devanagari."
};

const FORBIDDEN_OUTPUT_RE =
  /\brecord(?:s| id| number)?\b|\bsemantic score\b|\bretrieval score\b|\bconfidence\s*[:=]\s*\d|\bJSON\b|\bdatabase\b|\btop-?k\b|\bvector\b|\bembedding\b|\bretrieved\b|\bsource record\b|रिकॉर्ड|डेटाबेस|नॉलेज ?बेस/i;
const FINANCE_RE = /\b(mandi|market price|loan|credit|subsidy|msp|profit|income|finance)\b|मंडी|भाव|लोन|कर्ज|सब्सिडी|एमएसपी|मुनाफ/i;
const UNSAFE_CLAIM_RE = /guaranteed cure|guaranteed|expert[- ]reviewed|verified by expert|विशेषज्ञ द्वारा सत्यापित|गारंटी/i;
const FARMER_UNFRIENDLY_RE = /\b(agronom(?:y|ist)?|extension guidance|manual review|final diagnosis|diagnosis|caution dekha|aage badho)\b|मैनुअल समीक्षा|निदान|मुद्रित करें|जानकारी की गहराई|रोग सकता|अधिक संकट/i;
const DOSAGE_RE = /\b\d+(?:\.\d+)?\s?(?:kg|kgs|g|gram|grams|ml|l|litre|litres|liter|liters|%)\b/i;
const SPECIFIC_AGRONOMY_TERMS = [
  "aphid", "aphids", "spider mite", "spider mites", "whitefly", "whiteflies", "thrips",
  "magnesium", "potassium", "zinc", "sulphur", "sulfur", "calcium",
  "fungicide", "pesticide", "insecticide", "neem", "copper", "carbendazim", "mancozeb"
];

function evidenceText(records = []) {
  return records
    .map((r) => [r.crop, r.topic, r.symptoms, r.causes, r.recommendation, r.preventiveMeasures, r.safetyNotes].filter(Boolean).join(" "))
    .join(" ");
}

function recordsAllowDosage(records = []) {
  return DOSAGE_RE.test(evidenceText(records));
}

function buildEvidence(records = []) {
  return records.slice(0, Number(process.env.OLLAMA_MAX_CONTEXT_RECORDS || 5)).map((r, index) => [
    `${index + 1}. Crop: ${r.crop || ""}`,
    `   Topic: ${r.topic || r.category || ""}`,
    `   Evidence: ${[r.symptoms, r.causes, r.recommendation, r.preventiveMeasures, r.safetyNotes].filter(Boolean).join(" ")}`,
    `   Reviewed: ${Boolean(r.reviewed)}`
  ].join("\n")).join("\n");
}

function parseAnswer(text) {
  const raw = String(text || "").trim();
  if (!raw) return "";
  try {
    const parsed = JSON.parse(raw);
    return String(parsed.mainAnswer || parsed.answer || "").trim();
  } catch (error) {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        const parsed = JSON.parse(raw.slice(start, end + 1));
        return String(parsed.mainAnswer || parsed.answer || "").trim();
      } catch (innerError) {
        return raw;
      }
    }
  }
  return raw;
}

function removeDuplicateConsultCaution(text) {
  const value = String(text || "").trim();
  const parts = value.split(/\n+/).map((part) => part.trim()).filter(Boolean);
  if (parts.length <= 1) return value;
  const body = parts.slice(0, -1).join(" ");
  const last = parts[parts.length - 1];
  if (/consult|expert|कृषि विशेषज्ञ|salah|verify/i.test(body) && /consult|expert|कृषि विशेषज्ञ|salah|verify/i.test(last)) {
    return parts.slice(0, -1).join("\n");
  }
  return value;
}

function hasUnsupportedSpecificTerm(text, groundingText) {
  const answer = String(text || "").toLowerCase();
  const grounding = String(groundingText || "").toLowerCase();
  return SPECIFIC_AGRONOMY_TERMS.some((term) => answer.includes(term) && !grounding.includes(term));
}

function validateGroundedOutput(text, language, records, groundingText = evidenceText(records)) {
  const value = String(text || "").trim();
  if (!value) return { ok: false, reason: "empty" };
  if (value.length > 1100 || value.split(/\s+/).length > 180) return { ok: false, reason: "too_long" };
  if (FORBIDDEN_OUTPUT_RE.test(value) || containsForbiddenWording(value)) return { ok: false, reason: "internal_wording" };
  if (FINANCE_RE.test(value)) return { ok: false, reason: "out_of_scope" };
  if (UNSAFE_CLAIM_RE.test(value)) return { ok: false, reason: "unsafe_claim" };
  if (FARMER_UNFRIENDLY_RE.test(value)) return { ok: false, reason: "not_farmer_friendly" };
  if (hasUnsupportedSpecificTerm(value, groundingText)) return { ok: false, reason: "unsupported_specific_term" };
  if (DOSAGE_RE.test(value) && !recordsAllowDosage(records)) return { ok: false, reason: "unsupported_dosage" };
  const quality = checkAnswerQuality(value, language);
  if (!quality.ok) return { ok: false, reason: quality.issues[0] || "quality" };
  return { ok: true };
}

function buildPrompt({ query, language, entities = {}, records = [], safeNotes = "" }) {
  const system = [
    "You are KrishiMitra's local agriculture-answer rewriting layer.",
    "You are not an independent agronomy authority.",
    "You must use only the provided retrieved evidence and safe fallback notes.",
    "Do not invent facts, pesticide dosages, chemical names, disease certainty, or market/finance advice.",
    "Write a simple farmer-facing answer.",
    "Do not mention records, IDs, scores, JSON, embeddings, retrieval, semantic search, or databases.",
    "Always include cautious wording when evidence is limited.",
    "Do not claim expert-reviewed advice."
  ].join(" ");

  const prompt = [
    `User question:\n${query}`,
    `Detected language:\n${LANG_NAME[language] || "English"}`,
    `Detected crop/entities:\n${JSON.stringify(entities || {})}`,
    `Retrieved evidence:\n${buildEvidence(records)}`,
    `Safe fallback notes you may rewrite if evidence is generic:\n${safeNotes || "None"}`,
    "Task:",
    `Rewrite the evidence into a clear farmer-facing answer in ${LANG_NAME[language] || "English"}.`,
    "Use 3-5 short sentences.",
    "Use simple practical steps.",
    "Do not include unsupported facts, pest names, nutrient names, chemical names, or dosages.",
    "Do not mention record numbers, scores, JSON, embeddings, retrieval, or databases.",
    "End with a short caution to consult a local agriculture expert if symptoms spread or uncertainty remains.",
    LANGUAGE_RULES[language] || LANGUAGE_RULES.en,
    "Return only the final farmer-facing answer text."
  ].join("\n\n");

  return { system, prompt };
}

async function rewriteWithOllama({ query, language = "en", records = [], base = {}, entities = {} }) {
  const provider = process.env.LLM_PROVIDER || "ollama";
  const model = process.env.OLLAMA_MODEL || "qwen2.5:3b-instruct";
  if (!ollamaService.llmEnabled()) {
    return { used: false, status: "disabled", provider, model, answer: null };
  }
  if (!records.length) {
    return { used: false, status: "rejected", reason: "no_evidence", provider, model, answer: null };
  }

  const safeNotes = [base?.mainAnswer, base?.caution].filter(Boolean).join(" ");
  const groundingText = `${evidenceText(records)} ${safeNotes}`;
  const { system, prompt } = buildPrompt({ query, language, entities, records, safeNotes });
  const result = await ollamaService.generate({ prompt, system });
  if (!result.ok) {
    const status = result.reason === "timeout" ? "timeout" : result.reason === "disabled" ? "disabled" : "unavailable";
    return { used: false, status, reason: result.reason, provider, model: result.model || model, answer: null };
  }

  const parsed = parseAnswer(result.text);
  const clean = removeDuplicateConsultCaution(sanitizeFarmerText(parsed, language));
  const validation = validateGroundedOutput(clean, language, records, groundingText);
  if (!validation.ok) {
    return { used: false, status: "rejected", reason: validation.reason, provider, model: result.model || model, answer: null };
  }

  return {
    used: true,
    status: "used",
    provider,
    model: result.model || model,
    answer: {
      ...base,
      answerMode: "semantic_kb_qwen_rewrite",
      mainAnswer: clean,
      extraInfo: "",
      caution: localizedCaution("aiGrounded", language),
      requiresExpertReview: true,
      aiAssisted: true,
      llm: { provider, model: result.model || model, status: "used" }
    }
  };
}

module.exports = {
  rewriteWithOllama,
  buildPrompt,
  validateGroundedOutput
};
