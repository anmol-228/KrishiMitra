const router = require("express").Router();
const controller = require("../controllers/plotController");

router.get("/", controller.listPlots);
router.post("/", controller.createPlot);
router.get("/:id", controller.getPlot);
router.put("/:id", controller.updatePlot);

module.exports = router;
