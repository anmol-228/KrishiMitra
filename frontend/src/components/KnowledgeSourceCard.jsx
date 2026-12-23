import { BookOpen, AlertTriangle, ShieldCheck, Sparkles, Search } from "lucide-react";

// Renders farmer-safe knowledge-answer badges by default. Technical provenance
// stays behind devMode so scores and source internals are never shown casually.

const MODE_LABEL = {
  semantic_kb_deterministic: "knowledgeFromSemantic",
  semantic_kb_qwen_rewrite: "knowledgeAiGrounded",
  kb_structured: "knowledgeFromKb",
  safe_basic_fallback: "knowledgeNoMatch",
  llm_assisted: "knowledgeAiGrounded",
  llm_assisted_grounded: "knowledgeAiGrounded"
};

const MODE_TEXT = {
  knowledgeFromSemantic: "Retrieved from local knowledge base using semantic search",
  knowledgeFromKb: "Retrieved from local knowledge base",
  knowledgeNoMatch: "No strong knowledge-base match found",
  knowledgeAiGrounded: "Local AI assisted answer from retrieved crop guidance"
};

export default function KnowledgeSourceCard({ answer = null, source = null, labels = {}, devMode = false }) {
  const sources = answer?.sourcesUsed?.length ? answer.sourcesUsed : source ? [source] : [];
  if (!answer && !source) return null;

  const requiresReview = answer ? Boolean(answer.requiresExpertReview) : sources.some((s) => s && !s.reviewed);
  const confidence = answer?.confidence || sources[0]?.confidenceLevel || "Low";
  const answerMode = answer?.answerMode || "";
  const isAi = answerMode === "semantic_kb_qwen_rewrite" || answerMode === "llm_assisted" || answerMode === "llm_assisted_grounded" || Boolean(answer?.aiAssisted);
  const retrieval = answer?.retrieval || null;
  const modeKey = MODE_LABEL[answerMode];
  const modeText = modeKey ? labels[modeKey] || MODE_TEXT[modeKey] : "";

  return (
    <section className="max-w-full overflow-hidden break-words rounded-lg border border-amber-300 bg-amber-50 p-4">
      <h2 className="mb-2 flex items-center gap-2 font-bold text-soil">
        <BookOpen className="h-5 w-5 shrink-0" /> {labels.source || "Source"}
      </h2>

      {isAi ? (
        <p className="mb-2 flex items-start gap-2 rounded-md border border-orange-300 bg-orange-100 p-2 text-xs font-bold text-orange-900">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />
          {labels.aiAssistedBadge || "AI-assisted general answer. Not from reviewed knowledge base. Verify locally."}
        </p>
      ) : (
        <p className="mb-2 flex items-start gap-2 text-xs font-semibold text-green-900">
          <Search className="mt-0.5 h-4 w-4 shrink-0" /> {modeText || labels.knowledgeFromKb || "Retrieved from local knowledge base"}
        </p>
      )}

      {requiresReview ? (
        <p className="mt-1 mb-2 flex items-start gap-2 rounded-md border border-red-300 bg-red-50 p-2 text-xs font-medium text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          {labels.expertReviewWarning ||
            "This is a prototype suggestion and has not been verified by an agronomy expert. Please confirm with a local expert before acting."}
        </p>
      ) : null}

      {devMode ? (
        <div className="mt-2 border-t border-amber-300/60 pt-2">
          {modeText ? (
            <p className="mb-2 flex items-start gap-2 text-xs font-semibold text-green-900">
              <Search className="mt-0.5 h-4 w-4 shrink-0" /> {modeText}
            </p>
          ) : null}

          <div className="mb-2 flex flex-wrap gap-2 text-xs">
            {answerMode ? (
              <span className="rounded-full bg-white px-2 py-0.5 font-semibold text-green-900">
                {labels.answerMode || "Answer Mode"}: {answerMode}
              </span>
            ) : null}
            <span className="rounded-full bg-white px-2 py-0.5 font-semibold text-green-900">
              {labels.confidence || "Confidence"}: {confidence}
            </span>
            {retrieval?.method ? (
              <span className="rounded-full bg-white px-2 py-0.5 font-semibold text-green-900">
                {labels.retrievalMethod || "Retrieval"}: {retrieval.method}
                {typeof retrieval.score === "number" && retrieval.score > 0 ? ` (${retrieval.score.toFixed(2)})` : ""}
              </span>
            ) : null}
          </div>

          {sources.length ? (
            <ul className="grid gap-1">
              {sources.map((item, index) => (
                <li key={`${item.sourceName || "source"}-${index}`} className="break-words text-sm text-green-900">
                  <span className="inline-flex items-center gap-1 font-semibold">
                    {item.reviewed ? <ShieldCheck className="h-4 w-4 shrink-0 text-green-700" /> : null}
                    {item.sourceName || labels.noSources || "Local crop guidance"}
                  </span>
                  {item.crop || item.topic ? (
                    <span className="text-green-700"> · {[item.crop, item.topic].filter(Boolean).join(" / ")}</span>
                  ) : null}
                  <span className="text-green-700">
                    {" "}· {labels.reviewed || "Reviewed"}: {item.reviewed ? labels.yes || "Yes" : labels.no || "No"}
                  </span>
                </li>
              ))}
            </ul>
          ) : !isAi ? (
            <p className="text-sm text-green-800">{labels.noSources || "No verified source available for this answer."}</p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
