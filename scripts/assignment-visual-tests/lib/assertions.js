function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

function assertOrderAssignedToCourier(assignmentMapSnapshot, orderId, courierId) {
  assert(assignmentMapSnapshot, 'Assignment map snapshot is required');
  assert(orderId, 'orderId is required for assignment assertion');
  assert(courierId, 'courierId is required for assignment assertion');

  const order = Array.isArray(assignmentMapSnapshot.orders)
    ? assignmentMapSnapshot.orders.find((orderItem) => orderItem.orderId === orderId)
    : null;

  assert(order, `Order ${orderId} was not found in assignment map snapshot`);
  assert(order.assignedCourierId, `Order ${orderId} was not assigned to any courier`);
  assert(order.assignedCourierId === courierId,
    `Order ${orderId} was assigned to courier ${order.assignedCourierId} instead of expected courier ${courierId}`);
}

module.exports = {
  assert,
  assertOrderAssignedToCourier,
};