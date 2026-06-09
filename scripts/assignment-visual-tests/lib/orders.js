const { post, get } = require('./api');

async function createOrder(token, orderRequest) {
  if (!token) {
    throw new Error('Bearer token is required to create an order');
  }
  if (!orderRequest || typeof orderRequest !== 'object') {
    throw new Error('orderRequest object is required');
  }

  return post('/api/v1/orders', orderRequest, token);
}

async function getOrder(token, orderId) {
  if (!token) {
    throw new Error('Bearer token is required to fetch order');
  }
  if (!orderId) {
    throw new Error('orderId is required to fetch order');
  }

  return get(`/api/v1/orders/${orderId}`, token);
}

module.exports = {
  createOrder,
  getOrder,
};