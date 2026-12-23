const { generate, llmEnabled } = require("./ollamaService");
const { localizedCaution } = require("./languageService");
const { sanitizeFarmerText } = require("./farmerAnswerSanitizer");
const { checkAnswerQuality } = require("./languageQualityService");

// Builds conservative, clearly-marked AI answers via local Ollama, with
// deterministic safety post-checks. Two modes:
//   A) groundedRewrite — farmer-friendly advice grounded in local crop
//      knowledge (never shown to the model as "records"; see buildContext).
//   B) generalFallback — basic general guidance when the KB has no strong
//      match.
// Never throws; returns null when AI is unavailable, its JSON can't be
// parsed, or its answer fails the farmer-facing quality bar (wrong language,
// forbidden internal wording, or incoherent/garbled text) after one retry —
// so the caller always has a safe, already-localized deterministic fallback
// (basicAgricultureFallbackService) to use instead.

const LANG_NAME = { en: "English", hi: "Hindi", hinglish: "simple Hindi-English (Hinglish)" };

const LANGUAGE_RULES = {
  en: "Answer in simple English only. Use \"to\" for numeric ranges (e.g. \"50 to 60 degrees\"), never a hyphen.",
  hi: "Answer only in natural Hindi, written in Devanagari script. Do not write English sentences. Use \"से\" for numeric ranges (e.g. \"50 से 60 डिग्री\"), never a hyphen like \"50-60\".",
  hinglish: "Answer only in simple Hinglish (Hindi words written in Latin/Roman script, mixed with common English farm words). Use \"se\" for numeric ranges (e.g. \"50 se 60 degree\"), never a hyphen. Do not use Devanagari script."
};

// This is the core fix for two real problems seen in manual testing: (1) the
// model echoed back words like "Record 1"/"records" straight from its own
// prompt, and (2) telling it to synthesize from multiple long fact blocks in
// Hindi sometimes produced repeated/garbled sentences. Framing the KB facts
// as silent background knowledge (never labelled "Record N") and asking for
// ONE direct, short answer addresses both.
const SAFETY_RULES = [
  "You are writing for a farmer, not a developer or agronomist.",
  "You will be given background knowledge below. Use it silently to write your own direct answer — never mention records, a database, JSON, semantic search, vector or model scores, or a knowledge base. Never say the word \"record\" or \"records\".",
  "Give direct, practical advice a farmer can act on today. Do not tell the farmer to go read or check any record — just tell them what to do.",
  "Do not give exact pesticide, fungicide, or fertilizer dosage unless it is explicitly present in the background knowledge below.",
  "Do not diagnose any disease with certainty; say 'possible' and recommend local verification.",
  "Never invent source names or URLs.",
  "Never claim the information is expert-reviewed.",
  "For severe crop damage, advise contacting a local agriculture officer or KVK.",
  "Keep it short: 2-4 plain sentences. If unsure, say so briefly.",
  "Do not change language halfway through the answer.",
  "Return strict JSON only, with no text before or after the JSON object."
].join(" ");

const DOSAGE_RE = /\b\d+(\.\d+)?\s?(kg|kgs|g|gram|grams|ml|l|litre|litres|liter|liters|%)\b/i;
const URL_RE = /https?:\/\/\S+/gi;

function parseJsonObject(text) {
  const raw = String(text || "").trim();
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (error) {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(raw.slice(start, end + 1));
      } catch (innerError) {
        return null;
      }
    }
  }
  return null;
}

// Presents KB facts as unlabeled background knowledge (no "Record N:"
// prefix) so the model has no record/numbering vocabulary to echo back.
function buildContext(records = []) {
  return records.slice(0, 5).map((r) => {
    const parts = [
      `crop: ${r.crop}`,
      `topic: ${r.topic}`,
      r.recommendation ? `guidance: ${r.recommendation}` : "",
      r.preventiveMeasures ? `precautions: ${r.preventiveMeasures}` : "",
      r.safetyNotes ? `safety: ${r.safetyNotes}` : ""
    ].filter(Boolean);
    return `- ${parts.join("; ")}`;
  }).join("\n");
}

// Calls Ollama for a strict-JSON answer, retrying once (with a sharper
// reminder) if the JSON fails to parse or mainAnswer fails the farmer-facing
// quality bar (wrong language, forbidden wording, or incoherent/garbled
// text). Sanitizes whatever passes as a final safety net. Returns null
// (never raw/unsanitized model text) if both attempts fail.
async function generateSafeJson({ system, prompt, language }) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const attemptPrompt = attempt === 0
      ? prompt
      : `${prompt}\n\nYour previous answer was rejected for not following the rules. ${LANGUAGE_RULES[language] || LANGUAGE_RULES.en} Never use the word "record". Write ONE short, clear, direct answer. Return strict JSON only.`;
    // eslint-disable-next-line no-await-in-loop
    const res = await generate({ prompt: attemptPrompt, system });
    if (!res.ok) return null;
    const parsed = parseJsonObject(res.text);
    if (!parsed || typeof parsed.mainAnswer !== "string" || !parsed.mainAnswer.trim()) continue;
    const cleanMain = sanitizeFarmerText(parsed.mainAnswer, language);
    const quality = checkAnswerQuality(cleanMain, language);
    if (!quality.ok) continue;
    const cleanExtra = sanitizeFarmerText(parsed.extraInfo || "", language);
    return { mainAnswer: cleanMain, extraInfo: cleanExtra, model: res.model };
  }
  return null;
}

function scrub(text, { allowDosage }) {
  let out = String(text || "");
  out = out.replace(URL_RE, "[source removed]"); // never surface model-invented URLs
  if (!allowDosage && DOSAGE_RE.test(out)) {
    out += "\n\n(Exact quantities were omitted for safety — confirm dosage with a local expert or a reviewed source.)";
  }
  return out.trim();
}

function recordsAllowDosage(records = []) {
  return records.some((r) => r.reviewed && (r.sourceUrl || r.sourceName));
}

async function groundedRewrite({ query, language = "en", records = [], base }) {
  if (!llmEnabled() || !records.length) return null;
  const lang = LANG_NAME[language] || "English";
  const context = buildContext(records);
  const system = `You are KrishiMitra's friendly agricultural helper. ${SAFETY_RULES} Respond in ${lang}. ${LANGUAGE_RULES[language] || LANGUAGE_RULES.en}`;
  const prompt = `Background knowledge for crop "${records[0]?.crop || ""}" (do not mention this list or its structure in your answer):\n${context}\n\nFarmer question: ${query}\n\nReturn strict JSON only with keys: mainAnswer, extraInfo. mainAnswer must be direct, practical advice for the farmer in 2-4 sentences. extraInfo is one short additional tip.`;
  const result = await generateSafeJson({ system, prompt, language });
  // Both attempts failed the quality bar — keep the deterministic base answer
  // instead of leaking a garbled or wrong-language reply.
  if (!result) return null;
  const main = scrub(result.mainAnswer, { allowDosage: recordsAllowDosage(records) });
  const extra = scrub(result.extraInfo || base?.extraInfo || "", { allowDosage: recordsAllowDosage(records) });
  return {
    ...base,
    answerMode: "llm_assisted_grounded",
    mainAnswer: main,
    extraInfo: extra,
    caution: localizedCaution("aiGrounded", language),
    requiresExpertReview: true,
    aiAssisted: true,
    retrieval: { ...(base?.retrieval || {}), llm: result.model }
  };
}

async function generalFallback({ query, language = "en", crop = "" }) {
  if (!llmEnabled() || process.env.ALLOW_AI_GENERAL_KNOWLEDGE_FALLBACK === "false") return null;
  const lang = LANG_NAME[language] || "English";
  const system = `You are KrishiMitra's friendly agricultural helper giving BASIC general guidance only. ${SAFETY_RULES} Respond in ${lang}. ${LANGUAGE_RULES[language] || LANGUAGE_RULES.en}`;
  const prompt = `Farmer question: ${query}\nCrop (if known): ${crop || "unknown"}\n\nReturn strict JSON only with keys: mainAnswer, extraInfo. mainAnswer must be basic, general, safe, direct guidance in 2-4 sentences, and must make clear this is general information, not expert advice.`;
  const result = await generateSafeJson({ system, prompt, language });
  // Both attempts failed — return null so the caller falls through to the
  // deterministic, fully-localized basicAgricultureFallbackService template.
  if (!result) return null;
  const main = scrub(result.mainAnswer, { allowDosage: false });
  const extra = scrub(result.extraInfo || "", { allowDosage: false });
  return {
    answerMode: "ai_general_fallback",
    mainAnswer: main,
    extraInfo: extra,
    caution: localizedCaution("aiGeneral", language),
    sourcesUsed: [],
    confidence: "Low",
    requiresExpertReview: true,
    aiAssisted: true,
    retrieval: { method: "ollama_local", kbMatch: "weak_or_none", llm: result.model }
  };
}

module.exports = { groundedRewrite, generalFallback };
