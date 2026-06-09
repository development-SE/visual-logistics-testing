async function run(token, { SkipScenarioError } = {}) {
  if (SkipScenarioError) {
    throw new SkipScenarioError('NOT IMPLEMENTED: timeout and reassign scenario');
  }
  throw new Error('NOT IMPLEMENTED: timeout and reassign scenario');
}

module.exports = { run };