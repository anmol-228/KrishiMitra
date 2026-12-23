const KnowledgeBase = require("../models/KnowledgeBase");
const asyncHandler = require("../utils/asyncHandler");
const { searchKnowledge } = require("../services/knowledgeRetrievalService");
const { primitiveFilter } = require("../utils/userScope");

exports.listKnowledge = asyncHandler(async (req, res) => {
  res.json(await KnowledgeBase.find(primitiveFilter(req.query)).limit(100));
});

exports.search = asyncHandler(async (req, res) => {
  const { query } = req.body;
  if (!query) return res.status(400).json({ error: "query is required" });
  return res.json(await searchKnowledge(query));
});
