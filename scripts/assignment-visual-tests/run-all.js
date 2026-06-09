require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { loginAsAdmin } = require('./lib/auth');

class SkipScenarioError extends Error {
  constructor(reason) {
    super(reason);
    this.name = 'SkipScenarioError';
  }
}

async function run() {
  console.log('Starting assignment visual tests...');
  const token = await loginAsAdmin();
  if (!token) {
    console.error('Failed to login. Please check credentials in .env');
    return;
  }

  const scenariosDir = path.join(__dirname, 'scenarios');
  const files = fs.readdirSync(scenariosDir).filter(f => f.endsWith('.js')).sort();

  let passed = 0;
  let skipped = 0;
  let failed = 0;

  for (const file of files) {
    const scenario = require(path.join(scenariosDir, file));
    try {
      console.log(`\nRunning scenario: ${file}`);
      const result = await scenario.run(token, { SkipScenarioError });
      if (result && result.skipped) {
        console.log(`SKIPPED ${file.replace('.js', '')}: ${result.reason}`);
        skipped++;
      } else {
        console.log(`PASS ${file.replace('.js', '')}`);
        passed++;
      }
    } catch (e) {
      if (e.name === 'SkipScenarioError') {
        console.log(`SKIPPED ${file.replace('.js', '')}: ${e.message}`);
        skipped++;
      } else {
        console.error(`FAIL ${file.replace('.js', '')}:`, e.message);
        failed++;
      }
    }
  }

  console.log(`\nResults: ${passed} passed, ${skipped} skipped, ${failed} failed.`);
  console.log('Open visualizer: http://localhost:5173?scenario=all');
}

run();
