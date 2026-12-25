'use strict';

const requirements = [
  { key: 'shopName', label: 'Shop name', complete: seller => typeof seller?.displayName === 'string' && seller.displayName.trim().length >= 2 },
  { key: 'description', label: 'Shop description', complete: seller => typeof seller?.bio === 'string' && seller.bio.trim().length >= 20 && seller.bio.trim().length <= 500 },
  { key: 'specialty', label: 'Parts specialty', complete: seller => typeof seller?.specialty === 'string' && seller.specialty.trim().length >= 2 && seller.specialty.trim().length <= 80 },
  { key: 'fulfillment', label: 'Fulfillment method', complete: seller => ['shipping', 'pickup', 'both'].includes(seller?.fulfillmentMethod) },
  { key: 'handlingTime', label: 'Handling time', complete: seller => Number.isInteger(seller?.handlingDays) && seller.handlingDays >= 1 && seller.handlingDays <= 14 },
  { key: 'avatar', label: 'Shop photo', complete: seller => typeof seller?.avatarPath === 'string' && seller.avatarPath.trim().length > 0 }
];

// A descriptive completeness indicator, never a verification, safety, or quality badge.
function sellerProfileCompleteness(seller) {
  const steps = requirements.map(step => ({ key: step.key, label: step.label, complete: Boolean(step.complete(seller)) }));
  const completed = steps.filter(step => step.complete).length;
  const nextStep = steps.find(step => !step.complete) || null;
  return {
    completed,
    total: steps.length,
    percent: Math.round(completed / steps.length * 100),
    complete: completed === steps.length,
    nextStep,
    label: `Profile details ${completed}/${steps.length}`
  };
}

module.exports = { sellerProfileCompleteness };
