const { registerCourier, login } = require('../lib/users');
const { createCourierProfile, updateCourierLocation } = require('../lib/couriers');
const { createOrder } = require('../lib/orders');
const { triggerAssignment } = require('../lib/logistics');
const { assertOrderAssignedToCourier } = require('../lib/assertions');

async function run(adminToken, { SkipScenarioError } = {}) {
  if (!adminToken) {
    throw new Error('Admin token is required to run the scenario');
  }

  const companyId = process.env.SCENARIO_02_COMPANY_ID;
  if (!companyId) {
    if (SkipScenarioError) {
      throw new SkipScenarioError('SCENARIO_02_COMPANY_ID is required to run this scenario');
    }
    throw new Error('SCENARIO_02_COMPANY_ID is required to run this scenario');
  }

  const timestamp = Date.now();
  const courierEmail = `debug.company.employee.${timestamp}@test.local`;
  const courierPassword = `DebugPass1!`;

  console.log('Registering employee courier user...');
  const courierUser = await registerCourier({
    email: courierEmail,
    password: courierPassword,
    firstName: 'Scenario',
    lastName: 'Employee',
    phone: '+77001234567',
  });

  console.log('Logging in employee courier user...');
  const courierAuth = await login(courierEmail, courierPassword);
  const courierToken = courierAuth.accessToken;

  console.log('Creating employee courier profile...');
  const courierProfile = await createCourierProfile(courierToken, {
    userId: courierUser.userId,
    companyId,
    courierType: 'EMPLOYEE',
    employmentStatus: 'ACTIVE',
    transportType: 'BIKE',
    canTakeOrders: true,
    maxActiveOrders: 5,
    notes: 'DEBUG_SCENARIO_02_EMPLOYEE',
  });

  console.log('Updating employee courier location online...');
  await updateCourierLocation(courierToken, {
    latitude: 51.1605,
    longitude: 71.4704,
    isOnline: true,
  });

  console.log('Creating company order...');
  const createOrderResponse = await createOrder(adminToken, {
    items: [
      { itemId: 'item-1', name: 'Company package', quantity: 1, price: 199.99 },
    ],
    serviceType: 'STANDARD',
    parcelSize: 'MEDIUM',
    comment: 'DEBUG_SCENARIO_02_COMPANY_EMPLOYEE',
    companyId,
    pickupAddress: {
      type: 'COMPANY',
      city: 'ASTANA',
      street: 'Company Street',
      house: '10',
      apartment: '1',
      entrance: 'A',
      floor: '1',
      latitude: 51.1600,
      longitude: 71.4700,
    },
    pickupInfo: {
      name: 'Company',
      surname: 'Pickup',
      phone: '+77001234568',
    },
    deliveryAddress: {
      type: 'USER',
      city: 'ASTANA',
      street: 'Residential Street',
      house: '2',
      apartment: '202',
      entrance: 'B',
      floor: '2',
      latitude: 51.1620,
      longitude: 71.4720,
    },
    recipientInfo: {
      name: 'Client',
      surname: 'Recipient',
      phone: '+77001234569',
    },
  });

  const orderId = createOrderResponse?.orderId;
  if (!orderId) {
    throw new Error(`Order creation failed: ${JSON.stringify(createOrderResponse)}`);
  }

  console.log(`Triggering assignment for company order ${orderId}...`);
  const assignmentMap = await triggerAssignment(adminToken, orderId);

  console.log('Verifying assignment result for employee courier...');
  assertOrderAssignedToCourier(assignmentMap, orderId, courierProfile.id);

  console.log('Scenario 02 completed successfully.');
}

module.exports = { run };