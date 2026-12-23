const { addDays } = require("../utils/dateFormatter");

const cropDictionary = {
  tomato: "Tomato",
  tomatoes: "Tomato",
  tamatar: "Tomato",
  "टमाटर": "Tomato",
  paddy: "Paddy",
  rice: "Paddy",
  dhaan: "Paddy",
  dhan: "Paddy",
  "धान": "Paddy",
  "चावल": "Paddy",
  wheat: "Wheat",
  gehun: "Wheat",
  gehu: "Wheat",
  "गेहूं": "Wheat",
  "गेहुं": "Wheat",
  "गेंहू": "Wheat",
  potato: "Potato",
  potatoes: "Potato",
  aloo: "Potato",
  aalu: "Potato",
  aaloo: "Potato",
  "आलू": "Potato",
  maize: "Maize",
  corn: "Maize",
  makka: "Maize",
  makki: "Maize",
  "मक्का": "Maize",
  "मक्के": "Maize",
  "मक्की": "Maize",
  cotton: "Cotton",
  kapas: "Cotton",
  "कपास": "Cotton",
  sugarcane: "Sugarcane",
  ganna: "Sugarcane",
  "गन्ना": "Sugarcane",
  onion: "Onion",
  onions: "Onion",
  pyaz: "Onion",
  pyaaz: "Onion",
  "प्याज": "Onion",
  "प्याज़": "Onion",
  chilli: "Chilli",
  chili: "Chilli",
  mirch: "Chilli",
  "मिर्च": "Chilli",
  mustard: "Mustard",
  sarson: "Mustard",
  "सरसों": "Mustard",
  soybean: "Soybean",
  soya: "Soybean",
  "सोयाबीन": "Soybean",
  groundnut: "Groundnut",
  peanut: "Groundnut",
  mungfali: "Groundnut",
  "मूंगफली": "Groundnut",
  brinjal: "Brinjal",
  eggplant: "Brinjal",
  baingan: "Brinjal",
  "बैंगन": "Brinjal",
  cabbage: "Cabbage",
  "patta gobhi": "Cabbage",
  "पत्ता गोभी": "Cabbage",
  cauliflower: "Cauliflower",
  gobhi: "Cauliflower",
  "phool gobhi": "Cauliflower",
  "फूलगोभी": "Cauliflower",
  "फूल गोभी": "Cauliflower",
  banana: "Banana",
  kela: "Banana",
  "केला": "Banana",
  mango: "Mango",
  aam: "Mango",
  "आम": "Mango",
  gram: "Gram",
  chickpea: "Gram",
  chana: "Gram",
  "चना": "Gram",
  pea: "Pea",
  peas: "Pea",
  matar: "Pea",
  "मटर": "Pea",
  okra: "Okra",
  bhindi: "Okra",
  "lady finger": "Okra",
  "भिंडी": "Okra"
};

const activityDictionary = {
  irrigated: "Irrigation",
  irrigate: "Irrigation",
  irrigation: "Irrigation",
  watered: "Irrigation",
  watering: "Irrigation",
  water: "Irrigation",
  paani: "Irrigation",
  pani: "Irrigation",
  sinchai: "Irrigation",
  sichai: "Irrigation",
  seench: "Irrigation",
  "पानी": "Irrigation",
  "सिंचाई": "Irrigation",
  applied: "Fertilizer Application",
  fertilizer: "Fertilizer Application",
  urea: "Fertilizer Application",
  dap: "Fertilizer Application",
  compost: "Fertilizer Application",
  manure: "Fertilizer Application",
  khaad: "Fertilizer Application",
  "खाद": "Fertilizer Application",
  "यूरिया": "Fertilizer Application",
  sprayed: "Pesticide Spray",
  spray: "Pesticide Spray",
  pesticide: "Pesticide Spray",
  insecticide: "Pesticide Spray",
  fungicide: "Pesticide Spray",
  dawa: "Pesticide Spray",
  dawai: "Pesticide Spray",
  keetnashak: "Pesticide Spray",
  chidkaav: "Pesticide Spray",
  chhidkav: "Pesticide Spray",
  "दवा": "Pesticide Spray",
  "दवाई": "Pesticide Spray",
  "कीटनाशक": "Pesticide Spray",
  "छिड़का": "Pesticide Spray",
  "छिड़की": "Pesticide Spray",
  "छिड़काव": "Pesticide Spray",
  weeded: "Weeding",
  weeding: "Weeding",
  "निराई": "Weeding",
  harvested: "Harvesting",
  harvest: "Harvesting",
  katai: "Harvesting",
  "कटाई": "Harvesting",
  sowed: "Sowing",
  sow: "Sowing",
  sown: "Sowing",
  sowing: "Sowing",
  planted: "Sowing",
  plant: "Sowing",
  boya: "Sowing",
  buwai: "Sowing",
  buvai: "Sowing",
  beej: "Sowing",
  lagaya: "Sowing",
  lagayi: "Sowing",
  ugaya: "Sowing",
  ugae: "Sowing",
  ugaye: "Sowing",
  ugai: "Sowing",
  ugana: "Sowing",
  "बोया": "Sowing",
  "बीज": "Sowing",
  "लगाया": "Sowing",
  "उगाया": "Sowing",
  "बुवाई": "Sowing",
  "रोपा": "Sowing",
  transplanted: "Transplanting",
  transplant: "Transplanting",
  ropai: "Transplanting",
  "रोपाई": "Transplanting",
  pruning: "Pruning",
  pruned: "Pruning",
  prune: "Pruning",
  "छंटाई": "Pruning",
  mulched: "Mulching",
  mulching: "Mulching",
  mulch: "Mulching",
  "मल्च": "Mulching",
  inspected: "Disease Observation",
  inspect: "Disease Observation",
  checked: "Disease Observation",
  check: "Disease Observation",
  "जांच": "Disease Observation",
  sold: "Sale",
  sell: "Sale",
  selling: "Sale",
  sale: "Sale",
  becha: "Sale",
  bech: "Sale",
  bechna: "Sale",
  bechi: "Sale",
  "बेचा": "Sale",
  "बेची": "Sale",
  "बिक्री": "Sale"
};

const plotDictionary = {
  "field one": "Field One",
  "field 1": "Field One",
  "plot one": "Field One",
  "plot 1": "Field One",
  "खेत एक": "Field One",
  "field two": "Field Two",
  "field 2": "Field Two",
  "plot two": "Field Two",
  "plot 2": "Field Two",
  "खेत दो": "Field Two",
  "field three": "Field Three",
  "field 3": "Field Three",
  "plot three": "Field Three",
  "plot 3": "Field Three",
  "खेत तीन": "Field Three",
  "field four": "Field Four",
  "field 4": "Field Four",
  "plot four": "Field Four",
  "plot 4": "Field Four",
  "खेत चार": "Field Four",
  "field five": "Field Five",
  "field 5": "Field Five",
  "plot five": "Field Five",
  "plot 5": "Field Five",
  "खेत पांच": "Field Five",
  "खेत पाँच": "Field Five"
};

const inputDictionary = {
  urea: "Urea",
  "यूरिया": "Urea",
  dap: "DAP",
  "डीएपी": "DAP",
  compost: "Compost",
  khaad: "Fertilizer",
  "खाद": "Fertilizer",
  manure: "Manure",
  pesticide: "Pesticide",
  "कीटनाशक": "Pesticide",
  fungicide: "Fungicide",
  insecticide: "Insecticide",
  potash: "Potash",
  npk: "NPK",
  neem: "Neem Based Input"
};

const growthStageDictionary = {
  sowing: "Sowing",
  germination: "Germination",
  vegetative: "Vegetative Growth",
  badhwar: "Vegetative Growth",
  badhvar: "Vegetative Growth",
  "बढ़वार": "Vegetative Growth",
  flowering: "Flowering",
  fruiting: "Fruiting",
  "grain filling": "Grain Filling",
  maturity: "Maturity",
  mature: "Maturity",
  harvesting: "Harvesting",
  transplanting: "Transplanting",
  seedling: "Seedling",
  "अंकुरण": "Germination",
  "शाकीय": "Vegetative Growth",
  "फूल": "Flowering",
  "फल": "Fruiting",
  "पक": "Maturity",
  "कटाई": "Harvesting"
};

const symptomDictionary = {
  yellow: "Yellow Leaves",
  peele: "Yellow Leaves",
  "पीले": "Yellow Leaves",
  insect: "Insects",
  insects: "Insects",
  keede: "Insects",
  "कीड़े": "Insects",
  wilting: "Wilting",
  wilted: "Wilting",
  droopy: "Wilting",
  drooping: "Wilting",
  murjha: "Wilting",
  "मुरझा": "Wilting",
  "powdery mildew": "Powdery Mildew",
  powdery: "Powdery Mildew",
  spots: "Leaf Spots",
  spot: "Leaf Spots",
  "धब्बे": "Leaf Spots",
  curling: "Leaf Curling",
  curl: "Leaf Curling",
  holes: "Leaf Holes",
  hole: "Leaf Holes",
  pale: "Pale Leaves",
  stunted: "Stunted Growth",
  "छेद": "Leaf Holes"
};

const diseaseDictionary = {
  blight: "Blight",
  wilt: "Wilt",
  rust: "Rust",
  mildew: "Mildew",
  "झुलसा": "Blight"
};

const pestDictionary = {
  borer: "Borer",
  aphid: "Aphid",
  whitefly: "Whitefly",
  termite: "Termite",
  "कीड़ा": "Insect",
  "कीड़े": "Insect"
};

const units = ["kilogram", "kilo", "kg", "gram", "g", "litres", "litre", "liters", "liter", "ml", "packet", "packets", "bag", "bags", "sack", "sacks", "किलो", "लीटर", "ग्राम"];

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function findMatchSpan(text, key) {
  const escaped = escapeRegex(key);
  const matcher = new RegExp(`(^|[^\\p{L}\\p{N}])(${escaped})(?=$|[^\\p{L}\\p{N}])`, "iu");
  const match = matcher.exec(text);
  if (!match) return null;
  const prefixLength = match[1] ? match[1].length : 0;
  const start = match.index + prefixLength;
  return { start, end: start + match[2].length };
}

function overlaps(a, b) {
  return a.start < b.end && b.start < a.end;
}

function findAllInDictionary(text, dictionary) {
  const matches = [];
  const sortedKeys = Object.keys(dictionary).sort((a, b) => b.length - a.length);
  for (const key of sortedKeys) {
    const span = findMatchSpan(text, key);
    if (!span) continue;
    if (matches.some((item) => overlaps(item, span))) continue;
    matches.push({ ...span, value: dictionary[key] });
  }
  return matches
    .sort((a, b) => a.start - b.start)
    .reduce((values, match) => (values.includes(match.value) ? values : [...values, match.value]), []);
}

function findInDictionary(text, dictionary) {
  return findAllInDictionary(text, dictionary)[0] || "";
}

function extractQuantity(text) {
  const unitPattern = [...units]
    .sort((a, b) => b.length - a.length)
    .map((unit) => unit.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|");
  const match = text.match(new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(${unitPattern})`, "i"));
  if (!match) return { quantity: null, quantityUnit: "" };
  return { quantity: Number(match[1]), quantityUnit: match[2] };
}

function extractDateReference(text, intent) {
  const lower = text.toLowerCase();
  const now = new Date();
  if (lower.includes("day after tomorrow") || lower.includes("parso") || lower.includes("parason") || text.includes("परसों")) {
    return { dateReference: "day after tomorrow", reminderDate: addDays(now, 2), calendarDate: addDays(now, 2) };
  }
  if (lower.includes("yesterday") || lower.includes("kal kiya tha") || lower.includes("kal kiya") || text.includes("कल किया था")) {
    return { dateReference: "yesterday", reminderDate: null, calendarDate: addDays(now, -1) };
  }
  if (lower.includes("tomorrow") || lower.includes("kal") || text.includes("कल")) {
    return { dateReference: "tomorrow", reminderDate: addDays(now, 1), calendarDate: addDays(now, 1) };
  }
  const daysMatch = lower.match(/after\s+(\d+)\s+days|(\d+)\s+din baad|(\d+)\s+दिन बाद/);
  if (daysMatch) {
    const days = Number(daysMatch[1] || daysMatch[2] || daysMatch[3]);
    return { dateReference: `after ${days} days`, reminderDate: addDays(now, days), calendarDate: addDays(now, days) };
  }
  if (lower.includes("next week") || lower.includes("agle hafte") || lower.includes("agle hafta") || text.includes("अगले सप्ताह") || text.includes("अगले हफ्ते") || text.includes("अगले हफ़्ते")) {
    return { dateReference: "next week", reminderDate: addDays(now, 7), calendarDate: addDays(now, 7) };
  }
  if (lower.includes("last week") || lower.includes("pichle hafte") || lower.includes("pichhle hafte") || lower.includes("pichla hafta") || text.includes("पिछले सप्ताह") || text.includes("पिछले हफ्ते") || text.includes("पिछले हफ़्ते")) {
    return { dateReference: "last week", reminderDate: null, calendarDate: addDays(now, -7) };
  }
  if (lower.includes("today") || lower.includes("aaj") || text.includes("आज")) {
    return { dateReference: "today", reminderDate: intent === "reminder_create" ? now : null, calendarDate: now };
  }
  if (lower.includes("this week") || lower.includes("is week")) {
    return { dateReference: "this week", reminderDate: null, calendarDate: now };
  }
  return { dateReference: "", reminderDate: null, calendarDate: null };
}

function extractField(text) {
  const plot = findInDictionary(text, plotDictionary);
  const value = String(text || "");
  const lower = value.toLowerCase();
  const numberMatch = lower.match(/\b(?:field|plot|khet|खेत)\s*(\d{1,2})\b/u);
  const devanagariNumberMatch = value.match(/खेत\s*([०-९]{1,2})/u);
  const devanagariDigits = { "०": "0", "१": "1", "२": "2", "३": "3", "४": "4", "५": "5", "६": "6", "७": "7", "८": "8", "९": "9" };
  let fieldNumber = numberMatch?.[1] || "";
  if (!fieldNumber && devanagariNumberMatch) {
    fieldNumber = devanagariNumberMatch[1].replace(/[०-९]/g, (char) => devanagariDigits[char] || char);
  }
  if (!fieldNumber && plot) {
    const names = { "Field One": "1", "Field Two": "2", "Field Three": "3", "Field Four": "4", "Field Five": "5" };
    fieldNumber = names[plot] || "";
  }
  const fieldName = fieldNumber ? `Field ${fieldNumber}` : plot;
  return { plot: plot || fieldName, fieldName, fieldNumber };
}

function detectLanguage(text, requestedLanguage) {
  if (requestedLanguage) return requestedLanguage;
  if (/[ऀ-ॿ]/.test(text)) return "hi";
  if (/\b(maine|mujhe|dikhao|paani|khaad|kaunsi|kab|keede|patte)\b/i.test(text)) return "hinglish";
  return "en";
}

function extractEntities(text = "", options = {}) {
  const language = detectLanguage(text, options.language);
  const quantityData = extractQuantity(text);
  const dateData = extractDateReference(text, options.intent);
  const crops = findAllInDictionary(text, cropDictionary);
  const fieldData = extractField(text);
  return {
    crop: crops[0] || "",
    crops,
    activity: findInDictionary(text, activityDictionary),
    plot: fieldData.plot,
    fieldName: fieldData.fieldName,
    fieldNumber: fieldData.fieldNumber,
    inputUsed: findInDictionary(text, inputDictionary),
    quantity: quantityData.quantity,
    quantityUnit: quantityData.quantityUnit,
    growthStage: findInDictionary(text, growthStageDictionary),
    symptom: findInDictionary(text, symptomDictionary),
    disease: findInDictionary(text, diseaseDictionary),
    pest: findInDictionary(text, pestDictionary),
    dateReference: dateData.dateReference,
    reminderDate: dateData.reminderDate,
    calendarDate: dateData.calendarDate,
    language
  };
}

module.exports = {
  extractEntities,
  dictionaries: {
    cropDictionary,
    activityDictionary,
    plotDictionary,
    inputDictionary,
    growthStageDictionary,
    symptomDictionary
  }
};
