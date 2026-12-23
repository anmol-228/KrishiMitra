# Architecture

![Command pipeline](assets/Architecture.svg)

## One entry point

Every command, from the web app or the chatbot, goes through `processVoice` in `backend/controllers/voiceController.js`. `POST /api/voice/process` calls it directly; `POST /api/chatbot/message` calls the same function in-process.

```mermaid
flowchart TD
    A[Typed text or speech transcript] --> B[Language detection and normalization]
    B --> C[TF-IDF + Logistic Regression<br/>keyword fallback below 0.35]
    C --> D[Rule-based entity extraction]
    D --> E{Priority router}
    E -->|record or reminder| F[Farm-record services]
    E -->|question about my records| F
    E -->|crop question| G[MiniLM retrieval + rerank<br/>word overlap if unavailable]
    E -->|out of scope or unclear| H[Not understood]
    F --> S[(MongoDB or in-memory store)]
    G --> I[Curated template by topic and crop]
    I -.optional, off by default.-> J[Qwen2.5 rewrite via Ollama]
    F --> K[Localized reply]
    I --> K
    J -.-> K
    H --> K
```

## Router priority

The router (`backend/services/intentFallbackService.js`) applies these in order; the first match wins:

1. Market price, loan and similar finance words: refused.
2. Greetings with no farm content: not a farm task.
3. Questions about your own past work ("when did I..."): history.
4. A crop plus a question word: knowledge.
5. Sowing or transplanting: crop cycle.
6. Classifier result with confidence of at least 0.5.
7. Inference from the extracted entities.
8. Keyword classifier result.
9. Unknown.

## What gets written

| Intent | Effect |
|---|---|
| `activity_log` | one activity record per crop |
| `crop_cycle_log` | creates or updates the active cycle for user, crop and field |
| `crop_health_log` | saves a health observation |
| `reminder_create` | pending reminder (date from the text, otherwise tomorrow) |
| history, reminder, crop-cycle and knowledge queries | read only |

Every request also stores a voice log and a prediction log. A history question never falls through to the knowledge base: with no records, the reply says nothing has been logged.

## User scoping

Each record carries a `userId`. The browser creates a random guest id and stores it locally. A read that passes a `userId` is scoped to it; the REST list routes called without one return every user's records. The server also reduces client-supplied ids and list filters to plain values so that MongoDB operators in them are dropped (tested with stubbed models, not a live MongoDB). **This is data separation, not security:** the id is whatever the client sends, and there is no authentication.

## Knowledge branch

`ragKnowledgeService.js` first tries semantic search: MiniLM embeds the query, compares it with 900 precomputed 384-dimensional vectors and adds hand-written rerank bonuses. A best score below 0.45 keeps no records, although if a crop was recognised the template answer is still given. Lexical overlap is used only when MiniLM is unavailable.

The answer is then built from a curated multilingual template selected by topic patterns and the crop (`basicAgricultureFallbackService.js`). Retrieved records provide `sourcesUsed`, the caution text and confidence, not the answer wording. If the optional Qwen2.5 rewrite is enabled, its output is checked (length, unsupported chemical or dosage terms, language quality) and discarded on failure.

The name "rag" in the file is historical: in the default configuration this is **template answering with retrieval for provenance**, not retrieval-augmented generation.

## Speech

By default the browser's `SpeechRecognition` produces text (`en-US`, or `hi-IN` for Hindi and Hinglish). The microphone only fills the input box; the user sends it. Optionally the backend accepts recorded audio, converts it with FFmpeg and transcribes it with Vosk.

## HTTP surface

`/api/health`, `/api/voice`, `/api/chatbot`, `/api/activities`, `/api/crop-cycles`, `/api/reminders`, `/api/calendar`, `/api/knowledge`, `/api/feedback`, `/api/system`, and `/api/farms` and `/api/plots` (these two need MongoDB).

If `CORS_ORIGIN` is unset the API accepts any origin, so that the chatbot can be embedded. Set it before exposing the API anywhere.

See also [EMBEDDABLE_CHATBOT.md](setup/EMBEDDABLE_CHATBOT.md).
