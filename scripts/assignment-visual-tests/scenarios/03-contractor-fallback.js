async function run(token, { SkipScenarioError } = {}) {
  if (SkipScenarioError) {
    throw new SkipScenarioError('NOT IMPLEMENTED: contractor fallback scenario');
  }
  throw new Error('NOT IMPLEMENTED: contractor fallback scenario');
}

module.exports = { run };