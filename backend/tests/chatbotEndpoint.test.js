const assert = require("node:assert/strict");
const test = require("node:test");

const { processChatbotMessage } = require("../controllers/chatbotController");
const { containsForbiddenWording } = require("../services/farmerAnswerSanitizer");

function callChatbot(body) {
  return new Promise((resolve, reject) => {
    const req = { body };
    let statusCode = 200;
    const res = {
      status: (code) => {
        statusCode = code;
        return res;
      },
      json: (payload) => resolve({ statusCode, payload })
    };
    processChatbotMessage(req, res, reject);
  });
}

test("English knowledge query returns an English answer", async () => {
  const { payload } = await callChatbot({ message: "How to grow tomato?", language: "en", userId: "test_chatbot_en" });
  assert.equal(payload.success, true);
  assert.equal(payload.intent, "knowledge_query");
  assert.equal(payload.actionType, "answer");
  assert.equal(payload.language, "en");
  assert.ok(payload.reply.length > 0);
});

test("Hindi knowledge query returns a Hindi answer", async () => {
  const { payload } = await callChatbot({ message: "टमाटर कैसे उगाए", language: "hi", userId: "test_chatbot_hi" });
  assert.equal(payload.intent, "knowledge_query");
  assert.equal(payload.language, "hi");
});

test("Hinglish knowledge query returns a Hinglish answer", async () => {
  const { payload } = await callChatbot({ message: "tamatar kaise ugaye", language: "hinglish", userId: "test_chatbot_hinglish" });
  assert.equal(payload.intent, "knowledge_query");
  assert.equal(payload.language, "hinglish");
});

test("activity command returns a save actionType", async () => {
  const { payload } = await callChatbot({ message: "I irrigated tomato today", language: "en", userId: "test_chatbot_save" });
  assert.equal(payload.actionType, "save");
  assert.equal(payload.saved, true);
});

test("reminder query returns a query actionType, scoped to the requesting user", async () => {
  const userId = `test_chatbot_reminder_${Date.now()}`;
  await callChatbot({ message: "Kal tamatar ko paani dena hai", language: "hinglish", userId });
  const { payload } = await callChatbot({ message: "What are my reminders?", language: "en", userId });
  assert.equal(payload.actionType, "query");
  assert.equal(payload.saved, false);
});

test("unrecognized input returns a friendly unknown fallback", async () => {
  const { payload } = await callChatbot({ message: "asdkjaslkdjalksjd", language: "en", userId: "test_chatbot_unknown" });
  assert.equal(payload.actionType, "unknown");
  assert.ok(payload.reply.length > 0);
});

test("empty message is rejected with a friendly 400, not a crash", async () => {
  const { statusCode, payload } = await callChatbot({ message: "   ", language: "en", userId: "test_chatbot_empty" });
  assert.equal(statusCode, 400);
  assert.equal(payload.success, false);
});

test("reply never contains raw JSON braces or record/database wording", async () => {
  const messages = [
    "How to grow tomato?",
    "I irrigated tomato today",
    "What are my reminders?",
    "asdkjaslkdjalksjd"
  ];
  for (const message of messages) {
    const { payload } = await callChatbot({ message, language: "en", userId: "test_chatbot_clean" });
    assert.ok(!payload.reply.includes("{") && !payload.reply.includes("}"), `reply for "${message}" looked like JSON`);
    assert.equal(containsForbiddenWording(payload.reply), false, `reply for "${message}" contained forbidden wording`);
  }
});

test("developerDetails is present but not required for rendering the reply", async () => {
  const { payload } = await callChatbot({ message: "How to grow tomato?", language: "en", userId: "test_chatbot_dev" });
  assert.equal(typeof payload.developerDetails, "object");
  assert.ok(!payload.reply.includes("intent:"));
});
