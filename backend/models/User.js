const mongoose = require("mongoose");

const schema = new mongoose.Schema(
  {
    name: { type: String, default: "Demo Farmer" },
    preferredLanguage: { type: String, enum: ["en", "hi", "hinglish"], default: "en" }
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", schema);
