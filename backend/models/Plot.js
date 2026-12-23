const mongoose = require("mongoose");

const schema = new mongoose.Schema(
  {
    userId: String,
    farmId: { type: mongoose.Schema.Types.ObjectId, ref: "Farm" },
    plotName: String,
    crop: String,
    area: Number,
    areaUnit: String,
    soilType: String,
    irrigationSource: String,
    notes: String
  },
  { timestamps: true }
);

module.exports = mongoose.model("Plot", schema);
