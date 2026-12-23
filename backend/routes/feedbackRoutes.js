const router = require("express").Router();
const controller = require("../controllers/feedbackController");

router.post("/", controller.createFeedback);

module.exports = router;
