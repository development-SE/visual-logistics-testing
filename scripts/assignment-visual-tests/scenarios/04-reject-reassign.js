async function run(token, { SkipScenarioError } = {}) {
  if (SkipScenarioError) {
    throw new SkipScenarioError('NOT IMPLEMENTED: reject and reassign scenario');
  }
  throw new Error('NOT IMPLEMENTED: reject and reassign scenario');
}

module.exports = { run };