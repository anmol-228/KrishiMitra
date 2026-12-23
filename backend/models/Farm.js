const mongoose = require("mongoose");

const schema = new mongoose.Schema(
  {
    userId: String,
    farmName: String,
    village: String,
    district: String,
    state: String,
    totalArea: Number,
    areaUnit: { type: String, enum: ["acre", "hectare", "bigha"], default: "acre" }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Farm", schema);
