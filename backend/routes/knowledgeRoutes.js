const router = require("express").Router();
const controller = require("../controllers/knowledgeController");

router.get("/", controller.listKnowledge);
router.post("/search", controller.search);

module.exports = router;
