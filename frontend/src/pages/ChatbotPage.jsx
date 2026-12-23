import ChatbotWidget from "../components/chatbot/ChatbotWidget";

// Standalone /chatbot route: a lightweight alternative entry point into the
// same backend used by the main app, for a farmer who just wants to chat
// instead of using the full tabbed home screen.
export default function ChatbotPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--km-bg)] p-0 sm:p-6">
      <div className="h-screen w-full sm:h-[640px] sm:max-w-[420px]">
        <ChatbotWidget />
      </div>
    </div>
  );
}
