const assert = require("node:assert/strict");
const test = require("node:test");

const { detectInputLanguage, resolveResponseLanguage } = require("../services/languageService");

test("detectInputLanguage: 'What are my reminders?' -> en", () => {
  assert.equal(detectInputLanguage("What are my reminders?"), "en");
});

test("detectInputLanguage: 'How to fix waterlogging in mango?' -> en", () => {
  assert.equal(detectInputLanguage("How to fix waterlogging in mango?"), "en");
});

test("detectInputLanguage: 'मेरे रिमाइंडर दिखाओ' -> hi", () => {
  assert.equal(detectInputLanguage("मेरे रिमाइंडर दिखाओ"), "hi");
});

test("detectInputLanguage: 'आम में जलभराव कैसे ठीक करें?' -> hi", () => {
  assert.equal(detectInputLanguage("आम में जलभराव कैसे ठीक करें?"), "hi");
});

test("detectInputLanguage: 'tamatar ke patte peele kyu hain' -> hinglish", () => {
  assert.equal(detectInputLanguage("tamatar ke patte peele kyu hain"), "hinglish");
});

test("detectInputLanguage: 'Kal tamatar ko paani dena hai' -> hinglish", () => {
  assert.equal(detectInputLanguage("Kal tamatar ko paani dena hai"), "hinglish");
});

test("detectInputLanguage: 'I irrigated tomato today' -> en (not misfired as hinglish)", () => {
  assert.equal(detectInputLanguage("I irrigated tomato today"), "en");
});

test("resolveResponseLanguage: plain text is always detection-driven, uiLanguage does not override", () => {
  assert.equal(
    resolveResponseLanguage({ text: "What are my reminders?", requestedLanguage: "hi", speechLanguage: "" }),
    "en"
  );
  assert.equal(
    resolveResponseLanguage({ text: "मेरे रिमाइंडर दिखाओ", requestedLanguage: "en", speechLanguage: "" }),
    "hi"
  );
});

test("resolveResponseLanguage: Hinglish speech mode stays hinglish even though Vosk's Hindi model returns Devanagari text", () => {
  assert.equal(
    resolveResponseLanguage({ text: "मेरे टमाटर के पत्ते पीले क्यों हैं", requestedLanguage: "hinglish", speechLanguage: "hinglish" }),
    "hinglish"
  );
});

test("resolveResponseLanguage: English speech mode with an English transcript stays English", () => {
  assert.equal(
    resolveResponseLanguage({ text: "What are my reminders?", requestedLanguage: "en", speechLanguage: "en" }),
    "en"
  );
});
