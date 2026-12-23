const mongoose = require("mongoose");

const schema = new mongoose.Schema(
  {
    userId: String,
    farmId: { type: mongoose.Schema.Types.ObjectId, ref: "Farm" },
    plotId: { type: mongoose.Schema.Types.ObjectId, ref: "Plot" },
    cropCycleId: { type: mongoose.Schema.Types.ObjectId, ref: "CropCycle" },
    crop: String,
    activity: String,
    plot: String,
    fieldName: String,
    fieldNumber: String,
    inputUsed: String,
    quantity: Number,
    quantityUnit: String,
    growthStage: String,
    symptom: String,
    batchId: String,
    date: { type: Date, default: Date.now },
    rawText: String,
    language: { type: String, enum: ["en", "hi", "hinglish"], default: "en" },
    source: { type: String, enum: ["voice", "manual"], default: "voice" }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Activity", schema);
