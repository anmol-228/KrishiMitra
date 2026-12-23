const router = require("express").Router();
const { getFreeAiStatus } = require("../services/freeAiStatusService");
const memoryStore = require("../services/memoryStore");
const Activity = require("../models/Activity");
const Reminder = require("../models/Reminder");
const CropCycle = require("../models/CropCycle");
const Farm = require("../models/Farm");
const Plot = require("../models/Plot");
const VoiceLog = require("../models/VoiceLog");
const { isDbConnected } = require("../services/dbState");

router.get("/free-ai-status", async (req, res, next) => {
  try {
    res.json(await getFreeAiStatus());
  } catch (error) {
    next(error);
  }
});

router.post("/reset-user-data", async (req, res, next) => {
  try {
    const userId = String(req.body?.userId || req.query.userId || "").trim();
    if (!userId) {
      res.status(400).json({ success: false, error: "userId is required" });
      return;
    }
    const memoryDeleted = memoryStore.resetUser(userId);
    const mongoDeleted = {};
    if (isDbConnected()) {
      const collections = { activities: Activity, reminders: Reminder, cropCycles: CropCycle, farms: Farm, plots: Plot, voiceLogs: VoiceLog };
      for (const [name, Model] of Object.entries(collections)) {
        const result = await Model.deleteMany({ userId });
        mongoDeleted[name] = result.deletedCount || 0;
      }
    }
    res.json({ success: true, data: { memoryDeleted, mongoDeleted }, message: "User data reset", meta: { userId, mode: "real" } });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
