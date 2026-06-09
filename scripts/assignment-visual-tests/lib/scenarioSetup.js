const { assert, assertOrderAssignedToCourier } = require('./assertions');
const { createCourierProfile, updateCourierLocation } = require('./couriers');
const { createOrder } = require('./orders');
const { registerCourier } = require('./users');
const { triggerAssignment } = require('./logistics');

function buildDebugTag(name) {
  const normalized = String(name || 'SCENARIO')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return `DEBUG_SCENARIO_${normalized}_${Date.now()}`;
}

async function createContractorAssignmentScenario(adminToken, options = {}) {
  assert(adminToken, 'Admin token is required');

  const scenarioName = options.scenarioName || 'CUSTOM_BASIC';
  const tag = buildDebugTag(scenarioName);
  const courierEmail = `${tag.toLowerCase()}@test.local`;
  const courierPassword = options.courierPassword || 'DebugPass1!';

  const courierUser = await registerCourier({
    email: courierEmail,
    password: courierPassword,
    firstName: options.firstName || 'DEBUG_SCENARIO',
    lastName: options.lastName || scenarioName,
    phone: options.phone || '+77009990001',
  });

  const courierProfile = await createCourierProfile(courierUser.token, {
    userId: courierUser.userId,
    courierType: options.courierType || 'CONTRACTOR',
    employmentStatus: 'ACTIVE',
    transportType: options.transportType || 'BIKE',
    canTakeOrders: true,
    maxActiveOrders: options.maxActiveOrders || 5,
    notes: tag,
    schedules: options.schedules || [],
  });

  const pickupLat = options.pickupLat ?? 51.1600;
  const pickupLng = options.pickupLng ?? 71.4700;
  const deliveryLat = options.deliveryLat ?? 51.1620;
  const deliveryLng = options.deliveryLng ?? 71.4720;

  await updateCourierLocation(courierUser.token, {
    latitude: options.courierLat ?? 51.1605,
    longitude: options.courierLng ?? 71.4704,
    isOnline: true,
  });

  const orderResponse = await createOrder(adminToken, {
    items: options.items || [{ itemId: 'item-1', name: 'Debug Package', quantity: 1, price: 129.99 }],
    serviceType: options.serviceType || 'STANDARD',
    parcelSize: options.parcelSize || 'MEDIUM',
    comment: tag,
    pickupAddress: {
      type: 'USER',
      city: options.city || 'ASTANA',
      street: `${tag}_PICKUP`,
      house: '1',
      apartment: '101',
      entrance: 'A',
      floor: '1',
      latitude: pickupLat,
      longitude: pickupLng,
    },
    pickupInfo: {
      name: 'Debug',
      surname: 'Pickup',
      phone: options.pickupPhone || '+77009990002',
    },
    deliveryAddress: {
      type: 'USER',
      city: options.city || 'ASTANA',
      street: `${tag}_DELIVERY`,
      house: '2',
      apartment: '202',
      entrance: 'B',
      floor: '2',
      latitude: deliveryLat,
      longitude: deliveryLng,
    },
    recipientInfo: {
      name: 'Debug',
      surname: 'Recipient',
      phone: options.deliveryPhone || '+77009990003',
    },
  });

  const orderId = orderResponse?.orderId;
  assert(orderId, `Order creation failed: ${JSON.stringify(orderResponse)}`);

  const assignmentMap = await triggerAssignment(adminToken, orderId);
  assertOrderAssignedToCourier(assignmentMap, orderId, courierProfile.id);

  const assignedOrder = assignmentMap.orders.find((order) => order.orderId === orderId);
  const assignment =
    assignmentMap.assignments.find((item) => item.orderId === orderId) ||
    assignmentMap.assignments.find((item) => item.assignmentId === assignedOrder?.activeAssignmentId);

  return {
    tag,
    courierUser,
    courierProfile,
    orderId,
    orderResponse,
    assignmentMap,
    assignedOrder,
    assignment,
    route: assignmentMap.routes.find((route) => route.courierId === courierProfile.id),
  };
}

module.exports = {
  createContractorAssignmentScenario,
};
