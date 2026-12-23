// Canonical crop/activity values are stored in English internally (e.g.
// "Tomato", "Irrigation" — see entityExtractionService dictionaries) so they
// stay stable across languages. Farmer-facing response templates must show
// these in the reply language instead — without this, a Hindi answer reads
// as "Tomato की Irrigation गतिविधि..." (mixed-language, confusing for a
// farmer). This module is the single place that translates canonical values
// back to a display label.

const CROP_LABELS = {
  Tomato: { hi: "टमाटर", hinglish: "Tamatar" },
  Paddy: { hi: "धान", hinglish: "Dhan" },
  Wheat: { hi: "गेहूं", hinglish: "Gehun" },
  Potato: { hi: "आलू", hinglish: "Aalu" },
  Maize: { hi: "मक्का", hinglish: "Makka" },
  Cotton: { hi: "कपास", hinglish: "Kapas" },
  Sugarcane: { hi: "गन्ना", hinglish: "Ganna" },
  Onion: { hi: "प्याज", hinglish: "Pyaz" },
  Chilli: { hi: "मिर्च", hinglish: "Mirch" },
  Mustard: { hi: "सरसों", hinglish: "Sarson" },
  Soybean: { hi: "सोयाबीन", hinglish: "Soybean" },
  Groundnut: { hi: "मूंगफली", hinglish: "Mungfali" },
  Brinjal: { hi: "बैंगन", hinglish: "Baingan" },
  Cabbage: { hi: "पत्ता गोभी", hinglish: "Patta Gobhi" },
  Cauliflower: { hi: "फूलगोभी", hinglish: "Phool Gobhi" },
  Banana: { hi: "केला", hinglish: "Kela" },
  Mango: { hi: "आम", hinglish: "Aam" },
  Gram: { hi: "चना", hinglish: "Chana" },
  Pea: { hi: "मटर", hinglish: "Matar" },
  Okra: { hi: "भिंडी", hinglish: "Bhindi" }
};

const ACTIVITY_LABELS = {
  Irrigation: { hi: "सिंचाई", hinglish: "Sinchai", en: "irrigation" },
  "Fertilizer Application": { hi: "खाद", hinglish: "Khaad", en: "fertilizer application" },
  "Pesticide Spray": { hi: "दवा/स्प्रे", hinglish: "Dawa/Spray", en: "pesticide spray" },
  Weeding: { hi: "निराई", hinglish: "Nirai", en: "weeding" },
  Harvesting: { hi: "कटाई", hinglish: "Katai", en: "harvesting" },
  Sowing: { hi: "बुवाई", hinglish: "Buwai", en: "sowing" },
  Transplanting: { hi: "रोपाई", hinglish: "Ropai", en: "transplanting" },
  Pruning: { hi: "छंटाई", hinglish: "Chhantai", en: "pruning" },
  Mulching: { hi: "मल्चिंग", hinglish: "Mulching", en: "mulching" },
  "Disease Observation": { hi: "बीमारी की जांच", hinglish: "Bimari ki jaanch", en: "disease check" },
  Sale: { hi: "बिक्री", hinglish: "Bikri", en: "sale" }
};

function localizeCrop(crop, language) {
  if (!crop) return crop || "";
  const entry = CROP_LABELS[crop];
  if (!entry) return crop;
  if (language === "hi") return entry.hi;
  if (language === "hinglish") return entry.hinglish;
  return crop;
}

function localizeActivity(activity, language) {
  if (!activity) return activity || "";
  const entry = ACTIVITY_LABELS[activity];
  if (!entry) return activity;
  if (language === "hi") return entry.hi;
  if (language === "hinglish") return entry.hinglish;
  return entry.en || activity;
}

module.exports = { localizeCrop, localizeActivity, CROP_LABELS, ACTIVITY_LABELS };
