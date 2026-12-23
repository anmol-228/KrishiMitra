export default function QuickReplies({ items = [], onSelect, disabled = false }) {
  if (!items.length) return null;
  return (
    <div className="flex flex-wrap gap-2 px-1">
      {items.map((label) => (
        <button
          key={label}
          type="button"
          disabled={disabled}
          onClick={() => onSelect(label)}
          className="min-h-9 rounded-full border border-green-700 bg-white px-3 py-1.5 text-xs font-bold text-green-800 shadow-sm disabled:opacity-60"
        >
          {label}
        </button>
      ))}
    </div>
  );
}
