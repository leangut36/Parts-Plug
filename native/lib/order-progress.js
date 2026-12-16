'use strict';

// This is PartsPlug's recorded order state, not a live carrier scan.
const STEPS = Object.freeze([
  { key: 'paid', title: 'Payment confirmed', description: 'The order is recorded and awaiting seller dispatch.' },
  { key: 'shipped', title: 'Handed to carrier', description: 'The seller recorded a carrier and tracking number.' },
  { key: 'delivered', title: 'Delivery confirmed', description: 'Delivery was confirmed in PartsPlug.' }
]);

function orderProgress(status) {
  const currentIndex = STEPS.findIndex(step => step.key === String(status || '').toLowerCase());
  if (currentIndex < 0) {
    return { known: false, currentIndex: -1, current: 'Order status unavailable', steps: STEPS.map((step, index) => ({ ...step, state: 'upcoming' })) };
  }
  return {
    known: true,
    currentIndex,
    current: STEPS[currentIndex].title,
    steps: STEPS.map((step, index) => ({
      ...step,
      state: index < currentIndex ? 'complete' : index === currentIndex ? 'current' : 'upcoming'
    }))
  };
}

module.exports = { orderProgress };
