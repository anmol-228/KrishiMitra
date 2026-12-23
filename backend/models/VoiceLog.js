const mongoose = require("mongoose");

const schema = new mongoose.Schema(
  {
    userId: String,
    originalText: String,
    normalizedText: String,
    language: String,
    detectedIntent: String,
    confidence: Number,
    entities: Object,
    response: String,
    success: Boolean
  },
  { timestamps: true }
);

module.exports = mongoose.model("VoiceLog", schema);
