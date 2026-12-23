const router = require("express").Router();
const { getCalendarEvents } = require("../controllers/calendarController");

router.get("/events", getCalendarEvents);

module.exports = router;
