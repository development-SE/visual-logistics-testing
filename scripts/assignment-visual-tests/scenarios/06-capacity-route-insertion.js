async function run(token, { SkipScenarioError } = {}) {
  if (SkipScenarioError) {
    throw new SkipScenarioError('NOT IMPLEMENTED: capacity route insertion scenario');
  }
  throw new Error('NOT IMPLEMENTED: capacity route insertion scenario');
}

module.exports = { run };