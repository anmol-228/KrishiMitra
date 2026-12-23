const fs = require("fs");
const path = require("path");

const cache = {};

function getLocale(language = "en") {
  const safeLanguage = ["en", "hi", "hinglish"].includes(language) ? language : "en";
  if (!cache[safeLanguage]) {
    const filePath = path.join(__dirname, "..", "locales", `${safeLanguage}.json`);
    cache[safeLanguage] = JSON.parse(fs.readFileSync(filePath, "utf8"));
  }
  return cache[safeLanguage];
}

module.exports = { getLocale };
