export const supportedCrops = [
  "Tomato",
  "Potato",
  "Paddy",
  "Wheat",
  "Maize",
  "Onion",
  "Chilli",
  "Okra",
  "Cotton",
  "Sugarcane",
  "Mustard",
  "Soybean",
  "Groundnut",
  "Brinjal",
  "Cabbage",
  "Cauliflower",
  "Banana",
  "Mango",
  "Gram",
  "Pea"
];

const cropAssets = {
  Tomato: { kind: "icon", icon: "T", accent: "#dc2626" },
  Potato: { kind: "icon", icon: "P", accent: "#a16207" },
  Paddy: { kind: "icon", icon: "R", accent: "#65a30d" },
  Wheat: { kind: "icon", icon: "W", accent: "#ca8a04" },
  Maize: { kind: "icon", icon: "M", accent: "#eab308" },
  Onion: { kind: "icon", icon: "O", accent: "#9333ea" },
  Chilli: { kind: "icon", icon: "C", accent: "#b91c1c" },
  Okra: { kind: "icon", icon: "Ok", accent: "#15803d" },
  Cotton: { kind: "icon", icon: "Co", accent: "#64748b" },
  Sugarcane: { kind: "icon", icon: "S", accent: "#16a34a" },
  Mustard: { kind: "icon", icon: "Mu", accent: "#d97706" },
  Soybean: { kind: "icon", icon: "So", accent: "#4d7c0f" },
  Groundnut: { kind: "icon", icon: "G", accent: "#92400e" },
  Brinjal: { kind: "icon", icon: "B", accent: "#7e22ce" },
  Cabbage: { kind: "icon", icon: "Cb", accent: "#22c55e" },
  Cauliflower: { kind: "icon", icon: "Cf", accent: "#84cc16" },
  Banana: { kind: "icon", icon: "Ba", accent: "#eab308" },
  Mango: { kind: "icon", icon: "Ma", accent: "#f59e0b" },
  Gram: { kind: "icon", icon: "Gr", accent: "#b45309" },
  Pea: { kind: "icon", icon: "Pe", accent: "#16a34a" }
};

export function getCropAsset(crop = "") {
  return cropAssets[crop] || { kind: "icon", icon: "F", accent: "#0f5f2f" };
}

export function validateCropAssets() {
  return supportedCrops.every((crop) => {
    const asset = cropAssets[crop];
    return Boolean(asset);
  });
}
