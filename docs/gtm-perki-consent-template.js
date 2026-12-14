// Paste into the Code tab of a GTM custom tag template.
const setDefaultConsentState = require('setDefaultConsentState');
const updateConsentState = require('updateConsentState');

const state = {
  analytics_storage: 'denied',
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied',
};

if (data.mode === 'default') {
  setDefaultConsentState(state);
  data.gtmOnSuccess();
} else if (data.mode === 'update') {
  if (data.analyticsStorage === 'granted') state.analytics_storage = 'granted';
  updateConsentState(state);
  data.gtmOnSuccess();
} else {
  data.gtmOnFailure();
}
