const { post, delete: del, get } = require('./api');

async function resetDebugScenarios(token) {
  if (!token) {
    throw new Error('Bearer token is required to reset debug scenarios');
  }
  return del('/api/v1/logistics/debug/scenarios/current', token);
}

async function triggerAssignment(token, orderId) {
  if (!token) {
    throw new Error('Bearer token is required to trigger assignment');
  }
  if (!orderId) {
    throw new Error('orderId is required to trigger assignment');
  }

  return post(`/api/v1/logistics/debug/assign/${orderId}`, null, token);
}

async function startSimulation(token, request) {
  if (!token) {
    throw new Error('Bearer token is required to start simulation');
  }
  return post('/api/v1/logistics/debug/simulation/start', request, token);
}

async function stepSimulation(token) {
  if (!token) {
    throw new Error('Bearer token is required to step simulation');
  }
  return post('/api/v1/logistics/debug/simulation/step', null, token);
}

async function stopSimulation(token) {
  if (!token) {
    throw new Error('Bearer token is required to stop simulation');
  }
  return post('/api/v1/logistics/debug/simulation/stop', null, token);
}

async function getSimulationStatus(token) {
  if (!token) {
    throw new Error('Bearer token is required to fetch simulation status');
  }
  return get('/api/v1/logistics/debug/simulation/status', token);
}

async function verifyDeliveryCode(token, assignmentId, confirmationCode) {
  if (!token) {
    throw new Error('Bearer token is required to verify delivery code');
  }
  if (!assignmentId) {
    throw new Error('assignmentId is required to verify delivery code');
  }
  if (!confirmationCode) {
    throw new Error('confirmationCode is required to verify delivery code');
  }
  return post(`/api/v1/logistics/assignments/${assignmentId}/verify-delivery-code`, { confirmationCode }, token);
}

async function getAssignmentMapSnapshot(token, options = {}) {
  if (!token) {
    throw new Error('Bearer token is required to fetch assignment map snapshot');
  }

  const query = [];
  if (options.orderId) query.push(`orderId=${encodeURIComponent(options.orderId)}`);
  if (options.scenario) query.push(`scenario=${encodeURIComponent(options.scenario)}`);
  if (options.cityScope) query.push(`cityScope=${encodeURIComponent(options.cityScope)}`);
  if (options.customMinLat != null) query.push(`customMinLat=${options.customMinLat}`);
  if (options.customMinLng != null) query.push(`customMinLng=${options.customMinLng}`);
  if (options.customMaxLat != null) query.push(`customMaxLat=${options.customMaxLat}`);
  if (options.customMaxLng != null) query.push(`customMaxLng=${options.customMaxLng}`);
  if (options.maxCouriers != null) query.push(`maxCouriers=${options.maxCouriers}`);
  if (options.maxRoutes != null) query.push(`maxRoutes=${options.maxRoutes}`);
  if (options.maxAssignments != null) query.push(`maxAssignments=${options.maxAssignments}`);

  const path = `/api/v1/logistics/debug/assignment-map${query.length ? `?${query.join('&')}` : ''}`;
  return get(path, token);
}

module.exports = {
  resetDebugScenarios,
  triggerAssignment,
  getAssignmentMapSnapshot,
  startSimulation,
  stepSimulation,
  stopSimulation,
  getSimulationStatus,
  verifyDeliveryCode,
};
