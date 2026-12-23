import { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpen, CalendarDays, ChevronDown, Code2, Eye, Home, Keyboard, Loader2, Mic, RotateCcw, Sprout } from "lucide-react";
import Header from "./components/Header";
import ActiveCropCard from "./components/ActiveCropCard";
import AudioRecorderInput from "./components/AudioRecorderInput";
import ManualInputBox from "./components/ManualInputBox";
import TranscriptCard from "./components/TranscriptCard";
import VoiceResponseCard from "./components/VoiceResponseCard";
import KnowledgeSourceCard from "./components/KnowledgeSourceCard";
import FeedbackButtons from "./components/FeedbackButtons";
import ActivityTimeline from "./components/ActivityTimeline";
import CalendarView from "./components/CalendarView";
import enLocale from "./locales/en";
import hiLocale from "./locales/hi";
import hinglishLocale from "./locales/hinglish";
import {
  processVoiceCommand,
  sendFeedback,
  getRecentActivities,
  getActiveCropCycles,
  getHealth,
  resetUserData,
  getGuestUserId,
  SERVER_STT_ENABLED
} from "./services/api";
import { createRecognition, speak } from "./utils/speech";

const localeMap = { en: enLocale, hi: hiLocale, hinglish: hinglishLocale };
const DEV_MODE_KEY = "krishimitra_dev_mode";
const LANGUAGE_KEY = "krishimitra_ui_language";

// Backend actionType -> result-card visual variant. A query/answer must never
// look like a "Saved" success card, and only a real save shows one.
const VARIANT_BY_ACTION_TYPE = { save: "save", query: "query", answer: "answer", unknown: "unknown" };
const TITLE_KEY_BY_ACTION_TYPE = {
  save: "savedResultTitle",
  query: "queryResultTitle",
  answer: "answerResultTitle",
  unknown: "unknownResultTitle"
};
// Reminder queries get a more specific title than the generic query title
// (history_query still uses the generic "Here is what I found").
const TITLE_KEY_BY_INTENT = { reminder_query: "reminderResultTitle" };
// Backend buttonHint -> locale key for the result card's secondary button, so
// a query/answer never shows a save-flavored "Record another" button.
const BUTTON_LABEL_KEY_BY_HINT = {
  record_another: "recordAnother",
  ask_again: "askAgain",
  ask_another_question: "askAnotherQuestion"
};

function formatTime(value, language) {
  if (!value) return "";
  const locale = language === "hi" ? "hi-IN" : "en-IN";
  return new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit" }).format(value);
}

function getFriendlyError(labels, type = "save") {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return labels.weakNetwork || "Internet seems weak. Please try again.";
  }
  if (type === "hear") return labels.couldNotHear || "We could not hear clearly. Please record again.";
  if (type === "calendar") return labels.calendarLoadError || "Couldn't load crop calendar.";
  return labels.activityNotSaved || "Your activity was not saved yet. Please try again.";
}

// The backend already builds a correctly-localized, sanitized farmer-facing
// message for every intent (activity_log included) — see
// backend/controllers/voiceController.js. Reconstructing our own summary here
// used to re-insert the raw English crop/activity name (e.g. "Tomato ki
// Irrigation") into a Hindi/Hinglish sentence, so just use the backend's text.
function buildOutcome(result) {
  return result?.userMessage || result?.response || "";
}

export default function App() {
  const [language, setLanguage] = useState(() => {
    if (typeof window === "undefined") return "en";
    return window.localStorage?.getItem(LANGUAGE_KEY) || "en";
  }); // uiLanguage: labels/buttons only.
  // Speech recognition language follows the single global uiLanguage
  // selector directly (en/hi/hinglish match speechRecognitionLangMap keys
  // one-to-one) — a farmer never picks a separate "speak in" language.
  const [activeTab, setActiveTab] = useState("home");
  const [inputMode, setInputMode] = useState(null); // null | "voice" | "type" — only one input surface shows at a time.
  const [userId] = useState(() => getGuestUserId());
  const [resetMessage, setResetMessage] = useState("");
  const [devMode, setDevMode] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage?.getItem(DEV_MODE_KEY) === "true";
  });
  const [status, setStatus] = useState("idle");
  const [transcript, setTranscript] = useState("");
  const [inputSource, setInputSource] = useState("manual"); // "voice" | "manual" — drives speechLanguage hint.
  const [responseText, setResponseText] = useState("");
  const [source, setSource] = useState(null);
  const [knowledgeAnswer, setKnowledgeAnswer] = useState(null);
  const [voiceLogId, setVoiceLogId] = useState(null);
  const [error, setError] = useState("");
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const [lastResult, setLastResult] = useState(null);
  const [refreshSignal, setRefreshSignal] = useState(0);
  const [recentItems, setRecentItems] = useState([]);
  const [cropItems, setCropItems] = useState([]);
  const [dbConnected, setDbConnected] = useState(null);
  const [online, setOnline] = useState(() => (typeof navigator === "undefined" ? true : navigator.onLine));

  const copy = localeMap[language];
  const disabled = status === "processing";
  const activeCrop = useMemo(() => cropItems[0] || recentItems[0] || null, [cropItems, recentItems]);
  // Max 4 bottom tabs so the nav stays simple — Profile/settings moves behind
  // a small header icon instead of taking a 5th tab slot (still reachable,
  // just not competing for space with the core farmer flows).
  const navItems = useMemo(
    () => [
      { id: "home", label: copy.bottomHome, Icon: Home },
      { id: "crops", label: copy.bottomCrops, Icon: Sprout },
      { id: "calendar", label: copy.bottomCalendar, Icon: CalendarDays },
      { id: "knowledge", label: copy.bottomKnowledge, Icon: BookOpen }
    ],
    [copy]
  );

  useEffect(() => {
    window.localStorage?.setItem(LANGUAGE_KEY, language);
  }, [language]);

  useEffect(() => {
    function handleOnline() {
      setOnline(true);
    }
    function handleOffline() {
      setOnline(false);
    }
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  function toggleDevMode() {
    setDevMode((current) => {
      const next = !current;
      window.localStorage?.setItem(DEV_MODE_KEY, String(next));
      return next;
    });
  }

  const loadRecent = useCallback(async () => {
    try {
      const rows = await getRecentActivities();
      if (Array.isArray(rows)) {
        setRecentItems(
          rows.map((row) => ({
            activity: row.activity,
            crop: row.crop,
            date: row.date ? new Date(row.date).toLocaleDateString(language === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short" }) : copy.today,
            rawDate: row.date || row.createdAt || null,
            field: row.fieldName || row.plot || (row.fieldNumber ? `Field ${row.fieldNumber}` : ""),
            saved: true
          }))
        );
      }
    } catch (loadError) {
      // Keep whatever we had; recent activity is non-critical.
    }
  }, [copy, language]);

  const loadCrops = useCallback(async () => {
    try {
      const rows = await getActiveCropCycles();
      if (Array.isArray(rows)) {
        setCropItems(
          rows.map((row) => ({
            crop: row.crop,
            activity: row.growthStage || row.activity || copy.defaultSowingActivity,
            stage: row.growthStage || copy.defaultStage,
            field: row.fieldName || row.plot || (row.fieldNumber ? `Field ${row.fieldNumber}` : ""),
            saved: true
          }))
        );
      }
    } catch (loadError) {
      // Keep existing crop cards if this non-critical read fails.
    }
  }, [copy]);

  useEffect(() => {
    loadRecent();
    loadCrops();
  }, [loadRecent, loadCrops]);

  useEffect(() => {
    let active = true;
    getHealth()
      .then((health) => active && setDbConnected(health?.database === "connected"))
      .catch(() => active && setDbConnected(null));
    return () => {
      active = false;
    };
  }, []);

  const prepareReview = useCallback(
    (command, source = "manual") => {
      const nextText = String(command || "").trim();
      if (!nextText) return;
      setError("");
      setResponseText("");
      setSource(null);
      setKnowledgeAnswer(null);
      setTranscript(nextText);
      setInputSource(source);
      setStatus("review");
    },
    []
  );

  const saveReviewedText = useCallback(
    async (command, sourceOverride) => {
      // sourceOverride lets a direct Type-and-Send call pass "manual"
      // explicitly instead of reading the (possibly stale, same-tick)
      // inputSource state closure.
      const effectiveSource = sourceOverride || inputSource;
      const nextText = String(command || transcript || "").trim();
      if (!nextText) return;
      setError("");
      setStatus("processing");
      setTranscript(nextText);
      try {
        // `language` doubles as both uiLanguage and speechRecognitionLanguage
        // now that Farmer Mode has a single global language selector.
        // The backend's own detectedInputLanguage/responseLanguage always
        // decide the actual reply language, not this dropdown.
        const result = await processVoiceCommand({
          text: nextText,
          language,
          speechLanguage: effectiveSource === "voice" ? language : ""
        });
        const outcome = buildOutcome(result);
        setResponseText(outcome);
        setSource(result.source);
        setKnowledgeAnswer(result.intent === "knowledge_query" ? result.data : null);
        setVoiceLogId(result.voiceLogId);
        setLastResult(result);
        setLastSavedAt(new Date());
        setTranscript("");
        setInputMode(null); // collapse voice/type surface — only the result card remains
        speak(outcome || result.userMessage || result.response, result.responseLanguage || language);
        setStatus("done");
        if (result.actionType === "save" && result.saved) {
          setRefreshSignal((value) => value + 1);
          loadRecent();
          loadCrops();
        }
      } catch (apiError) {
        const message = getFriendlyError(copy, "save");
        setError(message);
        setResponseText("");
        setStatus("review");
      }
    },
    [copy, language, transcript, inputSource, loadRecent, loadCrops]
  );

  const startListening = useCallback(() => {
    try {
      setInputMode("voice");
      setStatus("listening");
      const recognition = createRecognition(language, {
        onResult: (result) => prepareReview(result, "voice"),
        onError: () => {
          setError(getFriendlyError(copy, "hear"));
          setStatus("idle");
        },
        onEnd: () => {
          setStatus((current) => (current === "listening" ? "idle" : current));
        }
      });
      recognition.start();
    } catch (speechError) {
      setError(getFriendlyError(copy, "hear"));
      setStatus("idle");
    }
  }, [copy, language, prepareReview]);

  // Type flow sends directly — no separate review step for typed text
  // (only speech gets a "We heard" confirmation, since only speech can be
  // misheard).
  const handleTypeSubmit = useCallback(
    (text) => {
      setInputSource("manual");
      setResponseText("");
      setSource(null);
      setKnowledgeAnswer(null);
      saveReviewedText(text, "manual");
    },
    [saveReviewedText]
  );

  function tryVoiceAgain() {
    setTranscript("");
    setError("");
    startListening();
  }

  async function handleFeedback(feedbackType) {
    if (!voiceLogId) return;
    await sendFeedback({ voiceLogId, feedbackType });
  }

  function clearForNextEntry() {
    setError("");
    setResponseText("");
    setTranscript("");
    setSource(null);
    setKnowledgeAnswer(null);
    setVoiceLogId(null);
    setLastResult(null);
    setStatus("idle");
    setInputMode(null);
  }

  async function handleResetData() {
    try {
      await resetUserData();
      setRecentItems([]);
      setCropItems([]);
      setRefreshSignal((value) => value + 1);
      setResetMessage(copy.resetDone);
      clearForNextEntry();
    } catch (resetError) {
      setResetMessage(copy.resetFailed);
    }
  }

  // The result card's own title/button/understood-label follow the answer's
  // actual responseLanguage (e.g. a Hindi question gets जवाब/दूसरा सवाल पूछें
  // even if the UI language dropdown is still set to English) — a farmer who
  // spoke Hindi should not see English chrome wrapped around a Hindi answer.
  // Every other label on the page still follows the uiLanguage dropdown via
  // `copy`, matching languageService's uiLanguage-is-labels-only design.
  const resultCopy = localeMap[lastResult?.responseLanguage] || copy;
  const actionType = lastResult?.actionType || (lastResult ? "unknown" : "");
  const resultVariant = VARIANT_BY_ACTION_TYPE[actionType] || "save";
  const titleKey = (lastResult && TITLE_KEY_BY_INTENT[lastResult.intent]) || TITLE_KEY_BY_ACTION_TYPE[actionType];
  const resultTitle = actionType ? resultCopy[titleKey] || resultCopy.saveStatus : copy.saveStatus;
  const understoodLabel = lastResult ? resultCopy.intentFriendly?.[lastResult.intent] || lastResult.intent : "";
  const resultActionLabel = lastResult
    ? resultCopy[BUTTON_LABEL_KEY_BY_HINT[lastResult.buttonHint]] || resultCopy.recordAnother
    : copy.recordAnother;

  return (
    <div className="min-h-screen bg-[var(--km-bg)] pb-24 text-[var(--km-text)]">
      <Header language={language} onLanguageChange={setLanguage} labels={copy} onOpenProfile={() => setActiveTab("profile")} />
      <main className="mx-auto grid max-w-3xl gap-5 px-4 pb-8 pt-4 md:px-6">
        {!online ? (
          <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
            {copy.weakNetwork}
          </div>
        ) : null}

        {activeTab === "home" ? (
          <section className="grid gap-4">
            <div className="rounded-lg border border-green-900/10 bg-white p-4 shadow-sm">
              <h1 className="text-2xl font-extrabold leading-snug text-green-950">{copy.mainQuestion}</h1>
              <div className="mt-4 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={startListening}
                  disabled={disabled}
                  className="grid min-h-20 place-items-center rounded-lg bg-[var(--km-primary)] px-2 py-3 text-sm font-extrabold text-white shadow-sm disabled:opacity-60"
                >
                  {status === "listening" ? (
                    <Mic className="mb-1 h-6 w-6 animate-pulse" aria-hidden="true" />
                  ) : status === "processing" ? (
                    <Loader2 className="mb-1 h-6 w-6 animate-spin" aria-hidden="true" />
                  ) : (
                    <Mic className="mb-1 h-6 w-6" aria-hidden="true" />
                  )}
                  {status === "listening" ? copy.listening : status === "processing" ? copy.processing : copy.speak}
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode("type")}
                  disabled={disabled}
                  className="grid min-h-20 place-items-center rounded-lg border border-green-700 bg-white px-2 py-3 text-sm font-extrabold text-green-900 disabled:opacity-60"
                >
                  <Keyboard className="mb-1 h-6 w-6" aria-hidden="true" /> {copy.type}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("crops")}
                  disabled={disabled}
                  className="grid min-h-20 place-items-center rounded-lg border border-green-900/15 bg-green-50 px-2 py-3 text-sm font-extrabold text-green-900 disabled:opacity-60"
                >
                  <Eye className="mb-1 h-6 w-6" aria-hidden="true" /> {copy.viewFarm}
                </button>
              </div>
            </div>

            {inputMode === "type" ? (
              <ManualInputBox
                onSubmit={handleTypeSubmit}
                disabled={disabled}
                labels={copy}
                placeholder={copy.manualPlaceholder}
                sendLabel={copy.saveActivity}
                autoFocus
                examples={[copy.typeExample1, copy.typeExample2, copy.typeExample3, copy.typeExample4, copy.typeExample5, copy.typeExample6].filter(
                  Boolean
                )}
              />
            ) : null}

            <details className="rounded-lg border border-green-900/10 bg-white px-4 py-3 shadow-sm">
              <summary className="flex cursor-pointer select-none items-center justify-between gap-2 font-bold text-green-900">
                {copy.moreOptions}
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              </summary>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {[
                  [copy.quickRecordWork, "home"],
                  [copy.quickAskQuestion, "knowledge"],
                  [copy.quickSetReminder, "home"],
                  [copy.quickTodaysWork, "calendar"]
                ].map(([label, tab]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setActiveTab(tab)}
                    className="min-h-14 rounded-lg border border-green-900/10 bg-white px-3 py-2 text-left text-sm font-extrabold text-green-900 shadow-sm"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </details>
          </section>
        ) : null}

        {activeTab === "crops" ? (
          <section className="grid gap-4">
            <h1 className="text-2xl font-extrabold text-green-950">{copy.cropsScreenTitle}</h1>
            {cropItems.length ? (
              <div className="grid gap-3">
                {cropItems.map((item, index) => (
                  <ActiveCropCard
                    key={`${item.crop}-${item.field || index}`}
                    crop={item.crop}
                    stage={item.stage}
                    activity={item.activity}
                    field={item.field || copy.fieldOne}
                    labels={copy}
                    language={language}
                    lastSavedAt={index === 0 && lastSavedAt ? formatTime(lastSavedAt, language) : ""}
                  />
                ))}
              </div>
            ) : activeCrop ? (
              <ActiveCropCard
                crop={activeCrop.crop}
                activity={activeCrop.activity}
                field={activeCrop.field || copy.fieldOne}
                labels={copy}
                language={language}
                lastSavedAt={lastSavedAt ? formatTime(lastSavedAt, language) : ""}
              />
            ) : (
              <div className="rounded-lg border border-green-900/10 bg-white p-5 text-green-950 shadow-sm">
                <p className="text-xl font-extrabold">{copy.noCropsYet}</p>
                <p className="mt-2 text-sm font-semibold leading-6 text-green-800">{copy.emptyCropsHelper}</p>
                <button
                  type="button"
                  onClick={() => setActiveTab("home")}
                  className="mt-4 min-h-12 rounded-lg bg-[var(--km-primary)] px-4 py-3 font-bold text-white"
                >
                  {copy.addFirstCrop}
                </button>
              </div>
            )}
            {recentItems.length || cropItems.length ? (
              <ActivityTimeline items={recentItems.length ? recentItems : cropItems} title={copy.recentActivity} labels={copy} language={language} />
            ) : (
              <p className="rounded-lg border border-green-900/10 bg-green-50 p-4 text-sm font-bold text-green-800">{copy.noFarmWorkYet}</p>
            )}
          </section>
        ) : null}

        {activeTab === "calendar" ? (
          <section className="grid gap-4">
            <h1 className="text-2xl font-extrabold text-green-950">{copy.calendarScreenTitle}</h1>
            <CalendarView labels={copy} language={language} refreshSignal={refreshSignal} />
          </section>
        ) : null}

        {activeTab === "knowledge" ? (
          <section className="grid gap-4">
            <h1 className="text-2xl font-extrabold text-green-950">{copy.knowledgeScreenTitle}</h1>
            <ManualInputBox
              inputId="knowledge-input"
              onSubmit={(text) => prepareReview(text, "manual")}
              disabled={disabled}
              labels={{ ...copy, typeManually: copy.quickAskQuestion, manualHelper: copy.expertReviewWarning }}
              placeholder={copy.quickAskQuestion}
              sendLabel={copy.reviewText}
            />
          </section>
        ) : null}

        {activeTab === "profile" ? (
          <section className="grid gap-4">
            <h1 className="text-2xl font-extrabold text-green-950">{copy.profileScreenTitle}</h1>
            <div className="rounded-lg border border-green-900/10 bg-white p-4 shadow-sm">
              <p className="font-bold text-green-950">{copy.guestProfile}</p>
              <p className="mt-1 break-all text-xs font-semibold text-green-800">{userId}</p>
              <button
                type="button"
                onClick={handleResetData}
                className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 font-bold text-red-800"
              >
                <RotateCcw className="h-5 w-5" aria-hidden="true" /> {copy.resetMyData}
              </button>
              {resetMessage ? <p className="mt-3 text-sm font-bold text-green-800">{resetMessage}</p> : null}
              {dbConnected === false ? <p className="mt-3 text-xs font-semibold text-blue-900">{copy.inMemoryNote}</p> : null}
            </div>
            {SERVER_STT_ENABLED ? (
              <details className="rounded-lg border border-green-900/10 bg-white p-4 text-sm shadow-sm">
                <summary className="flex cursor-pointer select-none items-center gap-2 font-bold text-green-800">
                  <Code2 className="h-4 w-4" aria-hidden="true" /> {copy.advancedSettings}
                </summary>
                <p className="mt-3 font-semibold text-green-900">{copy.offlineSttTitle}</p>
                <p className="mt-1 text-xs leading-5 text-green-800">{copy.offlineSttNote}</p>
                <div className="mt-3">
                  <AudioRecorderInput
                    language={language}
                    onTranscript={(text) => {
                      // Jump back to Home so the "we heard" confirm step
                      // (only rendered on the Home tab) is visible.
                      setActiveTab("home");
                      prepareReview(text, "voice");
                    }}
                    onStatusChange={setStatus}
                    disabled={disabled}
                    labels={copy}
                  />
                </div>
              </details>
            ) : null}
            <details className="rounded-lg border border-green-900/10 bg-white p-4 text-sm shadow-sm">
              <summary className="flex cursor-pointer select-none items-center gap-2 font-bold text-green-800">
                <Code2 className="h-4 w-4" aria-hidden="true" /> {copy.hiddenDeveloperMode || copy.developerMode}
              </summary>
              <button
                type="button"
                onClick={toggleDevMode}
                className="mt-3 min-h-10 rounded-lg border border-green-900/15 bg-white px-3 py-2 text-xs font-bold text-green-800"
              >
                {copy.developerMode} {devMode ? "ON" : "OFF"}
              </button>
            </details>
          </section>
        ) : null}

        <section className="grid gap-4">
          {error ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-800" role="alert">
              <p>{error}</p>
              <button
                type="button"
                onClick={() => (transcript ? saveReviewedText(transcript) : setError(""))}
                className="mt-3 min-h-11 rounded-md border border-red-300 bg-white px-4 py-2 font-bold text-red-700"
              >
                {transcript ? copy.tryAgain : copy.dismiss}
              </button>
            </div>
          ) : null}

          {transcript ? (
            <TranscriptCard
              text={transcript}
              title={copy.whatWeHeard}
              helper={copy.reviewHelper}
              saveLabel={copy.saveActivity}
              savedLabel={copy.saved}
              editLabel={copy.edit}
              tryAgainLabel={copy.tryRecordingAgain}
              disabled={disabled}
              status={status}
              onChange={setTranscript}
              onSave={(text) => saveReviewedText(text, inputSource)}
              onTryAgain={inputSource === "voice" ? tryVoiceAgain : undefined}
            />
          ) : null}

          {responseText ? (
            <VoiceResponseCard
              response={responseText}
              title={resultTitle}
              variant={resultVariant}
              meta={lastSavedAt ? `${copy.lastUpdated}: ${formatTime(lastSavedAt, language)}` : ""}
              actionLabel={resultActionLabel}
              onAction={clearForNextEntry}
            />
          ) : null}

          {lastResult ? (
            <section className="rounded-lg border border-green-900/10 bg-white p-4 text-sm shadow-sm">
              <details>
                <summary className="flex cursor-pointer select-none items-center gap-2 text-xs font-bold uppercase text-green-700">
                  <Code2 className="h-3.5 w-3.5" aria-hidden="true" /> {copy.developerMode}
                </summary>
                <p className="mt-3 font-semibold text-green-900">
                  {resultCopy.understoodAs}: <span className="font-bold">{understoodLabel}</span>
                </p>
                <pre className="mt-3 max-w-full whitespace-pre-wrap break-words rounded bg-green-950/90 p-3 text-xs text-green-50">
{`intent: ${lastResult.intent}
confidence: ${lastResult.confidence}
detectedInputLanguage: ${lastResult.detectedInputLanguage || "-"}
responseLanguage: ${lastResult.responseLanguage || "-"}
speechRecognitionLanguage: ${lastResult.speechRecognitionLanguage || "-"}
actionType: ${lastResult.actionType || "-"}
crops: ${JSON.stringify(lastResult.entities?.crops || [])}
fieldNumber: ${lastResult.entities?.fieldNumber || "-"}
date: ${lastResult.entities?.dateReference || "-"}
backend: ${lastResult.userMessage || lastResult.response}`}
                </pre>
              </details>
            </section>
          ) : null}

          <KnowledgeSourceCard answer={knowledgeAnswer} source={source} labels={resultCopy} devMode={devMode} />
          {voiceLogId ? <FeedbackButtons onFeedback={handleFeedback} disabled={!voiceLogId} labels={resultCopy} /> : null}
        </section>
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-green-900/10 bg-white/95 px-2 py-2 shadow-[0_-8px_24px_rgba(15,95,47,0.12)] backdrop-blur">
        <div className="mx-auto grid max-w-3xl grid-cols-4 gap-1">
          {navItems.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`grid min-h-14 place-items-center rounded-lg px-1 py-1 text-[0.68rem] font-extrabold ${
                activeTab === id ? "bg-green-700 text-white" : "text-green-900"
              }`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
