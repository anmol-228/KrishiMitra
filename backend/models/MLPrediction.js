const mongoose = require("mongoose");

const schema = new mongoose.Schema(
  {
    voiceLogId: { type: mongoose.Schema.Types.ObjectId, ref: "VoiceLog" },
    modelName: String,
    modelVersion: String,
    predictedIntent: String,
    confidence: Number,
    fallbackUsed: Boolean
  },
  { timestamps: true }
);

module.exports = mongoose.model("MLPrediction", schema);
