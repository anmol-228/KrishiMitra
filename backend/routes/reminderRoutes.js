const router = require("express").Router();
const controller = require("../controllers/reminderController");

router.get("/", controller.listReminders);
router.post("/", controller.createReminder);
router.put("/:id/complete", controller.completeReminder);
router.put("/:id/dismiss", controller.dismissReminder);

module.exports = router;
