const Plot = require("../models/Plot");
const asyncHandler = require("../utils/asyncHandler");
const { scopedUserId } = require("../utils/userScope");

// Request bodies are client-controlled: drop Mongo operators and keep userId a plain string.
function safeBody(body = {}) {
  const out = Object.fromEntries(Object.entries(body).filter(([key]) => !key.startsWith("$") && key !== "_id"));
  if ("userId" in out) out.userId = scopedUserId(out.userId);
  return out;
}

exports.listPlots = asyncHandler(async (req, res) => {
  const query = req.query.userId ? { userId: scopedUserId(req.query.userId) } : {};
  res.json(await Plot.find(query).sort({ createdAt: -1 }));
});

exports.createPlot = asyncHandler(async (req, res) => {
  res.status(201).json(await Plot.create(safeBody(req.body)));
});

exports.getPlot = asyncHandler(async (req, res) => {
  const plot = await Plot.findById(req.params.id);
  if (!plot) return res.status(404).json({ error: "Plot not found" });
  return res.json(plot);
});

exports.updatePlot = asyncHandler(async (req, res) => {
  const plot = await Plot.findByIdAndUpdate(req.params.id, safeBody(req.body), { new: true });
  if (!plot) return res.status(404).json({ error: "Plot not found" });
  return res.json(plot);
});
