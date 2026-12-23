const Activity = require("../models/Activity");
const asyncHandler = require("../utils/asyncHandler");
const memoryStore = require("../services/memoryStore");
const { isDbConnected } = require("../services/dbState");
const { scopedUserId, primitiveFilter, safeBody } = require("../utils/userScope");

function sortByDateDesc(items) {
  return [...items].sort((a, b) => new Date(b.date || b.createdAt || 0) - new Date(a.date || a.createdAt || 0));
}

function memoryActivities(rawFilter = {}) {
  const filter = primitiveFilter(rawFilter);
  let items = memoryStore.list("activities");
  if (filter.userId !== undefined) items = items.filter((item) => (item.userId || "") === scopedUserId(filter.userId));
  if (filter.crop) items = items.filter((item) => item.crop === filter.crop);
  if (filter.fieldNumber) items = items.filter((item) => String(item.fieldNumber || "") === String(filter.fieldNumber));
  return sortByDateDesc(items);
}

exports.listActivities = asyncHandler(async (req, res) => {
  if (isDbConnected()) {
    const query = primitiveFilter(req.query);
    if (query.userId !== undefined) query.userId = scopedUserId(query.userId);
    res.json(await Activity.find(query).sort({ date: -1 }).limit(100));
    return;
  }
  res.json(memoryActivities(req.query || {}).slice(0, 100));
});

exports.createActivity = asyncHandler(async (req, res) => {
  if (isDbConnected()) {
    res.status(201).json(await Activity.create(safeBody(req.body)));
    return;
  }
  res.status(201).json(memoryStore.add("activities", { ...safeBody(req.body), date: req.body.date || new Date() }));
});

exports.recentActivities = asyncHandler(async (req, res) => {
  if (isDbConnected()) {
    const query = req.query.userId !== undefined ? { userId: scopedUserId(req.query.userId) } : {};
    res.json(await Activity.find(query).sort({ date: -1 }).limit(10));
    return;
  }
  res.json(memoryActivities(req.query || {}).slice(0, 10));
});

exports.timeline = asyncHandler(async (req, res) => {
  const query = typeof req.query.crop === "string" && req.query.crop ? { crop: req.query.crop } : {};
  if (req.query.userId !== undefined) query.userId = scopedUserId(req.query.userId);
  if (isDbConnected()) {
    res.json(await Activity.find(query).sort({ date: -1 }).limit(50));
    return;
  }
  res.json(memoryActivities(query).slice(0, 50));
});
