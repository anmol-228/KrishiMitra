import { CheckCircle2 } from "lucide-react";

export default function RecentActivityCard({ activity = "Irrigation", crop = "Tomato", date = "Today", title = "Recent Activity" }) {
  return (
    <article className="rounded-lg border border-green-900/10 bg-white p-4">
      <p className="mb-3 text-sm font-semibold text-green-700">{title}</p>
      <div className="flex items-center gap-3">
        <CheckCircle2 className="h-5 w-5 text-leaf" />
        <div>
          <h3 className="font-bold text-green-950">{activity}</h3>
          <p className="text-sm text-green-800">{crop} · {date}</p>
        </div>
      </div>
    </article>
  );
}
