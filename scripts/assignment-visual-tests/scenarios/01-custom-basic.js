const { resetDebugScenarios } = require('../lib/logistics');
const { createContractorAssignmentScenario } = require('../lib/scenarioSetup');

async function run(adminToken) {
  if (!adminToken) {
    throw new Error('Admin token is required to run the scenario');
  }

  console.log('Resetting legacy debug scenario state...');
  await resetDebugScenarios(adminToken);

  console.log('Creating real courier, location, order, and assignment...');
  const result = await createContractorAssignmentScenario(adminToken, {
    scenarioName: '01_CUSTOM_BASIC',
    city: 'ASTANA',
  });

  console.log(`Scenario completed successfully. Order ${result.orderId} assigned to courier ${result.courierProfile.id}.`);
}

module.exports = { run };
