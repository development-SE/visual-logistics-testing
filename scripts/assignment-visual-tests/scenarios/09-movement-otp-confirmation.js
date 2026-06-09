const { getAssignmentMapSnapshot, getSimulationStatus, startSimulation, stepSimulation, stopSimulation, verifyDeliveryCode } = require('../lib/logistics');
const { createContractorAssignmentScenario } = require('../lib/scenarioSetup');

function parseIds(raw) {
  return (raw || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
}

async function run(token, context = {}) {
  const routeIdsOverride = parseIds(process.env.SCENARIO_09_ROUTE_IDS);
  const courierIdsOverride = parseIds(process.env.SCENARIO_09_COURIER_IDS);
  const assignmentIdsOverride = parseIds(process.env.SCENARIO_09_ASSIGNMENT_IDS);
  const deliveryAssignmentId = process.env.SCENARIO_09_DELIVERY_ASSIGNMENT_ID;
  const otp = process.env.SCENARIO_09_DELIVERY_OTP;
  const scenarioName = process.env.SCENARIO_09_NAME || '09_MOVEMENT_OTP_CONFIRMATION';

  const setup = await createContractorAssignmentScenario(token, {
    scenarioName,
    city: 'ASTANA',
  });

  const routeIds = routeIdsOverride.length ? routeIdsOverride : setup.route?.routeId ? [setup.route.routeId] : [];
  const courierIds = courierIdsOverride.length ? courierIdsOverride : [setup.courierProfile.id];
  const assignmentIds = assignmentIdsOverride.length
    ? assignmentIdsOverride
    : setup.assignment?.assignmentId
      ? [setup.assignment.assignmentId]
      : setup.assignedOrder?.activeAssignmentId
        ? [setup.assignedOrder.activeAssignmentId]
        : [];

  if (!routeIds.length && !courierIds.length && !assignmentIds.length) {
    throw new Error('Scenario 09 could not discover a route, courier, or assignment target for simulation.');
  }

  const before = await getAssignmentMapSnapshot(token, { orderId: setup.orderId, cityScope: 'ASTANA' });
  const firstCourier = before.couriers?.find((courier) => courier.courierId === setup.courierProfile.id);

  try {
    const started = await startSimulation(token, {
      courierIds,
      assignmentIds,
      routeIds,
      scenarioName,
      allowAllActiveRoutes: false,
    });

    if (!started.running) {
      throw new Error(`Simulation did not start: ${started.blockedReason || started.progressState}`);
    }

    const totalSteps = Number(process.env.SCENARIO_09_STEPS || 5);
    let status = started;
    for (let i = 0; i < totalSteps; i += 1) {
      status = await stepSimulation(token);
      if (status.waitingForOtp) break;
    }

    const after = await getAssignmentMapSnapshot(token, { orderId: setup.orderId, cityScope: 'ASTANA' });
    if (firstCourier) {
      const movedCourier = after.couriers?.find((courier) => courier.courierId === firstCourier.courierId);
      if (movedCourier && movedCourier.lat === firstCourier.lat && movedCourier.lng === firstCourier.lng) {
        throw new Error(`Courier ${firstCourier.courierId} did not move after simulation steps`);
      }
    }

    status = await getSimulationStatus(token);

    if (status.waitingForOtp && status.canConfirmDelivery) {
      if (!otp) {
        throw new Error(
          'Simulation reached OTP confirmation, but SCENARIO_09_DELIVERY_OTP is not set. ' +
          'Submit the real OTP through the delivery confirmation endpoint or rerun with the env value.',
        );
      }
      await verifyDeliveryCode(token, deliveryAssignmentId || status.currentAssignmentId, otp);
    } else if (status.otpRequired && context.SkipScenarioError) {
      throw new context.SkipScenarioError(
        'Scenario 09 reached an OTP-required state without a confirmable delivery step in the current backend session.',
      );
    }
  } finally {
    await stopSimulation(token).catch(() => undefined);
  }
}

module.exports = { run };
