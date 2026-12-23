const router = require("express").Router();
const controller = require("../controllers/farmController");

router.get("/", controller.listFarms);
router.post("/", controller.createFarm);

module.exports = router;
