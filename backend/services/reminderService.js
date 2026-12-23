const Reminder = require("../models/Reminder");
const memoryStore = require("./memoryStore");
const { isDbConnected } = require("./dbState");
const { addDays } = require("../utils/dateFormatter");
const { scopedUserId, primitiveFilter } = require("../utils/userScope");

async function createReminder({ text, language, entities, userId = "" }) {
  const payload = {
    userId,
    crop: entities.crop,
    activity: entities.activity,
    plot: entities.plot,
    fieldName: entities.fieldName,
    fieldNumber: entities.fieldNumber,
    reminderDate: entities.reminderDate || addDays(new Date(), 1),
    message: text,
    rawText: text,
    language,
    status: "Pending"
  };
  if (isDbConnected()) return Reminder.create(payload);
  return memoryStore.add("reminders", payload);
}

async function listReminders(options = "Pending") {
  const query = typeof options === "string" ? { status: options } : { status: "Pending", ...primitiveFilter(options) };
  // Scope when the key is present, including "" (anonymous); omit it for an unscoped listing.
  if (query.userId !== undefined) query.userId = scopedUserId(query.userId);
  if (isDbConnected()) return Reminder.find(query).sort({ reminderDate: 1 }).limit(50);
  return memoryStore.list("reminders").filter((item) => {
    if (query.status && item.status !== query.status) return false;
    if (query.userId !== undefined && (item.userId || "") !== query.userId) return false;
    if (query.crop && item.crop !== query.crop) return false;
    if (query.fieldNumber && String(item.fieldNumber || "") !== String(query.fieldNumber)) return false;
    return true;
  });
}

async function updateReminderStatus(id, status) {
  if (isDbConnected()) return Reminder.findByIdAndUpdate(id, { status }, { new: true });
  return memoryStore.update("reminders", id, { status });
}

module.exports = { createReminder, listReminders, updateReminderStatus };
