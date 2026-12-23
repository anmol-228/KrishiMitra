import { CalendarClock } from "lucide-react";

export default function CropCycleCard({ crop, stage, labels = {} }) {
  const cropName = crop || labels.defaultCrop || "Tomato";
  const stageName = stage || labels.defaultStage || "Vegetative Growth";

  return (
    <article className="rounded-lg border border-green-900/10 bg-white p-4 shadow-sm">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-green-50 text-leaf">
          <CalendarClock className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h3 className="font-bold text-green-950">{labels.cropStage || "Crop stage"}</h3>
          <p className="text-sm font-semibold text-green-800">{cropName} · {stageName}</p>
        </div>
      </div>
    </article>
  );
}
