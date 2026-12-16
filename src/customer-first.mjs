export { services } from './catalog.mjs';
export const estimateTypes = {
  'crm-reactivation': 'crm',
  'crm-segmentation': 'crm',
  'manager-desk': 'crm',
  'service-map': 'web',
  motivation: 'kpi',
  calculators: 'calc',
};
export const serviceSlug = (type) => ({ calc: 'calculators', kpi: 'motivation' })[type] ?? type;
