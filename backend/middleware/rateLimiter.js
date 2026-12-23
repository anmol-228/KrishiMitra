// Minimal in-memory fixed-window limiter (no extra dependency, single-process
// deployment). Good enough to blunt accidental hammering of the public
// chatbot endpoint; not a substitute for an edge/CDN rate limiter in
// production multi-instance deployments.
const WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 30;
const hits = new Map();

function chatbotRateLimiter(req, res, next) {
  const key = req.ip || req.headers["x-forwarded-for"] || "unknown";
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || now - entry.start > WINDOW_MS) {
    hits.set(key, { start: now, count: 1 });
    next();
    return;
  }
  entry.count += 1;
  if (entry.count > MAX_REQUESTS_PER_WINDOW) {
    res.status(429).json({ success: false, error: "Too many requests. Please slow down and try again." });
    return;
  }
  next();
}

module.exports = { chatbotRateLimiter };
