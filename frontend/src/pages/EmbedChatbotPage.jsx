import ChatbotWidget from "../components/chatbot/ChatbotWidget";

function getQueryParams() {
  if (typeof window === "undefined") return {};
  return Object.fromEntries(new URLSearchParams(window.location.search).entries());
}

// /embed/chatbot: no app header/bottom nav, fills whatever box the host page
// (typically an <iframe>) gives it. Accepts userId/language/theme query params
// so a host site can wire it up without any auth of its own.
export default function EmbedChatbotPage() {
  const params = getQueryParams();
  const language = ["en", "hi", "hinglish"].includes(params.language) ? params.language : "en";
  const theme = params.theme === "dark" ? "dark" : "light";

  return (
    <div className={`h-screen w-screen overflow-hidden ${theme === "dark" ? "dark" : ""}`} style={{ background: "transparent" }}>
      <ChatbotWidget initialLanguage={language} userId={params.userId} compact />
    </div>
  );
}
