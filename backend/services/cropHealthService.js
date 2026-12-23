const { createActivityLog } = require("./activityService");

async function saveHealthObservation({ text, language, entities, userId = "" }) {
  const observationEntities = {
    ...entities,
    activity: entities.pest ? "Pest Observation" : "Disease Observation"
  };
  return createActivityLog({ text, language, entities: observationEntities, userId, source: "voice" });
}

module.exports = { saveHealthObservation };
