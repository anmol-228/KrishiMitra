const Activity = require("../models/Activity");
const memoryStore = require("./memoryStore");
const { isDbConnected } = require("./dbState");
const { scopedUserId, primitiveFilter } = require("../utils/userScope");

async function createActivityLog({ text, language, entities, userId = "", source = "voice" }) {
  const payload = {
    userId,
    crop: entities.crop,
    activity: entities.activity,
    plot: entities.plot,
    fieldName: entities.fieldName,
    fieldNumber: entities.fieldNumber,
    inputUsed: entities.inputUsed,
    quantity: entities.quantity,
    quantityUnit: entities.quantityUnit,
    growthStage: entities.growthStage,
    symptom: entities.symptom,
    batchId: entities.batchId,
    date: new Date(),
    rawText: text,
    language,
    source
  };
  if (isDbConnected()) return Activity.create(payload);
  return memoryStore.add("activities", payload);
}

async function createActivityLogs({ text, language, entities, userId = "", source = "voice" }) {
  const crops = Array.isArray(entities.crops) && entities.crops.length ? entities.crops : [entities.crop].filter(Boolean);
  if (crops.length <= 1) {
    return [await createActivityLog({ text, language, entities: { ...entities, crop: crops[0] || entities.crop }, userId, source })];
  }
  const batchId = `batch_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const created = [];
  for (const crop of crops) {
    created.push(await createActivityLog({ text, language, entities: { ...entities, crop, batchId }, userId, source }));
  }
  return created;
}

// `query.userId` is a scope: when the key is present (even as ""), only that
// user's records match. Omit the key entirely for an unscoped listing.
async function listActivities(rawQuery = {}) {
  const query = primitiveFilter(rawQuery);
  if (query.userId !== undefined) query.userId = scopedUserId(query.userId);
  if (isDbConnected()) return Activity.find(query).sort({ date: -1 }).limit(100);
  return memoryStore.list("activities").filter((item) => {
    if (query.userId !== undefined && (item.userId || "") !== query.userId) return false;
    if (query.crop && item.crop !== query.crop) return false;
    if (query.fieldNumber && String(item.fieldNumber || "") !== String(query.fieldNumber)) return false;
    return true;
  });
}

module.exports = { createActivityLog, createActivityLogs, listActivities };
