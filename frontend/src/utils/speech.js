// Keyed by the farmer's chosen speech-input mode (en/hi/hinglish), not the UI
// language. Hinglish speech is captured with the Hindi recognizer (there is
// no dedicated Hinglish engine) — the backend's languageService still replies
// in Hinglish based on the speechLanguage hint sent with the request.
export const speechRecognitionLangMap = {
  en: "en-US",
  hi: "hi-IN",
  hinglish: "hi-IN"
};

export const speechSynthesisLangMap = {
  en: "en-IN",
  hi: "hi-IN",
  hinglish: "hi-IN"
};

export function createRecognition(language, handlers) {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    throw new Error("Speech recognition is not supported in this browser.");
  }
  const recognition = new SpeechRecognition();
  recognition.lang = speechRecognitionLangMap[language] || "en-IN";
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  recognition.onresult = (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript || "";
    handlers.onResult(transcript);
  };
  recognition.onerror = (event) => handlers.onError(new Error(event.error || "Speech recognition error"));
  recognition.onend = handlers.onEnd;
  return recognition;
}

export function speak(text, language) {
  if (!("speechSynthesis" in window) || !text) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = speechSynthesisLangMap[language] || "en-IN";
  window.speechSynthesis.speak(utterance);
}
