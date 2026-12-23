const Activity = require("../models/Activity");
const Reminder = require("../models/Reminder");
const CropCycle = require("../models/CropCycle");
const memoryStore = require("./memoryStore");
const { isDbConnected } = require("./dbState");
const { scopedUserId } = require("../utils/userScope");

function parseDate(value, fallback) {
  if (!value) return fallback;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? fallback : date;
}

function inRange(date, startDate, endDate) {
  if (!date) return false;
  const time = new Date(date).getTime();
  return time >= startDate.getTime() && time <= endDate.getTime();
}

function matchesFilters(event, filters) {
  // A present userId (even "") is a strict scope; omit the key for an unscoped listing.
  if (filters.userId !== undefined && (event.userId || "") !== scopedUserId(filters.userId)) return false;
  if (filters.crop && event.crop !== filters.crop) return false;
  if (filters.fieldNumber && String(event.fieldNumber || "") !== String(filters.fieldNumber)) return false;
  if (filters.plotId && String(event.plotId || "") !== String(filters.plotId)) return false;
  if (filters.eventType && event.eventType !== filters.eventType) return false;
  return true;
}

async function listCalendarEvents(filters = {}) {
  const now = new Date();
  const startDate = parseDate(filters.startDate, new Date(now.getFullYear(), now.getMonth(), 1));
  const endDate = parseDate(filters.endDate, new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59));

  // Scope in the database query itself: filtering by user only after a global
  // limit() would silently drop a user's events once other users' records fill it.
  const scope = filters.userId !== undefined ? { userId: scopedUserId(filters.userId) } : {};
  const [activities, reminders, cycles] = isDbConnected()
    ? await Promise.all([
        Activity.find({ ...scope, date: { $gte: startDate, $lte: endDate } }).limit(300),
        Reminder.find({ ...scope, reminderDate: { $gte: startDate, $lte: endDate } }).limit(300),
        CropCycle.find({ ...scope }).limit(200)
      ])
    : [memoryStore.list("activities"), memoryStore.list("reminders"), memoryStore.list("cropCycles")];

  const events = [
    ...activities.map((item) => ({
      id: String(item._id),
      userId: item.userId,
      eventType: "activity",
      title: item.activity || "Activity",
      crop: item.crop,
      plotId: item.plotId,
      fieldNumber: item.fieldNumber,
      fieldName: item.fieldName,
      date: item.date || item.createdAt,
      status: "Completed",
      description: item.rawText || ""
    })),
    ...reminders.map((item) => ({
      id: String(item._id),
      userId: item.userId,
      eventType: "reminder",
      title: item.activity || "Reminder",
      crop: item.crop,
      plotId: item.plotId,
      fieldNumber: item.fieldNumber,
      fieldName: item.fieldName,
      date: item.reminderDate,
      status: item.status,
      description: item.message || item.rawText || ""
    })),
    ...cycles.flatMap((item) => {
      const cycleEvents = [];
      if (item.sowingDate) {
        cycleEvents.push({
          id: `${item._id}_sowing`,
          userId: item.userId,
          eventType: "crop_cycle",
          title: "Sowing",
          crop: item.crop,
          plotId: item.plotId,
          fieldNumber: item.fieldNumber,
          fieldName: item.fieldName,
          date: item.sowingDate,
          status: item.status,
          description: item.notes || ""
        });
      }
      if (item.expectedHarvestDate) {
        cycleEvents.push({
          id: `${item._id}_expected_harvest`,
          userId: item.userId,
          eventType: "crop_cycle",
          title: "Expected Harvest",
          crop: item.crop,
          plotId: item.plotId,
          fieldNumber: item.fieldNumber,
          fieldName: item.fieldName,
          date: item.expectedHarvestDate,
          status: item.status,
          description: item.notes || ""
        });
      }
      return cycleEvents;
    })
  ]
    .filter((event) => inRange(event.date, startDate, endDate))
    .filter((event) => matchesFilters(event, filters))
    .sort((a, b) => new Date(a.date) - new Date(b.date));

  return events;
}

module.exports = { listCalendarEvents };
