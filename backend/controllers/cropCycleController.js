const CropCycle = require("../models/CropCycle");
const asyncHandler = require("../utils/asyncHandler");
const { createOrUpdateCropCycle, getActiveCropCycles } = require("../services/cropCycleService");
const { isDbConnected } = require("../services/dbState");
const memoryStore = require("../services/memoryStore");
const { scopedUserId, primitiveFilter } = require("../utils/userScope");

// Optional ?userId=... ownership scope shared by the get/update handlers.
function ownerFilter(req) {
  return req.query.userId !== undefined ? { userId: scopedUserId(req.query.userId) } : {};
}

exports.listCropCycles = asyncHandler(async (req, res) => {
  const query = primitiveFilter(req.query);
  if (query.userId !== undefined) query.userId = scopedUserId(query.userId);
  if (isDbConnected()) {
    res.json(await CropCycle.find(query).sort({ updatedAt: -1 }));
    return;
  }
  res.json(await getActiveCropCycles({ ...query, status: query.status || "Active" }));
});

exports.createCropCycle = asyncHandler(async (req, res) => {
  res.status(201).json(await createOrUpdateCropCycle({ text: req.body.notes || "", entities: req.body, userId: scopedUserId(req.body.userId) }));
});

exports.listActiveCropCycles = asyncHandler(async (req, res) => {
  res.json(await getActiveCropCycles({ userId: req.query.userId }));
});

exports.getCropCycle = asyncHandler(async (req, res) => {
  const owner = ownerFilter(req);
  const cropCycle = isDbConnected()
    ? await CropCycle.findOne({ _id: req.params.id, ...owner })
    : memoryStore.list("cropCycles").find((item) => item._id === req.params.id && (owner.userId === undefined || (item.userId || "") === owner.userId));
  if (!cropCycle) return res.status(404).json({ error: "Crop cycle not found" });
  return res.json(cropCycle);
});

exports.updateCropCycle = asyncHandler(async (req, res) => {
  // The owner of a record is fixed: a request body may not reassign it.
  const { userId: _ignoredUserId, _id: _ignoredId, ...patch } = req.body || {};
  const owner = ownerFilter(req);
  const cropCycle = isDbConnected()
    ? await CropCycle.findOneAndUpdate({ _id: req.params.id, ...owner }, patch, { new: true })
    : memoryStore.update("cropCycles", req.params.id, patch, owner.userId);
  if (!cropCycle) return res.status(404).json({ error: "Crop cycle not found" });
  return res.json(cropCycle);
});
