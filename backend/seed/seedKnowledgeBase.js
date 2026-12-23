require("dotenv").config();

const mongoose = require("mongoose");
const connectDB = require("../config/db");
const KnowledgeBase = require("../models/KnowledgeBase");
const knowledgeBaseData = require("./knowledgeBaseData");

async function seed() {
  await connectDB();
  if (mongoose.connection.readyState !== 1) {
    throw new Error("MongoDB is not connected. Start MongoDB before running the seed command.");
  }
  await KnowledgeBase.deleteMany({});
  await KnowledgeBase.insertMany(knowledgeBaseData);
  console.log(`Seeded ${knowledgeBaseData.length} knowledge records.`);
  await mongoose.disconnect();
}

seed().catch((error) => {
  console.error(error.message);
  console.error("");
  console.error("Local MongoDB setup help:");
  console.error("1. brew tap mongodb/brew");
  console.error("2. brew trust mongodb/brew");
  console.error("3. brew install mongodb-community");
  console.error("4. brew services start mongodb-community");
  console.error("5. lsof -iTCP:27017 -sTCP:LISTEN -n -P");
  console.error("6. npm run seed");
  console.error("");
  console.error("If Homebrew says a MongoDB formula is untrusted, run step 2 before installing.");
  process.exit(1);
});
