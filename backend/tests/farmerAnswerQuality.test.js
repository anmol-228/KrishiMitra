const assert = require("node:assert/strict");
const test = require("node:test");

const { sanitizeFarmerText, containsForbiddenWording } = require("../services/farmerAnswerSanitizer");
const { formatNumericRanges } = require("../services/numberFormatService");
const { buildFarmerKnowledgeAnswer } = require("../services/farmerKnowledgeAnswerBuilder");

test("English sanitizer removes record/database/JSON wording", () => {
  const dirty =
    "For protecting your potato crop from diseases, follow the recommendations provided in Record 1 and other relevant records. Monitor regularly, keep detailed records of your plot condition.";
  const clean = sanitizeFarmerText(dirty, "en");
  assert.equal(containsForbiddenWording(clean), false);
  assert.doesNotMatch(clean, /\brecords?\b/i);
  assert.doesNotMatch(clean, /record number/i);
  assert.doesNotMatch(clean, /source record/i);
  assert.doesNotMatch(clean, /\bdatabase\b/i);
  assert.doesNotMatch(clean, /\bJSON\b/);
});

test("Hindi sanitizer removes रिकॉर्ड/डेटाबेस wording", () => {
  const dirty = "यह शुरुआती ज्ञान-आधार रिकॉर्ड का सारांश है। रिकॉर्ड के अनुसार यह डेटाबेस रिकॉर्ड है।";
  const clean = sanitizeFarmerText(dirty, "hi");
  assert.doesNotMatch(clean, /रिकॉर्ड/);
  assert.doesNotMatch(clean, /डेटाबेस/);
  assert.equal(containsForbiddenWording(clean), false);
});

test("Hinglish sanitizer removes record mein / source record wording", () => {
  const dirty = "Tomato ka leaf discoloration as per the records can be noted. Keep records of crop, plot, date.";
  const clean = sanitizeFarmerText(dirty, "hinglish");
  assert.doesNotMatch(clean, /\brecords? mein\b/i);
  assert.doesNotMatch(clean, /source record/i);
  assert.doesNotMatch(clean, /record number/i);
  assert.equal(containsForbiddenWording(clean), false);
});

test("numeric ranges normalize per language and dates/versions are untouched", () => {
  assert.equal(formatNumericRanges("50-60 डिग्री सेल्सियस", "hi"), "50 से 60 डिग्री सेल्सियस");
  assert.equal(formatNumericRanges("2-3 दिन", "hi"), "2 से 3 दिन");
  assert.equal(formatNumericRanges("50-60 degrees Celsius", "en"), "50 to 60 degrees Celsius");
  assert.equal(formatNumericRanges("2-3 days", "en"), "2 to 3 days");
  assert.equal(formatNumericRanges("50-60 degree Celsius", "hinglish"), "50 se 60 degree Celsius");
  assert.equal(formatNumericRanges("2-3 din", "hinglish"), "2 se 3 din");
  assert.equal(formatNumericRanges("Saved on 2026-07-01 for review", "en"), "Saved on 2026-07-01 for review");
});

test("buildFarmerKnowledgeAnswer produces direct, clean, localized advice from KB records", () => {
  const records = [
    {
      crop: "Potato",
      topic: "leaf spot risk",
      category: "Disease",
      recommendation: "Use this as a field note, not as a final diagnosis. Record crop, plot, date, and visible severity for review.",
      preventiveMeasures: "Monitor the plot regularly. Keep plot-wise records.",
      reviewed: false,
      riskLevel: "High",
      confidenceLevel: "Low"
    }
  ];

  const en = buildFarmerKnowledgeAnswer({ query: "How to protect potato crop from disease?", crop: "Potato", records, language: "en" });
  assert.equal(containsForbiddenWording(en.mainAnswer), false);
  assert.ok(en.mainAnswer.length > 20);
  assert.equal(containsForbiddenWording(en.caution), false);
  assert.ok(Array.isArray(en.sourcesUsed) && en.sourcesUsed.length === 1);

  const hi = buildFarmerKnowledgeAnswer({ query: "आलू की फसल को बीमारी से कैसे बचाएं?", crop: "Potato", records, language: "hi" });
  assert.match(hi.mainAnswer, /[ऀ-ॿ]/, "Hindi answer should contain Devanagari");
  assert.equal(containsForbiddenWording(hi.mainAnswer), false);
  assert.equal(containsForbiddenWording(hi.caution), false);

  const hinglish = buildFarmerKnowledgeAnswer({ query: "tamatar ke patte peele kyu hain", crop: "Tomato", records: [{ ...records[0], crop: "Tomato" }], language: "hinglish" });
  assert.equal(containsForbiddenWording(hinglish.mainAnswer), false);
  assert.doesNotMatch(hinglish.mainAnswer, /[ऀ-ॿ]/, "Hinglish answer should stay in Latin script");
});
