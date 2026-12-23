const mongoose = require("mongoose");

mongoose.set("strictQuery", true);
mongoose.set("bufferCommands", false);

async function connectDB() {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!uri) {
    console.warn("MONGODB_URI/MONGO_URI is not set. Persistent storage is disabled.");
    return;
  }
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 3000 });
    console.log("MongoDB connected");
  } catch (error) {
    console.warn("MongoDB connection failed. Voice demo will use in-memory fallback.");
    console.warn(error.message);
  }
}

module.exports = connectDB;
