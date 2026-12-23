const mongoose = require("mongoose");

const schema = new mongoose.Schema(
  {
    crop: String,
    category: {
      type: String,
      enum: [
        "Disease",
        "Pest",
        "Fertilizer",
        "Irrigation",
        "Sowing",
        "Harvesting",
        "Symptom",
        "Soil",
        "Weed",
        "General",
        "Growth Stage",
        "Nutrient Deficiency",
        "Post Harvest",
        "Storage",
        "Field Preparation"
      ]
    },
    topic: String,
    growthStage: String,
    season: String,
    region: String,
    symptoms: [String],
    causes: [String],
    recommendation: [String],
    preventiveMeasures: [String],
    safetyNotes: String,
    keywords: [String],
    sourceName: String,
    sourceUrl: String,
    sourceType: { type: String, enum: ["ICAR", "Vikaspedia", "NIPHM", "Manual", "Other"], default: "Manual" },
    reviewed: { type: Boolean, default: false },
    confidenceLevel: { type: String, enum: ["High", "Medium", "Low"], default: "Medium" },
    riskLevel: { type: String, enum: ["High", "Medium", "Low"], default: "Medium" },
    searchableText: String,
    embedding: [Number]
  },
  { timestamps: true }
);

module.exports = mongoose.model("KnowledgeBase", schema);
