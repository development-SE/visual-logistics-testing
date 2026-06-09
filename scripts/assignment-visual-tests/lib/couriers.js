const { post, put, patch } = require('./api');

async function createCourierProfile(token, { userId, companyId = null, transportType = 'BIKE', notes = '', courierType = 'CONTRACTOR', employmentStatus = 'ACTIVE', canTakeOrders = true, maxActiveOrders = 5, schedules = [] }) {
  if (!token) {
    throw new Error('Bearer token is required to create courier profile');
  }
  if (!userId) {
    throw new Error('userId is required to create courier profile');
  }

  const body = {
    userId,
    companyId,
    courierType,
    employmentStatus,
    transportType,
    isVerified: true,
    canTakeOrders,
    maxActiveOrders,
    notes,
    schedules,
  };

  return post('/api/v1/couriers', body, token);
}

async function updateCourierLocation(token, { latitude, longitude, isOnline = true }) {
  if (!token) {
    throw new Error('Bearer token is required to update courier location');
  }
  if (typeof latitude !== 'number' || typeof longitude !== 'number') {
    throw new Error('latitude and longitude must be numbers');
  }

  return put('/api/v1/logistics/couriers/me/location', {
    latitude,
    longitude,
    isOnline,
  }, token);
}

async function setCourierOnline(token, isOnline = true) {
  if (!token) {
    throw new Error('Bearer token is required to update courier online status');
  }

  return patch('/api/v1/logistics/couriers/me/online', { isOnline }, token);
}

module.exports = {
  createCourierProfile,
  updateCourierLocation,
  setCourierOnline,
};