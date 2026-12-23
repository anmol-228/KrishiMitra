# KrishiMitra Embeddable Chatbot

A lightweight chat interface that reuses the same backend NLP/ML pipeline as
the main KrishiMitra app (intent classification, entity extraction, MiniLM
semantic retrieval, optional Ollama rewrite, farmer-answer sanitizer,
language detection, and the reminder/activity/crop-cycle services). It does
not duplicate any of that logic — the chatbot endpoint calls straight into
`processVoice` (the same handler `/api/voice/process` uses).

## What it does

- Lets a farmer ask crop questions, record farm work, set reminders, and
  query reminders/history through a chat UI instead of the full app.
- Supports English, Hindi, and Hinglish, both typed and via browser speech.
- Scopes farm records by `userId`/guest ID (separation only, not authentication).
- Never shows raw JSON, confidence scores, or "record/database" wording in a
  reply — a farmer-facing sentence only. Full internals are still returned in
  a `developerDetails` field for anyone building their own UI on the API.
- Shows a short safety-caution note under agricultural advice (the same
  expert-review caution the main app shows).

## Integration options

### 1. Standalone page

Visit `/chatbot` directly. Full-height chat window centered on the page,
360–420px wide on larger screens, full-bleed on mobile.

### 2. Iframe embed — `/embed/chatbot`

No app header, no bottom navigation — just the chat widget filling whatever
box you give it.

```html
<iframe
  src="http://localhost:5173/embed/chatbot?language=en"
  width="380"
  height="600"
  style="border:0;border-radius:12px;"
></iframe>
```

Query params:

| Param      | Values                | Default | Notes                                                        |
|------------|-----------------------|---------|----------------------------------------------------------------|
| `language` | `en`, `hi`, `hinglish`| `en`    | Starting UI/speech language. The backend still detects the actual language of each message and replies in kind. |
| `userId`   | any string             | none    | If omitted, a `guest-<uuid>` ID is generated and stored in the browser's `localStorage` (see below). |
| `theme`    | `light`, `dark`        | `light` | Reserved for a future dark theme; currently only toggles a `dark` class hook. |

Example:

```
/embed/chatbot?userId=guest-123&language=hi
```

### 3. Script widget — not yet implemented

A `<script src="/krishimitra-widget.js" data-api-url="..." data-language="en">`
drop-in tag (a small script that injects a floating button + iframe) is the
natural next step but has not been built. The `/embed/chatbot` route
above already gives any host page everything the script widget would need
via a plain `<iframe>`; the script would just automate creating that iframe
and a toggle button. Suggested follow-up implementation: a small vanilla-JS
file in `frontend/public/krishimitra-widget.js` that reads its own `<script>`
tag's `data-*` attributes, injects a floating launcher button, and lazily
creates the iframe above on click.

## Backend endpoint

```
POST /api/chatbot/message
```

Request:

```json
{
  "message": "How to fix yellow leaves in tomato?",
  "language": "en",
  "userId": "guest-123"
}
```

Response:

```json
{
  "success": true,
  "reply": "Direct farmer-facing answer",
  "intent": "knowledge_query",
  "actionType": "answer",
  "saved": false,
  "language": "en",
  "caution": "This is general guidance and has not been checked by an expert yet...",
  "quickReplies": ["Ask another question", "Set reminder"],
  "data": { "...": "structured knowledge-answer payload, or the saved/queried record(s)" },
  "developerDetails": { "intent": "...", "confidence": 0.55, "entities": {}, "...": "..." }
}
```

`actionType` is one of `answer` (knowledge question), `save` (activity/crop
cycle/health/reminder recorded), `query` (reminder/history/crop-cycle list),
or `unknown` (not understood as a farm task).

Internally this calls `backend/controllers/voiceController.js#processVoice`
in-process — the exact same intent resolution, entity extraction, knowledge
retrieval, and language handling as `/api/voice/process`. No NLP/ML logic is
duplicated in `chatbotController.js` or anywhere in the frontend.

Safety defaults on this endpoint (`backend/controllers/chatbotController.js`,
`backend/middleware/rateLimiter.js`):

- Message is trimmed and capped at 500 characters before processing.
- Empty message returns a `400` with a friendly reply, not a crash.
- A simple in-memory rate limiter caps each client to 30 requests/minute.
- `CORS_ALLOWED_ORIGINS` (comma-separated) restricts allowed origins; empty
  (default) allows all origins, since the widget is meant to be embedded on
  any host site.
- The handler is written not to put secrets, file paths or stack traces in replies.

## Frontend pieces

```
frontend/src/services/chatbotApi.js           - fetch wrapper for /api/chatbot/message
frontend/src/components/chatbot/ChatbotWidget.jsx  - the chat UI (shared by both routes)
frontend/src/components/chatbot/ChatMessage.jsx
frontend/src/components/chatbot/ChatInput.jsx  - text box + mic (browser speech) + send
frontend/src/components/chatbot/QuickReplies.jsx
frontend/src/components/chatbot/chatbotLocale.js  - EN/HI/Hinglish chatbot copy
frontend/src/pages/ChatbotPage.jsx             - /chatbot
frontend/src/pages/EmbedChatbotPage.jsx        - /embed/chatbot
```

The project has no router dependency, so `frontend/src/main.jsx` picks the
page to mount with a plain `window.location.pathname` check. The main app
(`/`) is untouched.

## Language and speech behavior

- The language selector (English / हिन्दी / Hinglish) sets the UI copy, the
  browser speech-recognition language, and the language sent as a hint on
  each request — but the **backend always detects the actual input
  language from the message text** and replies in that language, matching
  the main app's behavior (`backend/services/languageService.js`). A Hindi
  question gets a Hindi reply even if the selector is still on English.
- Browser speech mapping (`frontend/src/utils/speech.js`, reused as-is):
  `en` → `en-US`, `hi` → `hi-IN`, `hinglish` → `hi-IN` (there is no dedicated
  Hinglish speech engine; Hinglish is transcribed with the Hindi recognizer
  and the backend still replies in Hinglish based on the language hint).
- The mic **fills the input box only** — it does not auto-send. The farmer
  reviews the transcribed text and taps Send, so a misheard phrase never
  silently saves or triggers an action.

## Guest/user isolation

- `resolveChatbotUserId()` (`frontend/src/services/chatbotApi.js`) uses the
  `userId` passed to the widget (e.g. from the embed's `?userId=` query
  param); otherwise it falls back to the same guest ID the main app uses
  (`getGuestUserId()` in `frontend/src/services/api.js`), which is generated
  once and persisted in the browser's `localStorage`.
- Every reminder/activity/history/crop-cycle read and write is scoped to
  that `userId` server-side (same services the main app uses). This is not a
  security boundary: anyone who knows or guesses an id can use it.

## Limitations

1. No real authentication — a host site that needs authenticated users must
   pass its own `userId` into the iframe/widget; KrishiMitra only isolates by
   whatever ID it's given.
2. Guest user isolation only; there is no login/account system.
3. Crop answers come from curated templates (optionally rewritten by a local
   LLM) and are **not** expert-reviewed. Answers carry a caution note.
4. Browser speech recognition support depends on the visiting browser (best
   on Chrome-based browsers; not available in every browser).
5. The script-tag widget (`krishimitra-widget.js`) is not built yet — use the
   `/embed/chatbot` iframe directly for now.

## Local/free stack

No paid APIs anywhere in this feature. Same free/local stack as the main
app: MiniLM semantic retrieval, optional Ollama rewriting,
browser Web Speech API for voice input, MongoDB (or the in-memory fallback
store) for persistence.
