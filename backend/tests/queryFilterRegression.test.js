// Client-supplied query strings and bodies must not reach MongoDB as operators.
const test = require("node:test");
const assert = require("node:assert/strict");

const KnowledgeBase = require("../models/KnowledgeBase");
const Farm = require("../models/Farm");
const Plot = require("../models/Plot");
const knowledge = require("../controllers/knowledgeController");
const farms = require("../controllers/farmController");
const plots = require("../controllers/plotController");

const response = () => ({ status() { return this; }, json() { return this; } });
const chain = { sort: async () => [], limit: async () => [] };

async function capture(Model, method, handler, req) {
  const original = Model[method];
  let seen;
  Model[method] = (...args) => {
    seen = args;
    return method === "find" ? chain : Promise.resolve({});
  };
  try {
    await handler(req, response(), (error) => { throw error; });
  } finally {
    Model[method] = original;
  }
  return seen;
}

test("knowledge listing drops operator filters", async () => {
  const [filter] = await capture(KnowledgeBase, "find", knowledge.listKnowledge, {
    query: { crop: "Tomato", $where: "sleep(1)", category: { $regex: "." } }
  });
  assert.deepEqual(filter, { crop: "Tomato" });
});

test("farm and plot listings coerce userId operators to the anonymous scope", async () => {
  for (const [Model, handler] of [[Farm, farms.listFarms], [Plot, plots.listPlots]]) {
    const [filter] = await capture(Model, "find", handler, { query: { userId: { $ne: "x" } } });
    assert.deepEqual(filter, { userId: "" });
  }
});

test("create and update bodies lose operators, _id and object userIds", async () => {
  const body = { plotName: "A", _id: "1", $unset: { notes: 1 }, userId: { $ne: "x" } };
  const [created] = await capture(Farm, "create", farms.createFarm, { body });
  assert.deepEqual(created, { plotName: "A", userId: "" });
  const [, update] = await capture(Plot, "findByIdAndUpdate", plots.updatePlot, { params: { id: "p" }, body });
  assert.deepEqual(update, { plotName: "A", userId: "" });
});

test("the activity timeline is scoped to the requested user", async () => {
  const Activity = require("../models/Activity");
  const activities = require("../controllers/activityController");
  const memoryStore = require("../services/memoryStore");
  memoryStore.add("activities", { userId: "timeline_alice", crop: "Tomato", date: new Date() });
  const read = async (query) => {
    let body;
    await activities.timeline({ query }, { json(value) { body = value; } }, (error) => { throw error; });
    return body.filter((item) => item.userId === "timeline_alice").length;
  };
  assert.equal(Activity.db.readyState, 0);
  assert.equal(await read({ userId: "timeline_alice" }), 1);
  assert.equal(await read({ userId: "timeline_bob" }), 0);
  assert.equal(await read({ userId: { $ne: "x" } }), 0);
});

test("an operator userId narrows list queries instead of removing the scope", () => {
  const { primitiveFilter, safeBody } = require("../utils/userScope");
  assert.deepEqual(primitiveFilter({ userId: { $ne: "x" } }), { userId: "" });
  assert.deepEqual(primitiveFilter({ userId: undefined }), {});
  assert.deepEqual(safeBody({ notes: "n", _id: "1", $set: { userId: "x" } }), { notes: "n" });
});
