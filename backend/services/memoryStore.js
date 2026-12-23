const store = {
  farms: [],
  plots: [],
  cropCycles: [],
  activities: [],
  reminders: [],
  voiceLogs: [],
  mlPredictions: [],
  feedback: []
};

// Monotonic per-collection counters. IDs must never be derived from the array
// length: resetUser()/removeWhere() shrink the array, which would otherwise
// hand out an ID that another user's live record already owns.
const counters = Object.fromEntries(Object.keys(store).map((name) => [name, 0]));

function add(collection, payload) {
  counters[collection] += 1;
  const record = {
    _id: `memory_${collection}_${counters[collection]}`,
    ...payload,
    createdAt: new Date(),
    updatedAt: new Date()
  };
  store[collection].push(record);
  return record;
}

function list(collection) {
  return [...store[collection]];
}

// `ownerUserId` (optional): when given, only the owner's record is updated.
// `_id` and `userId` can never be rewritten through a patch, so a request body
// cannot hand a record to another user.
function update(collection, id, patch, ownerUserId) {
  const record = store[collection].find((item) => item._id === id);
  if (!record) return null;
  if (typeof ownerUserId === "string" && record.userId !== ownerUserId) return null;
  const { _id, userId, ...safePatch } = patch || {};
  Object.assign(record, safePatch, { updatedAt: new Date() });
  return record;
}

function removeWhere(collection, predicate) {
  const before = store[collection].length;
  store[collection] = store[collection].filter((item) => !predicate(item));
  return before - store[collection].length;
}

function resetUser(userId) {
  if (!userId) return {};
  const userCollections = ["farms", "plots", "cropCycles", "activities", "reminders", "voiceLogs", "feedback"];
  return Object.fromEntries(userCollections.map((collection) => [collection, removeWhere(collection, (item) => item.userId === userId)]));
}

module.exports = { add, list, update, removeWhere, resetUser };
