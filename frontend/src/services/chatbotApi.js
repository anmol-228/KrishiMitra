import { getGuestUserId } from "./api";

const RAW_API_BASE = import.meta.env.VITE_API_BASE_URL || "";
const API_BASE = RAW_API_BASE.replace(/\/api\/?$/, "");

export function resolveChatbotUserId(overrideUserId) {
  const trimmed = String(overrideUserId || "").trim();
  return trimmed || getGuestUserId();
}

export async function sendChatbotMessage({ message, language = "en", userId }) {
  const response = await fetch(`${API_BASE}/api/chatbot/message`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message,
      language,
      userId: resolveChatbotUserId(userId),
      context: { mode: "chatbot" }
    })
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.reply || payload.error || "Chatbot request failed");
  }
  return payload;
}
