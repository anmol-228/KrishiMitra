const Reminder = require("../models/Reminder");
const asyncHandler = require("../utils/asyncHandler");
const reminderService = require("../services/reminderService");
const memoryStore = require("../services/memoryStore");
const { isDbConnected } = require("../services/dbState");
const { scopedUserId } = require("../utils/userScope");

// When the caller supplies ?userId=..., only that user's reminder may change
// (in-memory and MongoDB modes behave the same). Without it the legacy
// unscoped behavior is kept for local/dev use.
function ownerFilter(req) {
  return req.query.userId !== undefined ? { userId: scopedUserId(req.query.userId) } : {};
}

async function setStatus(req, status) {
  if (isDbConnected()) {
    return Reminder.findOneAndUpdate({ _id: req.params.id, ...ownerFilter(req) }, { status }, { new: true });
  }
  const owner = req.query.userId !== undefined ? scopedUserId(req.query.userId) : undefined;
  return memoryStore.update("reminders", req.params.id, { status }, owner);
}

exports.listReminders = asyncHandler(async (req, res) => {
  res.json(await reminderService.listReminders(req.query || {}));
});

exports.createReminder = asyncHandler(async (req, res) => {
  res.status(201).json(await reminderService.createReminder({
    text: req.body.message || req.body.rawText || "",
    language: req.body.language || "en",
    entities: req.body,
    userId: scopedUserId(req.body.userId)
  }));
});

exports.completeReminder = asyncHandler(async (req, res) => {
  const reminder = await setStatus(req, "Completed");
  if (!reminder) return res.status(404).json({ error: "Reminder not found" });
  return res.json(reminder);
});

exports.dismissReminder = asyncHandler(async (req, res) => {
  const reminder = await setStatus(req, "Dismissed");
  if (!reminder) return res.status(404).json({ error: "Reminder not found" });
  return res.json(reminder);
});
