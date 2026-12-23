const router = require("express").Router();
const controller = require("../controllers/activityController");

router.get("/", controller.listActivities);
router.post("/", controller.createActivity);
router.get("/recent", controller.recentActivities);
router.get("/timeline", controller.timeline);

module.exports = router;
