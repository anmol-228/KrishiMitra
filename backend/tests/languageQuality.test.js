const assert = require("node:assert/strict");
const test = require("node:test");

const { checkAnswerQuality } = require("../services/languageQualityService");

test("English answer with Devanagari fails the quality bar", () => {
  const result = checkAnswerQuality("रिकॉर्ड के अनुसार, do this.", "en");
  assert.equal(result.ok, false);
  assert.ok(result.issues.includes("devanagari_in_english"));
});

test("Hindi answer with no Devanagari fails the quality bar", () => {
  const result = checkAnswerQuality("Follow measures mentioned in the records.", "hi");
  assert.equal(result.ok, false);
  assert.ok(result.issues.includes("no_devanagari_in_hindi"));
});

test("Hinglish answer with heavy Devanagari fails the quality bar", () => {
  const result = checkAnswerQuality("यह जवाब पूरी तरह हिंदी में है और हिंग्लिश मोड के लिए गलत है।", "hinglish");
  assert.equal(result.ok, false);
  assert.ok(result.issues.includes("devanagari_in_hinglish"));
});

test("unformatted numeric ranges (hyphen) fail the quality bar", () => {
  const result = checkAnswerQuality("Keep the field at 50-60 degrees for best results.", "en");
  assert.equal(result.ok, false);
  assert.ok(result.issues.includes("unformatted_numeric_range"));
});

test("forbidden internal wording fails the quality bar", () => {
  const result = checkAnswerQuality("Follow the recommendations provided in Record 1 and other relevant records.", "en");
  assert.equal(result.ok, false);
  assert.ok(result.issues.includes("forbidden_wording"));
});

test("a repeated sentence (garbled model output) fails as incoherent", () => {
  const sentence = "तत्काल विभाग से मैलोंग और जीवधारण की अपडेटेड इक्सट्रेशन देखभाल का पहलू लें।";
  const result = checkAnswerQuality(`${sentence} ${sentence}`, "hi");
  assert.equal(result.ok, false);
  assert.ok(result.issues.includes("incoherent"));
});

test("clean, direct, correctly-localized answers pass in each language", () => {
  const en = checkAnswerQuality(
    "To protect your potato crop, keep the field clean, avoid waterlogging, and check leaves regularly. If symptoms spread, contact a local expert.",
    "en"
  );
  assert.equal(en.ok, true, JSON.stringify(en.issues));

  const hi = checkAnswerQuality(
    "आलू की फसल बचाने के लिए खेत साफ रखें, पानी जमा न होने दें और पत्तों की नियमित जांच करें। समस्या बढ़ने पर स्थानीय विशेषज्ञ से सलाह लें।",
    "hi"
  );
  assert.equal(hi.ok, true, JSON.stringify(hi.issues));

  const hinglish = checkAnswerQuality(
    "Fasal bachane ke liye khet saaf rakhein, paani jama na hone dein, aur patton ko regularly check karein. Problem badhne par local expert se salah lein.",
    "hinglish"
  );
  assert.equal(hinglish.ok, true, JSON.stringify(hinglish.issues));
});
