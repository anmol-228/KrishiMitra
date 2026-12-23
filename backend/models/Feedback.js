const mongoose = require("mongoose");

const schema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    voiceLogId: { type: mongoose.Schema.Types.ObjectId, ref: "VoiceLog" },
    feedbackType: { type: String, enum: ["correct", "incorrect", "helpful", "not_helpful"] },
    correctedIntent: String,
    correctedEntities: Object,
    comment: String
  },
  { timestamps: true }
);

module.exports = mongoose.model("Feedback", schema);
