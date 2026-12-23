const { processVoice } = require("./voiceController");

// Chatbot messages are typed/spoken one line at a time; this is generous for
// a farm question but still caps abuse/oversized payloads before they reach
// intent/entity/knowledge processing.
const MAX_MESSAGE_LENGTH = 500;

const QUICK_REPLY_TEXT = {
  answer: {
    en: ["Ask another question", "Set reminder"],
    hi: ["एक और सवाल पूछें", "रिमाइंडर लगाएं"],
    hinglish: ["Aur sawaal poochein", "Reminder lagayein"]
  },
  save: {
    en: ["Record another", "View calendar"],
    hi: ["एक और दर्ज करें", "कैलेंडर देखें"],
    hinglish: ["Aur record karein", "Calendar dekhein"]
  },
  query: {
    en: ["Ask again", "Record work"],
    hi: ["फिर से पूछें", "काम दर्ज करें"],
    hinglish: ["Phir se poochein", "Kaam record karein"]
  },
  unknown: {
    en: ["Try: I irrigated tomato today"],
    hi: ["कोशिश करें: मैंने आज टमाटर को पानी दिया"],
    hinglish: ["Try karein: Maine aaj tamatar ko paani diya"]
  }
};

function quickRepliesFor(actionType, language) {
  const set = QUICK_REPLY_TEXT[actionType] || QUICK_REPLY_TEXT.unknown;
  return set[language] || set.en;
}

// Reuses the exact same intent/entity/knowledge pipeline as /api/voice/process
// by calling that controller in-process with a mock req/res, instead of
// duplicating any NLP/ML logic here.
function callProcessVoice(body) {
  return new Promise((resolve, reject) => {
    const req = { body };
    const res = {
      json: (payload) => resolve(payload),
      status: () => res
    };
    processVoice(req, res, reject);
  });
}

async function processChatbotMessage(req, res, next) {
  try {
    const { message = "", language = "en", userId = "" } = req.body || {};
    const text = String(message || "").trim().slice(0, MAX_MESSAGE_LENGTH);
    const trimmedUserId = String(userId || "").trim();

    if (!text) {
      res.status(400).json({ success: false, reply: "Please type or say a message.", error: "empty_message" });
      return;
    }

    const result = await callProcessVoice({ text, language, userId: trimmedUserId });
    const responseLanguage = result.responseLanguage || language;
    const actionType = result.actionType || "unknown";

    res.json({
      success: true,
      reply: result.userMessage || result.response || "",
      intent: result.intent,
      actionType,
      saved: !!result.saved,
      language: responseLanguage,
      caution: actionType === "answer" ? result.data?.caution || null : null,
      quickReplies: quickRepliesFor(actionType, responseLanguage),
      data: result.data || null,
      developerDetails: result.developerDetails || {}
    });
  } catch (error) {
    next(error);
  }
}

module.exports = { processChatbotMessage };
