function normalizeText(text = "") {
  return String(text)
    .trim()
    .replace(/[।?!.]+$/g, "")
    .replace(/\s+/g, " ")
    .toLowerCase();
}

module.exports = { normalizeText };
