async function run(token, { SkipScenarioError } = {}) {
  if (SkipScenarioError) {
    throw new SkipScenarioError('NOT IMPLEMENTED: express nearest scenario');
  }
  throw new Error('NOT IMPLEMENTED: express nearest scenario');
}

module.exports = { run };