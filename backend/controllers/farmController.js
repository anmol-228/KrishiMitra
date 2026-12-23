const Farm = require("../models/Farm");
const asyncHandler = require("../utils/asyncHandler");
const { scopedUserId } = require("../utils/userScope");

// Request bodies are client-controlled: drop Mongo operators and keep userId a plain string.
function safeBody(body = {}) {
  const out = Object.fromEntries(Object.entries(body).filter(([key]) => !key.startsWith("$") && key !== "_id"));
  if ("userId" in out) out.userId = scopedUserId(out.userId);
  return out;
}

exports.listFarms = asyncHandler(async (req, res) => {
  const query = req.query.userId ? { userId: scopedUserId(req.query.userId) } : {};
  res.json(await Farm.find(query).sort({ createdAt: -1 }));
});

exports.createFarm = asyncHandler(async (req, res) => {
  res.status(201).json(await Farm.create(safeBody(req.body)));
});
