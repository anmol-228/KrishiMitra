import { CalendarDays, Droplets, MapPinned, Sprout } from "lucide-react";
import { getCropAsset } from "../data/cropAssets";
import { localizeCrop, localizeActivity, localizeGrowthStage } from "../utils/entityLabels";

export default function ActiveCropCard({
  crop,
  stage,
  field,
  activity,
  labels = {},
  language = "en",
  lastSavedAt = ""
}) {
  const rawCrop = crop || labels.defaultCrop || "Tomato";
  const cropName = localizeCrop(rawCrop, language);
  const stageName = localizeGrowthStage(stage || labels.defaultStage || "Vegetative Growth", language);
  const fieldName = field || labels.defaultField || "Field One";
  const activityName = localizeActivity(activity || labels.defaultActivity || "Irrigation", language);

  // Crop art lookup needs the canonical English key, not the localized label.
  const asset = getCropAsset(rawCrop);

  return (
    <section className="rounded-lg border border-green-900/10 bg-white p-4 shadow-sm">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold text-green-950">
            <CalendarDays className="h-5 w-5 text-leaf" aria-hidden="true" /> {labels.todaysCrop || "Today's crop"}
          </h2>
          <p className="mt-1 text-sm font-medium text-green-800">
            {lastSavedAt ? `${labels.lastUpdated}: ${lastSavedAt}` : labels.notSavedYet}
          </p>
        </div>
      </div>
      <div className="grid grid-cols-[104px_minmax(0,1fr)] gap-3 sm:grid-cols-[136px_1fr] sm:gap-4">
        {asset.kind === "image" ? (
          <img
            src={asset.src}
            alt={labels.cropThumbnailAlt || `${cropName} crop`}
            className="h-full min-h-[172px] w-full rounded-lg object-cover sm:min-h-[184px]"
          />
        ) : (
          <div
            className="grid h-full min-h-[172px] w-full place-items-center rounded-lg border border-green-900/10 text-3xl font-extrabold text-white sm:min-h-[184px]"
            style={{ background: `linear-gradient(135deg, ${asset.accent}, #0f5f2f)` }}
            aria-label={`${cropName} crop`}
            role="img"
          >
            {asset.icon}
          </div>
        )}
        <div className="divide-y divide-green-900/10 rounded-lg border border-green-900/10 bg-green-50/40">
          <SummaryRow icon={Sprout} label={labels.crop || "Crop"} value={cropName} />
          <SummaryRow icon={Sprout} label={labels.stage || "Stage"} value={stageName} />
          <SummaryRow icon={MapPinned} label={labels.field || "Field"} value={fieldName} />
          <SummaryRow icon={Droplets} label={labels.latestSavedActivity || "Latest saved activity"} value={activityName} />
        </div>
      </div>
    </section>
  );
}

function SummaryRow({ icon: Icon, label, value }) {
  return (
    <div className="grid grid-cols-[20px_minmax(0,1fr)] items-start gap-x-2 px-2.5 py-2.5 sm:grid-cols-[24px_minmax(90px,1fr)_minmax(0,1.2fr)] sm:items-center sm:px-3 sm:py-3">
      <Icon className="mt-0.5 h-4 w-4 text-leaf sm:mt-0" aria-hidden="true" />
      <p className="text-xs font-semibold text-green-800 sm:text-sm">{label}</p>
      <p className="col-start-2 text-sm font-bold leading-5 text-green-950 sm:col-start-auto sm:text-right sm:text-base">{value}</p>
    </div>
  );
}
