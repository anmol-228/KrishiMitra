const router = require("express").Router();
const { processChatbotMessage } = require("../controllers/chatbotController");
const { chatbotRateLimiter } = require("../middleware/rateLimiter");

router.post("/message", chatbotRateLimiter, processChatbotMessage);

module.exports = router;
