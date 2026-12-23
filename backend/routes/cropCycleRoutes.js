const router = require("express").Router();
const controller = require("../controllers/cropCycleController");

router.get("/", controller.listCropCycles);
router.post("/", controller.createCropCycle);
router.get("/active", controller.listActiveCropCycles);
router.get("/:id", controller.getCropCycle);
router.put("/:id", controller.updateCropCycle);

module.exports = router;
