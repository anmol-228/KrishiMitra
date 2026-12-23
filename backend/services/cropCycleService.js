const CropCycle = require("../models/CropCycle");
const memoryStore = require("./memoryStore");
const { isDbConnected } = require("./dbState");
const { scopedUserId, primitiveFilter } = require("../utils/userScope");

async function createOrUpdateCropCycle({ text, entities, userId = "" }) {
  if (!entities.crop) {
    const error = new Error("Crop is required for crop cycle logging.");
    error.status = 400;
    throw error;
  }

  const payload = {
    userId,
    crop: entities.crop,
    plot: entities.plot,
    fieldName: entities.fieldName,
    fieldNumber: entities.fieldNumber,
    growthStage: entities.growthStage || (entities.activity === "Sowing" ? "Sowing" : ""),
    sowingDate: entities.activity === "Sowing" ? new Date() : undefined,
    status: "Active",
    notes: text
  };
  if (isDbConnected()) {
    const existing = await CropCycle.findOne({ userId, crop: entities.crop, fieldNumber: entities.fieldNumber, status: "Active" }).sort({ updatedAt: -1 });
    if (existing) {
      Object.assign(existing, Object.fromEntries(Object.entries(payload).filter(([, value]) => value)));
      return existing.save();
    }
    return CropCycle.create(payload);
  }
  const existing = memoryStore.list("cropCycles").find((item) => item.userId === userId && item.crop === entities.crop && String(item.fieldNumber || "") === String(entities.fieldNumber || "") && item.status === "Active");
  if (existing) return memoryStore.update("cropCycles", existing._id, payload);
  return memoryStore.add("cropCycles", payload);
}

async function createOrUpdateCropCycles({ text, entities, userId = "" }) {
  const crops = Array.isArray(entities.crops) && entities.crops.length ? entities.crops : [entities.crop].filter(Boolean);
  if (crops.length <= 1) return [await createOrUpdateCropCycle({ text, entities: { ...entities, crop: crops[0] || entities.crop }, userId })];
  const created = [];
  for (const crop of crops) {
    created.push(await createOrUpdateCropCycle({ text, entities: { ...entities, crop }, userId }));
  }
  return created;
}

async function getActiveCropCycles(query = {}) {
  // Drop undefined/operator values; a present userId (even "") is a strict scope.
  const filter = { status: "Active", ...primitiveFilter(query) };
  if (filter.userId !== undefined) filter.userId = scopedUserId(filter.userId);
  if (isDbConnected()) return CropCycle.find(filter).sort({ updatedAt: -1 }).limit(20);
  return memoryStore.list("cropCycles").filter((item) => {
    if (filter.status && item.status !== filter.status) return false;
    if (filter.userId !== undefined && (item.userId || "") !== filter.userId) return false;
    if (filter.crop && item.crop !== filter.crop) return false;
    if (filter.fieldNumber && String(item.fieldNumber || "") !== String(filter.fieldNumber)) return false;
    return true;
  });
}

module.exports = { createOrUpdateCropCycle, createOrUpdateCropCycles, getActiveCropCycles };
