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
    reminderDate: Date,
    message: String,
    status: { type: String, enum: ["Pending", "Completed", "Dismissed"], default: "Pending" },
    rawText: String,
    language: { type: String, enum: ["en", "hi", "hinglish"], default: "en" }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Reminder", schema);
