import { Keyboard, Send } from "lucide-react";
import { useState } from "react";

export default function ManualInputBox({
  onSubmit,
  disabled,
  placeholder = "Type today's farm work",
  sendLabel = "Review text",
  labels = {},
  inputId = "manual-work-input",
  autoFocus = false,
  examples = []
}) {
  const [value, setValue] = useState("");

  function submit(event) {
    event.preventDefault();
    if (!value.trim()) return;
    onSubmit(value.trim());
    setValue("");
  }

  return (
    <form onSubmit={submit} className="rounded-lg border border-green-900/10 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-green-50 text-leaf">
          <Keyboard className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="font-bold text-green-950">{labels.typeManually || "Type manually"}</h2>
          <p className="text-sm leading-6 text-green-800">{labels.manualHelper || "Use this if recording is not clear."}</p>
        </div>
      </div>
      <textarea
        id={inputId}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={placeholder}
        rows={3}
        autoFocus={autoFocus}
        className="min-h-24 w-full resize-y rounded-lg border border-green-900/15 bg-white px-3 py-3 text-base leading-7 text-green-950 outline-none placeholder:text-green-900/45 focus:border-leaf focus:ring-4 focus:ring-green-100"
      />
      {examples.length ? (
        <div className="mt-2">
          <p className="text-xs font-bold uppercase tracking-wide text-green-800">{labels.typeExamplesLabel || "Examples"}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {examples.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => setValue(example)}
                className="rounded-full border border-green-900/15 bg-green-50 px-3 py-1.5 text-xs font-semibold text-green-900 hover:bg-green-100"
              >
                {example}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      <button
        type="submit"
        disabled={disabled || !value.trim()}
        className="mt-3 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[var(--km-primary)] px-4 py-3 font-bold text-white hover:bg-green-800 focus:outline-none focus:ring-4 focus:ring-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Send className="h-5 w-5" aria-hidden="true" /> {sendLabel}
      </button>
    </form>
  );
}
