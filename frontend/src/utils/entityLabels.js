// Crop/activity values from the API are canonical English strings (e.g.
// "Tomato", "Irrigation" — mirrors backend/services/entityLabelService.js).
// Farmer-facing UI (Records list, crop cards) should show these in the
// current UI language instead of leaking English words into a Hindi/Hinglish
// screen.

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
  Irrigation: { hi: "सिंचाई", hinglish: "Sinchai" },
  "Fertilizer Application": { hi: "खाद", hinglish: "Khaad" },
  "Pesticide Spray": { hi: "दवा/स्प्रे", hinglish: "Dawa/Spray" },
  Weeding: { hi: "निराई", hinglish: "Nirai" },
  Harvesting: { hi: "कटाई", hinglish: "Katai" },
  Sowing: { hi: "बुवाई", hinglish: "Buwai" },
  Transplanting: { hi: "रोपाई", hinglish: "Ropai" },
  Pruning: { hi: "छंटाई", hinglish: "Chhantai" },
  Mulching: { hi: "मल्चिंग", hinglish: "Mulching" },
  "Disease Observation": { hi: "बीमारी की जांच", hinglish: "Bimari ki jaanch" },
  Sale: { hi: "बिक्री", hinglish: "Bikri" }
};

export function localizeCrop(crop, language) {
  if (!crop) return crop || "";
  const entry = CROP_LABELS[crop];
  if (!entry) return crop;
  if (language === "hi") return entry.hi;
  if (language === "hinglish") return entry.hinglish;
  return crop;
}

export function localizeActivity(activity, language) {
  if (!activity) return activity || "";
  const entry = ACTIVITY_LABELS[activity];
  if (!entry) return activity;
  if (language === "hi") return entry.hi;
  if (language === "hinglish") return entry.hinglish;
  return activity;
}

const GROWTH_STAGE_LABELS = {
  Sowing: { hi: "बुवाई", hinglish: "Buwai" },
  Germination: { hi: "अंकुरण", hinglish: "Ankuran" },
  "Vegetative Growth": { hi: "वानस्पतिक वृद्धि", hinglish: "Vanaspatik vriddhi" },
  Flowering: { hi: "फूल आना", hinglish: "Phool aana" },
  Fruiting: { hi: "फल आना", hinglish: "Fal aana" },
  "Grain Filling": { hi: "दाना भरना", hinglish: "Dana bharna" },
  Maturity: { hi: "पकाव", hinglish: "Pakav" },
  Transplanting: { hi: "रोपाई", hinglish: "Ropai" },
  Seedling: { hi: "पौध अवस्था", hinglish: "Paudh avastha" },
  Harvesting: { hi: "कटाई", hinglish: "Katai" }
};

export function localizeGrowthStage(stage, language) {
  if (!stage) return stage || "";
  const entry = GROWTH_STAGE_LABELS[stage];
  if (!entry) return stage;
  if (language === "hi") return entry.hi;
  if (language === "hinglish") return entry.hinglish;
  return stage;
}
