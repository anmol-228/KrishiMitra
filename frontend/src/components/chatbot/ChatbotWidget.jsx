import { useCallback, useEffect, useRef, useState } from "react";
import ChatMessage from "./ChatMessage";
import ChatInput from "./ChatInput";
import QuickReplies from "./QuickReplies";
import chatbotLocale from "./chatbotLocale";
import { sendChatbotMessage, resolveChatbotUserId } from "../../services/chatbotApi";

const LANGUAGES = ["en", "hi", "hinglish"];
const LANGUAGE_LABELS = { en: "English", hi: "हिन्दी", hinglish: "Hinglish" };

// Suggestion chips shown before the farmer has typed anything. Each maps to
// example text the farmer can edit and send, not a literal backend command.
const STARTER_PROMPTS = {
  en: { recordWork: "I irrigated tomato today", askQuestion: "How to grow tomato?", setReminder: "Remind me to irrigate tomato tomorrow", showReminders: "What are my reminders?" },
  hi: { recordWork: "मैंने आज टमाटर को पानी दिया", askQuestion: "टमाटर कैसे उगाए?", setReminder: "कल टमाटर को पानी देने की याद दिलाएं", showReminders: "मेरे रिमाइंडर दिखाओ" },
  hinglish: { recordWork: "Maine aaj tamatar ko paani diya", askQuestion: "Tamatar kaise ugaye?", setReminder: "Kal tamatar ko paani dene ka reminder lagao", showReminders: "Mere reminders dikhao" }
};

let messageSeq = 0;
function nextId() {
  messageSeq += 1;
  return `msg_${Date.now()}_${messageSeq}`;
}

export default function ChatbotWidget({ initialLanguage = "en", userId: userIdProp, compact = false }) {
  const [language, setLanguage] = useState(LANGUAGES.includes(initialLanguage) ? initialLanguage : "en");
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef(null);
  const userId = resolveChatbotUserId(userIdProp);
  const copy = chatbotLocale[language] || chatbotLocale.en;

  // Welcome message is seeded once on mount in the starting language; switching
  // the language selector afterwards only changes future UI/response defaults,
  // it never wipes the conversation the farmer already has on screen.
  useEffect(() => {
    setMessages([{ id: nextId(), role: "bot", text: chatbotLocale[language].welcome, quickReplies: [] }]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const handleSend = useCallback(
    async (text) => {
      const userMessage = { id: nextId(), role: "user", text };
      const pendingId = nextId();
      setMessages((current) => [...current, userMessage, { id: pendingId, role: "bot", text: "", pending: true }]);
      setSending(true);
      try {
        const result = await sendChatbotMessage({ message: text, language, userId });
        setMessages((current) =>
          current.map((message) =>
            message.id === pendingId
              ? { id: pendingId, role: "bot", text: result.reply, caution: result.caution, quickReplies: result.quickReplies || [] }
              : message
          )
        );
      } catch (error) {
        setMessages((current) =>
          current.map((message) =>
            message.id === pendingId ? { id: pendingId, role: "bot", text: copy.networkError, quickReplies: [] } : message
          )
        );
      } finally {
        setSending(false);
      }
    },
    [language, userId, copy.networkError]
  );

  function handleQuickReply(label) {
    setInputValue(label);
  }

  const starters = STARTER_PROMPTS[language] || STARTER_PROMPTS.en;

  return (
    <div className={`flex h-full flex-col overflow-hidden bg-[var(--km-bg)] ${compact ? "" : "rounded-2xl border border-green-900/10 shadow-lg"}`}>
      <header className="flex items-center justify-between gap-2 bg-[var(--km-primary)] px-4 py-3 text-white">
        <h1 className="text-base font-extrabold">{copy.title}</h1>
        <div className="flex gap-1">
          {LANGUAGES.map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setLanguage(code)}
              className={`min-h-8 rounded-full px-2.5 py-1 text-xs font-bold ${
                language === code ? "bg-white text-green-800" : "bg-white/15 text-white"
              }`}
            >
              {LANGUAGE_LABELS[code]}
            </button>
          ))}
        </div>
      </header>

      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-3 py-4">
        {messages.map((message) => (
          <div key={message.id} className="space-y-2">
            <ChatMessage role={message.role} text={message.text} pending={message.pending} caution={message.caution} cautionLabel={copy.cautionLabel} />
            {!message.pending && message.role === "bot" && message.quickReplies?.length ? (
              <QuickReplies items={message.quickReplies} onSelect={handleQuickReply} disabled={sending} />
            ) : null}
          </div>
        ))}
        {messages.length <= 1 ? (
          <div className="grid grid-cols-2 gap-2 pt-2">
            <button type="button" onClick={() => setInputValue(starters.recordWork)} className="min-h-11 rounded-lg border border-green-900/10 bg-white px-2 py-2 text-xs font-bold text-green-900 shadow-sm">
              {copy.quickRecordWork}
            </button>
            <button type="button" onClick={() => setInputValue(starters.askQuestion)} className="min-h-11 rounded-lg border border-green-900/10 bg-white px-2 py-2 text-xs font-bold text-green-900 shadow-sm">
              {copy.quickAskQuestion}
            </button>
            <button type="button" onClick={() => setInputValue(starters.setReminder)} className="min-h-11 rounded-lg border border-green-900/10 bg-white px-2 py-2 text-xs font-bold text-green-900 shadow-sm">
              {copy.quickSetReminder}
            </button>
            <button type="button" onClick={() => setInputValue(starters.showReminders)} className="min-h-11 rounded-lg border border-green-900/10 bg-white px-2 py-2 text-xs font-bold text-green-900 shadow-sm">
              {copy.quickShowReminders}
            </button>
          </div>
        ) : null}
      </div>

      <ChatInput language={language} value={inputValue} onChange={setInputValue} onSend={handleSend} disabled={sending} copy={copy} />
    </div>
  );
}
