const Feedback = require("../models/Feedback");
const memoryStore = require("../services/memoryStore");
const { isDbConnected } = require("../services/dbState");
const asyncHandler = require("../utils/asyncHandler");

exports.createFeedback = asyncHandler(async (req, res) => {
  const payload = req.body;
  const saved = isDbConnected() ? await Feedback.create(payload) : memoryStore.add("feedback", payload);
  res.status(201).json(saved);
});
