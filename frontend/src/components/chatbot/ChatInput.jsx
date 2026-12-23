import { useState } from "react";
import { Mic, Send, Loader2 } from "lucide-react";
import { createRecognition } from "../../utils/speech";

// Controlled by the parent (value/onChange) so quick replies can prefill the
// box. Mic fills the input on a speech result; the farmer still taps Send.
// Filling and auto-sending risks sending a misheard command straight into a save.
export default function ChatInput({ language, value, onChange, onSend, disabled, copy }) {
  const [listening, setListening] = useState(false);
  const [micError, setMicError] = useState("");

  function submit() {
    const text = value.trim();
    if (!text || disabled) return;
    onSend(text);
    onChange("");
  }

  function handleKeyDown(event) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  }

  function startListening() {
    setMicError("");
    try {
      const recognition = createRecognition(language, {
        onResult: (text) => {
          onChange(value ? `${value} ${text}` : text);
        },
        onError: () => {
          setMicError(copy.micError);
          setListening(false);
        },
        onEnd: () => setListening(false)
      });
      setListening(true);
      recognition.start();
    } catch (error) {
      setMicError(copy.micUnsupported);
      setListening(false);
    }
  }

  return (
    <div className="border-t border-green-900/10 bg-white px-3 py-3">
      {micError ? <p className="mb-2 text-xs font-semibold text-red-700">{micError}</p> : null}
      <div className="flex items-end gap-2">
        <button
          type="button"
          onClick={startListening}
          disabled={disabled || listening}
          aria-label={copy.micLabel}
          title={copy.micLabel}
          className={`grid h-12 w-12 shrink-0 place-items-center rounded-full text-white shadow-sm disabled:opacity-60 ${
            listening ? "animate-pulse bg-red-700" : "bg-[var(--km-primary)]"
          }`}
        >
          {listening ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Mic className="h-5 w-5" aria-hidden="true" />}
        </button>
        <textarea
          rows={1}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          placeholder={listening ? copy.listening : copy.inputPlaceholder}
          className="min-h-12 flex-1 resize-none rounded-2xl border border-green-900/15 bg-[#fbf7ee] px-4 py-3 text-sm font-medium text-green-950 focus:outline-none focus:ring-2 focus:ring-green-600"
        />
        <button
          type="button"
          onClick={submit}
          disabled={disabled || !value.trim()}
          aria-label={copy.send}
          title={copy.send}
          className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[var(--km-primary)] text-white shadow-sm disabled:opacity-60"
        >
          <Send className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
