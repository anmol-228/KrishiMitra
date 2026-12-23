export default function ChatMessage({ role, text, caution, cautionLabel, pending = false }) {
  const isUser = role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-6 shadow-sm ${
          isUser
            ? "rounded-br-sm bg-green-700 text-white"
            : "rounded-bl-sm border border-green-900/10 bg-[#fbf7ee] text-green-950"
        }`}
      >
        {pending ? (
          <span className="inline-flex items-center gap-1 text-green-800/70">
            <span className="h-2 w-2 animate-bounce rounded-full bg-green-700/60 [animation-delay:0ms]" />
            <span className="h-2 w-2 animate-bounce rounded-full bg-green-700/60 [animation-delay:120ms]" />
            <span className="h-2 w-2 animate-bounce rounded-full bg-green-700/60 [animation-delay:240ms]" />
          </span>
        ) : (
          <p className="whitespace-pre-wrap break-words font-medium">{text}</p>
        )}
        {!pending && caution ? (
          <p className="mt-2 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-900">
            {cautionLabel ? `${cautionLabel}: ` : ""}
            {caution}
          </p>
        ) : null}
      </div>
    </div>
  );
}
