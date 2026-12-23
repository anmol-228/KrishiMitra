import { Globe2 } from "lucide-react";

export default function LanguageSelector({ value, onChange, labels = {} }) {
  return (
    <label className="flex min-h-11 shrink-0 items-center gap-2 rounded-lg border border-white/25 bg-white/12 px-3 text-sm font-bold text-white">
      <Globe2 className="h-4 w-4" aria-hidden="true" />
      <span className="sr-only">{labels.language || "Language"}</span>
      <select
        className="min-h-10 bg-transparent text-white outline-none focus-visible:ring-4 focus-visible:ring-white/25"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={labels.language || "Language"}
      >
        <option className="text-green-950" value="en">{labels.languageEnglish || "English"}</option>
        <option className="text-green-950" value="hi">{labels.languageHindi || "हिंदी"}</option>
        <option className="text-green-950" value="hinglish">{labels.languageHinglish || "Hinglish"}</option>
      </select>
    </label>
  );
}
