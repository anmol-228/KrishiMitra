const router = require("express").Router();
const { processVoice, transcribeVoice } = require("../controllers/voiceController");

router.post("/process", processVoice);
router.post("/transcribe", transcribeVoice);

module.exports = router;
