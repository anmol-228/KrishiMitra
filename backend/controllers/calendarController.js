const { listCalendarEvents } = require("../services/calendarService");

async function getCalendarEvents(req, res, next) {
  try {
    const events = await listCalendarEvents(req.query);
    res.json({ events, count: events.length });
  } catch (error) {
    next(error);
  }
}

module.exports = { getCalendarEvents };
