const KnowledgeBase = require("../models/KnowledgeBase");
const seedKnowledge = require("../seed/knowledgeBaseData");
const { isDbConnected } = require("./dbState");

function tokenize(text = "") {
  return String(text)
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

function score(query, record) {
  const queryTokens = new Set(tokenize(query));
  const recordTokens = new Set(tokenize(record.searchableText || `${record.crop} ${record.topic} ${record.keywords?.join(" ")}`));
  if (!queryTokens.size || !recordTokens.size) return 0;
  let overlap = 0;
  queryTokens.forEach((token) => {
    if (recordTokens.has(token)) overlap += 1;
  });
  return overlap / Math.sqrt(queryTokens.size * recordTokens.size);
}

async function rankKnowledge(query, limit = 5) {
  const records = isDbConnected() ? await KnowledgeBase.find({}).limit(1200) : seedKnowledge;
  const ranked = records
    .map((record, index) => ({ record: record.toObject ? record.toObject() : record, score: score(query, record), index }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
  return ranked;
}

async function searchKnowledge(query, threshold = 0.18) {
  const ranked = await rankKnowledge(query, 5);
  const best = ranked[0];
  if (!best || best.score < threshold) {
    return { found: false, score: best ? best.score : 0, record: null };
  }
  return { found: true, score: best.score, record: best.record, matches: ranked };
}

module.exports = { searchKnowledge, rankKnowledge };
