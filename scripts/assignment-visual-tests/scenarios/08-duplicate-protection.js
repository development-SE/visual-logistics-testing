async function run(token, { SkipScenarioError } = {}) {
  if (SkipScenarioError) {
    throw new SkipScenarioError('NOT IMPLEMENTED: duplicate protection scenario');
  }
  throw new Error('NOT IMPLEMENTED: duplicate protection scenario');
}

module.exports = { run };