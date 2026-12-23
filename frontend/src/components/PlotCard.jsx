import { MapPinned } from "lucide-react";

export default function PlotCard({ name = "Field One", crop = "Tomato" }) {
  return (
    <article className="rounded-lg border border-green-900/10 bg-white p-4">
      <div className="flex items-center gap-3">
        <MapPinned className="h-5 w-5 text-leaf" />
        <div>
          <h3 className="font-bold text-green-950">{name}</h3>
          <p className="text-sm text-green-800">{crop}</p>
        </div>
      </div>
    </article>
  );
}
