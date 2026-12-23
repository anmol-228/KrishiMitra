import { Mic, AudioLines, Keyboard } from "lucide-react";

// Lets the user choose the primary input method. Per the project requirement,
// the app must not depend only on the browser Web Speech API: the default
// methods are the custom audio recorder and manual text, with browser speech
// offered as an optional/secondary mode. Manual text always remains available
// as a fallback in App regardless of the selected mode.
const MODES = [
  { id: "audio_upload", icon: AudioLines, labelKey: "modeAudioUpload" },
  { id: "manual", icon: Keyboard, labelKey: "modeManual" },
  { id: "browser_speech", icon: Mic, labelKey: "modeBrowserSpeech", secondary: true }
];

export default function InputModeSelector({ mode, onChange, labels = {} }) {
  return (
    <div className="rounded-lg border border-green-900/15 bg-white p-2">
      <p className="mb-2 px-1 text-xs font-semibold text-green-700">{labels.inputMethod || "Input Method"}</p>
      <div className="flex flex-wrap gap-2" role="tablist" aria-label={labels.inputMethod || "Input Method"}>
        {MODES.map(({ id, icon: Icon, labelKey, secondary }) => {
          const active = mode === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(id)}
              className={`flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-semibold transition ${
                active
                  ? "border-leaf bg-leaf text-white"
                  : "border-green-900/15 bg-white text-green-900 hover:bg-green-50"
              } ${secondary && !active ? "opacity-70" : ""}`}
            >
              <Icon className="h-4 w-4" />
              {labels[labelKey] || id}
            </button>
          );
        })}
      </div>
      {mode === "browser_speech" ? (
        <p className="mt-2 px-1 text-xs text-green-700">
          {labels.browserSpeechSecondaryNote ||
            "Browser speech recognition is optional and may vary by device and browser."}
        </p>
      ) : null}
    </div>
  );
}
