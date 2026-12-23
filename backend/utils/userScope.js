// Helpers that keep per-user scoping strict.
//
// `userId` is client-supplied (the dev backend has no authentication), and
// Express parses `?userId[$ne]=x` / JSON `{"userId":{"$ne":"x"}}` into objects.
// If such a value reaches a MongoDB filter it is interpreted as an operator and
// matches other users' records. These helpers coerce scoping values to plain
// strings so that "no/odd userId" means "the anonymous scope" ("") instead of
// "everyone".

function scopedUserId(value) {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

// Keeps only primitive (string/number/boolean) filter values so request
// query objects cannot smuggle Mongo operators ({ $ne: ... }, { $regex: ... }).
function primitiveFilter(query = {}) {
  const out = {};
  for (const [key, value] of Object.entries(query || {})) {
    if (key.startsWith("$")) continue;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

module.exports = { scopedUserId, primitiveFilter };
