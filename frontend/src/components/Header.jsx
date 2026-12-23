import { Leaf, UserRound } from "lucide-react";
import LanguageSelector from "./LanguageSelector";

export default function Header({ language, onLanguageChange, labels = {}, onOpenProfile }) {
  return (
    <header className="sticky top-0 z-10 border-b border-green-900/10 bg-[var(--km-primary)] text-white shadow-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 md:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-white/12 ring-1 ring-white/20">
            <Leaf className="h-6 w-6" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1 className="text-[1.35rem] font-bold leading-tight tracking-normal sm:text-2xl">KrishiMitra</h1>
            <p className="max-w-[11rem] text-xs font-medium leading-4 text-green-50 sm:max-w-none sm:text-sm">
              {labels.headerSubtitle || "Speak and save farm work"}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <LanguageSelector value={language} onChange={onLanguageChange} labels={labels} />
          {onOpenProfile ? (
            <button
              type="button"
              onClick={onOpenProfile}
              aria-label={labels.profileScreenTitle || "Profile"}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-white/12 ring-1 ring-white/20 hover:bg-white/20"
            >
              <UserRound className="h-5 w-5" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
