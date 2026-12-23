const crops = [
  { name: "Tomato", aliases: ["tomato", "tomatoes", "tamatar", "टमाटर"] },
  { name: "Paddy", aliases: ["paddy", "rice", "dhaan", "धान"] },
  { name: "Wheat", aliases: ["wheat", "gehun", "गेहूं"] },
  { name: "Potato", aliases: ["potato", "potatoes", "aloo", "आलू"] },
  { name: "Maize", aliases: ["maize", "corn", "makka", "मक्का"] },
  { name: "Cotton", aliases: ["cotton", "kapas", "कपास"] },
  { name: "Sugarcane", aliases: ["sugarcane", "ganna", "गन्ना"] },
  { name: "Onion", aliases: ["onion", "pyaz", "प्याज"] },
  { name: "Chilli", aliases: ["chilli", "chili", "mirch", "मिर्च"] },
  { name: "Mustard", aliases: ["mustard", "sarson", "सरसों"] },
  { name: "Soybean", aliases: ["soybean", "soya", "सोयाबीन"] },
  { name: "Groundnut", aliases: ["groundnut", "peanut", "mungfali", "मूंगफली"] },
  { name: "Brinjal", aliases: ["brinjal", "eggplant", "baingan", "बैंगन"] },
  { name: "Cabbage", aliases: ["cabbage", "patta gobhi", "पत्ता गोभी"] },
  { name: "Cauliflower", aliases: ["cauliflower", "gobhi", "फूलगोभी"] },
  { name: "Banana", aliases: ["banana", "kela", "केला"] },
  { name: "Mango", aliases: ["mango", "aam", "आम"] },
  { name: "Gram", aliases: ["gram", "chickpea", "chana", "चना"] },
  { name: "Pea", aliases: ["pea", "peas", "matar", "मटर"] },
  { name: "Okra", aliases: ["okra", "lady finger", "bhindi", "भिंडी"] }
];

const topicsByCategory = {
  Disease: ["leaf spot risk", "wilting observation", "blight-like symptom"],
  Pest: ["leaf feeding insect", "stem damage watch", "sap sucking pest"],
  Fertilizer: ["balanced nutrient planning", "organic manure use", "soil-test based fertilizer"],
  Irrigation: ["soil moisture check", "water stress watch", "waterlogging prevention"],
  Sowing: ["seed selection note", "sowing window record", "plant spacing observation"],
  Harvesting: ["maturity observation", "safe harvest timing", "field drying check"],
  Symptom: ["yellow leaves", "leaf curling", "weak plant growth"],
  Soil: ["drainage condition", "soil organic matter", "field sanitation"],
  Weed: ["early weed flush", "row weeding", "mulch based weed care"],
  General: ["field visit note", "plot-wise record keeping", "seasonal crop watch"],
  "Growth Stage": ["germination tracking", "flowering stage note", "maturity stage note"],
  "Nutrient Deficiency": ["pale leaf observation", "stunted growth note", "leaf edge discoloration"],
  "Post Harvest": ["produce handling", "sorting and cleaning", "drying before storage"],
  Storage: ["dry storage check", "ventilation monitoring", "storage pest watch"],
  "Field Preparation": ["seedbed preparation", "bund and channel check", "residue management"]
};

function recommendationFor(category) {
  const common = [
    "Use this as a field note, not as a final diagnosis.",
    "Compare with local extension guidance before high-risk action.",
    "Record crop, plot, date, and visible severity for review."
  ];
  if (["Disease", "Pest", "Nutrient Deficiency", "Symptom"].includes(category)) {
    return [...common, "Seek expert review if symptoms are spreading or severe."];
  }
  if (["Fertilizer", "Irrigation"].includes(category)) {
    return [...common, "Prefer soil or field-condition based decisions over fixed generic advice."];
  }
  if (["Storage", "Post Harvest"].includes(category)) {
    return [...common, "Keep produce clean, dry where appropriate, and inspect regularly."];
  }
  return common;
}

function riskFor(category) {
  return ["Disease", "Pest", "Fertilizer", "Nutrient Deficiency"].includes(category) ? "High" : "Medium";
}

const knowledgeBaseData = crops.flatMap((crop) =>
  Object.entries(topicsByCategory).flatMap(([category, topics]) =>
    topics.map((topic) => {
      const growthStage = category === "Growth Stage" ? topic.replace(" tracking", "").replace(" note", "").replace(/\b\w/g, (char) => char.toUpperCase()) : "General";
      const symptoms = [topic, "field observation", "crop management concern"];
      const causes = ["Local field condition", "Seasonal pressure", "Management timing"];
      const recommendation = recommendationFor(category);
      const preventiveMeasures = [
        "Monitor the plot regularly.",
        "Keep plot-wise records.",
        "Use reviewed local guidance before field action."
      ];
      const safetyNotes = "Requires manual agronomy review before field use. Avoid exact chemical dosage unless a reviewed source is attached.";
      const keywords = [crop.name.toLowerCase(), category.toLowerCase(), topic.toLowerCase(), ...crop.aliases];
      return {
        crop: crop.name,
        category,
        topic,
        growthStage,
        season: "Region-dependent",
        region: "India - local review required",
        symptoms,
        causes,
        recommendation,
        preventiveMeasures,
        safetyNotes,
        keywords,
        sourceName: "Curated Agriculture Knowledge Base - Requires Manual Review",
        sourceUrl: "",
        sourceType: "Manual",
        reviewed: false,
        confidenceLevel: "Low",
        riskLevel: riskFor(category),
        searchableText: [crop.name, category, topic, growthStage, ...symptoms, ...causes, ...recommendation, ...preventiveMeasures, ...keywords].join(" ")
      };
    })
  )
);

module.exports = knowledgeBaseData;
