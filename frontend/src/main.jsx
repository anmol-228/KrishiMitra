import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import ChatbotPage from "./pages/ChatbotPage.jsx";
import EmbedChatbotPage from "./pages/EmbedChatbotPage.jsx";
import "./index.css";

// No router dependency in this project — a plain path check is enough for
// the three entry points (main app, standalone chatbot, embeddable chatbot).
function resolvePage() {
  const path = window.location.pathname;
  if (path.startsWith("/embed/chatbot")) return EmbedChatbotPage;
  if (path.startsWith("/chatbot")) return ChatbotPage;
  return App;
}

const Page = resolvePage();

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <Page />
  </React.StrictMode>
);
