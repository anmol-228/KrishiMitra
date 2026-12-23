import { Bell } from "lucide-react";

export default function ReminderCard({ text, date, time, title = "Next reminder", labels = {} }) {
  const reminderText = text || labels.defaultReminderText || "Fertilizer application";
  const reminderDate = date || labels.tomorrow || "Tomorrow";
  const reminderTime = time || labels.defaultReminderTime || "7:00 AM";

  return (
    <section className="rounded-lg border border-amber-300 bg-amber-50 p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-amber-500 text-white">
          <Bell className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-bold text-green-950">{title}</h2>
              <p className="mt-1 text-base leading-6 text-green-950">{reminderText}</p>
            </div>
            <p className="shrink-0 text-right text-sm font-bold text-amber-900">
              {reminderDate}
              <span className="block">{reminderTime}</span>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
