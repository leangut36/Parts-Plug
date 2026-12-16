'use strict';

// This is PartsPlug's recorded order state, not a live carrier scan.
const STEPS = Object.freeze([
  { key: 'paid', title: 'Payment confirmed', description: 'The order is recorded and awaiting seller dispatch.' },
  { key: 'shipped', title: 'Handed to carrier', description: 'The seller recorded a carrier and tracking number.' },
  { key: 'delivered', title: 'Delivery confirmed', description: 'Delivery was confirmed in PartsPlug.' }
]);

const TERMINAL = Object.freeze({
  cancelled: 'Order cancelled',
  refunded: 'Test refund recorded'
});

function orderProgress(status) {
  const key = String(status || '').toLowerCase();
  const currentIndex = STEPS.findIndex(step => step.key === key);
  if (currentIndex < 0) {
    const terminalTitle = TERMINAL[key];
    return {
      known: Boolean(terminalTitle),
      terminal: Boolean(terminalTitle),
      currentIndex: -1,
      current: terminalTitle || 'Order status unavailable',
      steps: STEPS.map(step => ({ ...step, state: terminalTitle ? 'stopped' : 'upcoming' }))
    };
  }
  return {
    known: true,
    terminal: false,
    currentIndex,
    current: STEPS[currentIndex].title,
    steps: STEPS.map((step, index) => ({
      ...step,
      state: index < currentIndex ? 'complete' : index === currentIndex ? 'current' : 'upcoming'
    }))
  };
}

module.exports = { orderProgress };
