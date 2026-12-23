export default function GrowthStageCard({ stage = "Vegetative Growth", title = "Current Stage" }) {
  return (
    <section className="rounded-lg border border-green-900/10 bg-white p-4">
      <p className="text-sm font-semibold text-green-700">{title}</p>
      <p className="text-xl font-bold text-green-950">{stage}</p>
    </section>
  );
}
