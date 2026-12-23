require("dotenv").config({ path: require("path").join(__dirname, ".env") });

const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const connectDB = require("./config/db");

const voiceRoutes = require("./routes/voiceRoutes");
const farmRoutes = require("./routes/farmRoutes");
const plotRoutes = require("./routes/plotRoutes");
const cropCycleRoutes = require("./routes/cropCycleRoutes");
const activityRoutes = require("./routes/activityRoutes");
const knowledgeRoutes = require("./routes/knowledgeRoutes");
const reminderRoutes = require("./routes/reminderRoutes");
const feedbackRoutes = require("./routes/feedbackRoutes");
const calendarRoutes = require("./routes/calendarRoutes");
const systemRoutes = require("./routes/systemRoutes");
const chatbotRoutes = require("./routes/chatbotRoutes");

const app = express();
const PORT = process.env.PORT || 5000;
// There is no authentication, so listen on this machine only unless HOST says otherwise.
const HOST = process.env.HOST || "127.0.0.1";

// Open by default (needed for the embeddable chatbot to be dropped into any
// host site/iframe origin). Set CORS_ORIGIN or CORS_ALLOWED_ORIGINS to a
// comma-separated list to restrict it once deployment origins are known.
const allowedOrigins = (process.env.CORS_ORIGIN || process.env.CORS_ALLOWED_ORIGINS || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
app.use(cors(allowedOrigins.length ? { origin: allowedOrigins } : undefined));
app.use(express.json({ limit: "1mb" }));

connectDB();

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    project: "KrishiMitra AI",
    database: mongoose.connection.readyState === 1 ? "connected" : "not_connected",
    timestamp: new Date().toISOString()
  });
});

app.use("/api/voice", voiceRoutes);
app.use("/api/farms", farmRoutes);
app.use("/api/plots", plotRoutes);
app.use("/api/crop-cycles", cropCycleRoutes);
app.use("/api/activities", activityRoutes);
app.use("/api/knowledge", knowledgeRoutes);
app.use("/api/reminders", reminderRoutes);
app.use("/api/feedback", feedbackRoutes);
app.use("/api/calendar", calendarRoutes);
app.use("/api/system", systemRoutes);
app.use("/api/chatbot", chatbotRoutes);

app.use((req, res) => {
  res.status(404).json({ error: "Route not found" });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || "Server error" });
});

app.listen(PORT, HOST, () => {
  console.log(`KrishiMitra AI backend running on port ${PORT}`);
});
