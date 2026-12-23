function simplifyAnswer(record) {
  if (process.env.ENABLE_AI_SIMPLIFIER !== "true") {
    return null;
  }
  if (!record) {
    return "The knowledge base does not contain enough information.";
  }
  return [`${record.crop}: ${record.topic}`, ...(record.recommendation || [])].join(" ");
}

module.exports = { simplifyAnswer };
