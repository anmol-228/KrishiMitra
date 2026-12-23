const mongoose = require("mongoose");

const schema = new mongoose.Schema(
  {
    userId: String,
    farmId: { type: mongoose.Schema.Types.ObjectId, ref: "Farm" },
    plotId: { type: mongoose.Schema.Types.ObjectId, ref: "Plot" },
    plot: String,
    fieldName: String,
    fieldNumber: String,
    crop: String,
    season: { type: String, enum: ["Kharif", "Rabi", "Zaid", "Other"], default: "Other" },
    sowingDate: Date,
    expectedHarvestDate: Date,
    actualHarvestDate: Date,
    growthStage: String,
    status: { type: String, enum: ["Planned", "Active", "Completed"], default: "Active" },
    notes: String
  },
  { timestamps: true }
);

module.exports = mongoose.model("CropCycle", schema);
