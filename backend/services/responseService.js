const { getLocale } = require("./localeService");
const { formatDate } = require("../utils/dateFormatter");
const { localizeCrop, localizeActivity } = require("./entityLabelService");

function fill(template, values = {}) {
  return template.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? "");
}

function response(language, key, values = {}) {
  const locale = getLocale(language);
  // Mongoose documents keep their schema fields on non-enumerable getters, so
  // `{...values}` silently drops crop/growthStage/etc. Normalize to a plain
  // object first (toObject() when available) so every field template-fills.
  const plain = typeof values?.toObject === "function" ? values.toObject() : values;
  // crop/activity are stored canonically in English (see entityLabelService) —
  // translate them into the reply language here, once, so every template
  // (save confirmation, history answer, reminder, etc.) is correctly
  // localized instead of leaking English words into a Hindi/Hinglish sentence.
  const localizedCrop = plain.crop ? localizeCrop(plain.crop, language) : plain.crop;
  const localizedActivity = plain.activity ? localizeActivity(plain.activity, language) : plain.activity;
  return fill(locale[key] || getLocale("en")[key] || key, {
    ...plain,
    crop: localizedCrop,
    activity: localizedActivity,
    date: plain.date ? formatDate(plain.date, language === "hi" ? "hi-IN" : "en-IN") : plain.date
  });
}

module.exports = { response };
