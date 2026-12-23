const { rankKnowledge } = require("./knowledgeRetrievalService");
const { semanticSearch } = require("./semanticKnowledgeService");
const { rewriteWithOllama } = require("./ollamaGroundedRewriteService");
const { getBasicFallback } = require("./basicAgricultureFallbackService");
const { buildFarmerKnowledgeAnswer } = require("./farmerKnowledgeAnswerBuilder");

const NO_MATCH = {
  en: 'No strong information was found for this question. Please mention the crop and problem a little more clearly, like "Why are tomato leaves turning yellow?"',
  hi: 'इस प्रश्न के लिए ज्ञान-आधार में मजबूत जानकारी नहीं मिली। कृपया फसल और समस्या थोड़ा स्पष्ट बताएं, जैसे "टमाटर के पत्ते पीले क्यों हैं?"।',
  hinglish: 'Is sawal ke liye kaafi jankari nahi mili. Kripya crop aur problem thoda clearly batayein, jaise "tamatar ke patte peele kyu hain?"'
};

// Knowledge answering pipeline (free, local-first):
//   1. semantic MiniLM retrieval (if enabled + index built)
//   2. lexical TF-IDF retrieval fallback
//   3. strong match  -> grounded KB answer (optional Ollama rewrite)
//      weak/no match  -> deterministic safe_basic_fallback
// Always returns { found, score, records, answer }. Never throws.

const MIN_SCORE = Number(process.env.KNOWLEDGE_MIN_SEMANTIC_SCORE || process.env.KB_MIN_SCORE || 0.45);
const STRONG_SCORE = Number(process.env.KNOWLEDGE_STRONG_SEMANTIC_SCORE || 0.62);
const LEXICAL_MIN_SCORE = Number(process.env.KNOWLEDGE_MIN_LEXICAL_SCORE || 0.12);

function fromSemantic(topK) {
  return topK.map((r) => ({
    crop: r.crop,
    category: r.category,
    topic: r.topic,
    recommendation: r.recommendation,
    preventiveMeasures: r.preventiveMeasures,
    safetyNotes: r.safetyNotes,
    sourceName: r.sourceName,
    sourceUrl: r.sourceUrl,
    sourceType: r.sourceType || "",
    reviewed: Boolean(r.reviewed),
    confidenceLevel: r.confidenceLevel || "Low",
    riskLevel: r.riskLevel || "Medium",
    retrievalScore: r.score
  }));
}

async function answerKnowledgeQuery(query, topK = 5, options = {}) {
  const language = options.language || "en";
  const crop = options.crop || "";
  const effectiveTopK = Number(process.env.KNOWLEDGE_TOP_K || process.env.KB_TOP_K || topK || 5);

  let records = [];
  let semanticAvailable = false;
  let retrieval = { method: "semantic_minilm", score: 0, coverage: "none", topKCount: 0 };
  let llm = {
    provider: process.env.LLM_PROVIDER || "ollama",
    model: process.env.OLLAMA_MODEL || "qwen2.5:3b-instruct",
    status: process.env.ENABLE_LLM_ASSISTANT === "true" ? "unavailable" : "disabled"
  };

  // 1. Semantic retrieval.
  try {
    const semantic = await semanticSearch(query, effectiveTopK);
    semanticAvailable = Boolean(semantic.available);
    retrieval = {
      method: "semantic_minilm",
      score: semantic.bestScore || 0,
      bestScore: semantic.bestScore || 0,
      coverage: semantic.coverage || "none",
      topKCount: semantic.topK?.length || 0,
      model: semantic.model
    };
    if (semantic.available && semantic.topK.length) {
      const semanticRecords = fromSemantic(semantic.topK);
      const semanticScore = semanticRecords[0]?.retrievalScore || 0;
      if (semanticScore >= MIN_SCORE) {
        records = semanticRecords;
      }
    }
  } catch (semanticError) {
    /* fall through to lexical */
  }

  // 2. Lexical fallback only when MiniLM is unavailable. If MiniLM returns a
  // weak match, we do not let a lexical hit promote low-confidence evidence.
  if (!records.length && !semanticAvailable) {
    const ranked = await rankKnowledge(query, effectiveTopK);
    const useful = ranked.filter((item) => item.score >= LEXICAL_MIN_SCORE);
    records = useful.map((item) => ({ ...item.record, retrievalScore: item.score }));
    retrieval = {
      method: "lexical_tfidf",
      score: useful[0]?.score || 0,
      bestScore: useful[0]?.score || 0,
      coverage: useful.length ? "weak" : "none",
      topKCount: useful.length
    };
  }

  // 3. We have records -> direct, farmer-facing advice grounded in them.
  // (Not the records' own raw text: the synthetic dataset's recommendation/
  // preventiveMeasures fields are near-identical generic boilerplate, not
  // real per-topic advice, so showing them directly was the "raw record-like
  // answer" problem seen in manual testing. buildFarmerKnowledgeAnswer uses
  // the curated, multilingual basicAgricultureFallbackService templates for
  // the actual advice and keeps the matched records only as provenance.)
  if (records.length) {
    let answer = buildFarmerKnowledgeAnswer({ query, crop, records, language });
    answer.answerMode = "semantic_kb_deterministic";
    answer.retrieval = { ...retrieval, ...(answer.retrieval || {}) };

    // Optional Ollama/Qwen grounded rewrite. It is called only after evidence
    // exists and never for weak/no-evidence fallbacks.
    try {
      const rewritten = await rewriteWithOllama({ query, language, records, base: answer, entities: { crop } });
      llm = {
        provider: rewritten.provider || llm.provider,
        model: rewritten.model || llm.model,
        status: rewritten.status || llm.status
      };
      if (rewritten.answer) answer = rewritten.answer;
    } catch (rewriteError) {
      llm = { ...llm, status: "unavailable" };
    }
    answer.language = language;
    answer.llm = llm;
    return {
      found: true,
      score: retrieval.score,
      records,
      answer,
      developerDetails: buildDeveloperDetails(retrieval, llm, records)
    };
  }

  // 4. Deterministic, language-aware basic guidance for an obvious crop question.
  //    This guarantees a useful answer instead of a bare "no match".
  const basic = getBasicFallback({ query, language, crop });
  if (basic) {
    basic.language = language;
    basic.llm = { ...llm, status: process.env.ENABLE_LLM_ASSISTANT === "true" ? "rejected" : "disabled" };
    basic.retrieval = { ...(basic.retrieval || {}), attemptedMethod: retrieval.method, bestScore: retrieval.bestScore || 0 };
    return {
      found: false,
      score: retrieval.score,
      records: [],
      answer: basic,
      developerDetails: buildDeveloperDetails(retrieval, basic.llm, [])
    };
  }

  // 5. Last-resort localized no-match (no crop to anchor on).
  const answer = {
    answerMode: "safe_basic_fallback",
    mainAnswer: NO_MATCH[language] || NO_MATCH.en,
    extraInfo: "",
    caution: NO_MATCH[language] || NO_MATCH.en,
    sourcesUsed: [],
    confidence: "Low",
    requiresExpertReview: true,
    retrieval: { method: retrieval.method, score: retrieval.score, kbMatch: "none" },
    language,
    llm: { ...llm, status: process.env.ENABLE_LLM_ASSISTANT === "true" ? "rejected" : "disabled" }
  };
  return {
    found: false,
    score: retrieval.score,
    records: [],
    answer,
    developerDetails: buildDeveloperDetails(retrieval, answer.llm, [])
  };
}

function buildDeveloperDetails(retrieval, llm, records = []) {
  return {
    retrieval: {
      method: retrieval.method || "semantic_minilm",
      bestScore: retrieval.bestScore ?? retrieval.score ?? 0,
      topKCount: retrieval.topKCount || records.length || 0,
      coverage: retrieval.coverage || "none"
    },
    llm: {
      provider: llm.provider || "ollama",
      model: llm.model || process.env.OLLAMA_MODEL || "qwen2.5:3b-instruct",
      status: llm.status || "disabled"
    },
    grounding: {
      evidenceCount: records.length,
      reviewed: records.length ? records.every((record) => Boolean(record.reviewed)) : false
    }
  };
}

module.exports = { answerKnowledgeQuery, MIN_SCORE, STRONG_SCORE, buildDeveloperDetails };
