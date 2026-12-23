const { response } = require("./responseService");

// Separates four language concepts that were previously collapsed into one
// request-level `language` field:
//   uiLanguage              - frontend labels/buttons only (frontend-owned)
//   speechRecognitionLanguage - which STT engine/model transcribed the audio
//   detectedInputLanguage   - detected from the final transcript/typed text
//   responseLanguage        - language of the backend's user-facing answer
//                             (defaults to detectedInputLanguage)

const DEVANAGARI_RE = /[ऀ-ॿ]/;

// Latin-script words that only appear in Hindi/Hinglish farm speech (crop and
// activity aliases already known to entityExtractionService, plus common
// grammar/question markers). Matched on whole words so English sentences that
// happen to share a substring are not misclassified.
const HINGLISH_WORDS = [
  "tamatar", "tamatr", "dhaan", "dhan", "chawal", "gehun", "gehu", "aloo", "aalu", "aaloo",
  "makka", "makki", "kapas", "ganna", "pyaz", "pyaaz", "mirch", "sarson", "mungfali",
  "baingan", "kela", "aam", "chana", "matar", "bhindi",
  "paani", "pani", "sinchai", "sichai", "seench", "khaad", "dawai", "chidkaav", "chhidkav",
  "katai", "boya", "lagaya", "lagayi", "ugaya", "ugae", "ugaye", "ugai", "ugana", "ropai",
  "kaise", "kaisi", "kyu", "kyun", "kyon", "kya", "kab", "kal", "aaj", "parso", "parsoon",
  "bata", "batao", "bataye", "dikhao", "dikhaao", "chahiye", "karna", "karo", "kro",
  "dena", "deni", "lena", "hoga", "hogi", "raha", "rahi", "rahe", "mein", "ka", "ki", "ke", "ko",
  "hai", "hain", "kheti", "khet", "fasal", "ugana"
];

const HINGLISH_RE = new RegExp(`\\b(${HINGLISH_WORDS.join("|")})\\b`, "i");

function detectInputLanguage(text) {
  const value = String(text || "").trim();
  if (!value) return "en";
  if (DEVANAGARI_RE.test(value)) return "hi";
  if (HINGLISH_RE.test(value)) return "hinglish";
  return "en";
}

// speechLanguage: the voice-input mode the farmer explicitly picked before
// speaking (en/hi/hinglish), distinct from the technical recognition.lang or
// Vosk model path used to capture it. Vosk has no dedicated Hinglish model, so
// "hinglish" speech is transcribed with the Hindi model into Devanagari text —
// without this override that would incorrectly detect as "hi".
function resolveResponseLanguage({ text = "", requestedLanguage = "", speechLanguage = "" } = {}) {
  if (speechLanguage === "hinglish") return "hinglish";
  const detected = detectInputLanguage(text);
  // An explicit override is only trusted when there is no text to detect from
  // (e.g. an empty-audio setup message) — a real transcript/typed command is
  // always the source of truth for response language.
  if (!text || !String(text).trim()) {
    if (["en", "hi", "hinglish"].includes(requestedLanguage)) return requestedLanguage;
    if (["en", "hi", "hinglish"].includes(speechLanguage)) return speechLanguage;
  }
  return detected;
}

function localizeMessage(key, language, params = {}) {
  return response(language, key, params);
}

// Shared expert-review caution wording so every answer source (KB-only,
// Ollama-grounded, Ollama-general-fallback, basic deterministic fallback)
// speaks the same responseLanguage instead of a hardcoded English string.
const CAUTION_MESSAGES = {
  expertReview: {
    en: "This is general guidance and has not been checked by an expert yet. Please confirm with a qualified agriculture expert before using it in the field.",
    hi: "यह सामान्य जानकारी है और अभी तक किसी विशेषज्ञ द्वारा जाँची नहीं गई है। खेत में उपयोग से पहले किसी योग्य कृषि विशेषज्ञ से पुष्टि करें।",
    hinglish: "Yeh general guidance hai aur abhi tak kisi expert ne check nahi ki hai. Field mein use karne se pehle kisi qualified agriculture expert se confirm karein."
  },
  noSource: {
    en: "No clear local guidance was found for this question. Please consult a local agriculture expert.",
    hi: "इस सवाल के लिए स्पष्ट स्थानीय जानकारी नहीं मिली। कृपया स्थानीय कृषि विशेषज्ञ से सलाह लें।",
    hinglish: "Is sawal ke liye clear local guidance nahi mili. Kripya local agriculture expert se salah lein."
  },
  aiGrounded: {
    en: "This is AI-assisted general guidance, not expert-reviewed advice. Please verify locally.",
    hi: "यह AI-सहायता प्राप्त सामान्य जानकारी है, विशेषज्ञ-समीक्षित सलाह नहीं। कृपया स्थानीय रूप से पुष्टि करें।",
    hinglish: "Yeh AI-assisted general guidance hai, expert-reviewed advice nahi. Kripya local level par verify karein."
  },
  aiGeneral: {
    en: "This is AI-generated general information, not expert-reviewed agricultural advice. Please verify locally.",
    hi: "यह AI-जनित सामान्य जानकारी है, विशेषज्ञ-समीक्षित कृषि सलाह नहीं। कृपया स्थानीय रूप से पुष्टि करें।",
    hinglish: "Yeh AI-generated general jankari hai, expert-reviewed agriculture advice nahi. Kripya local level par verify karein."
  },
  general: {
    en: "Please confirm this advice with a local agriculture expert before acting.",
    hi: "कृपया इस सलाह पर काम करने से पहले स्थानीय कृषि विशेषज्ञ से पुष्टि करें।",
    hinglish: "Is advice ko follow karne se pehle local agriculture expert se confirm karein."
  }
};

function localizedCaution(kind, language) {
  const entry = CAUTION_MESSAGES[kind] || CAUTION_MESSAGES.general;
  return entry[language] || entry.en;
}

module.exports = {
  detectInputLanguage,
  resolveResponseLanguage,
  localizeMessage,
  CAUTION_MESSAGES,
  localizedCaution,
  DEVANAGARI_RE,
  HINGLISH_RE
};
