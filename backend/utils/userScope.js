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
    // An odd userId must narrow the query to the anonymous scope, never widen it by vanishing.
    if (key === "userId" && value !== undefined) {
      out.userId = scopedUserId(value);
      continue;
    }
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

// Request bodies are client-controlled: drop Mongo operators and _id, keep userId a plain string.
function safeBody(body = {}) {
  const out = Object.fromEntries(Object.entries(body || {}).filter(([key]) => !key.startsWith("$") && key !== "_id"));
  if ("userId" in out) out.userId = scopedUserId(out.userId);
  return out;
}

module.exports = { scopedUserId, primitiveFilter, safeBody };
