import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const source = await readFile(new URL('../docs/gtm-perki-consent-template.js', import.meta.url), 'utf8');
const template = new vm.Script(source);
const denied = {
  analytics_storage: 'denied', ad_storage: 'denied',
  ad_user_data: 'denied', ad_personalization: 'denied',
};

function runTemplate(fields) {
  const calls = [];
  const api = {
    setDefaultConsentState: state => calls.push(['default', { ...state }]),
    updateConsentState: state => calls.push(['update', { ...state }]),
  };
  template.runInNewContext({
    require: name => api[name],
    data: { ...fields, gtmOnSuccess: () => calls.push('success'), gtmOnFailure: () => calls.push('failure') },
  });
  return calls;
}

test('GTM: до выбора посетителя все четыре типа согласия отклонены', () => {
  assert.deepEqual(runTemplate({ mode: 'default', analyticsStorage: 'granted' }), [['default', denied], 'success']);
});

test('GTM: согласие включает только аналитику, а отзыв и неизвестное значение отклоняют её', () => {
  assert.deepEqual(runTemplate({ mode: 'update', analyticsStorage: 'granted' }),
    [['update', { ...denied, analytics_storage: 'granted' }], 'success']);
  for (const value of ['denied', undefined, true]) {
    assert.deepEqual(runTemplate({ mode: 'update', analyticsStorage: value }), [['update', denied], 'success']);
  }
  assert.deepEqual(runTemplate({ mode: 'unknown' }), ['failure']);
});
