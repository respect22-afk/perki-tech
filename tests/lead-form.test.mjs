import assert from 'node:assert/strict';
import test from 'node:test';
import { initLeadForm } from '../assets/lead-form.mjs';

function field(value = '') {
  return {
    value, listeners: new Map(), attributes: new Map(),
    addEventListener(event, callback) {
      this.listeners.set(event, [...(this.listeners.get(event) || []), callback]);
    },
    setAttribute(key, value) { this.attributes.set(key, value); },
    removeAttribute(key) { this.attributes.delete(key); },
    setCustomValidity() {},
  };
}

test('Недоступный сервер сохраняет поля, повтор использует тот же номер заявки', async t => {
  const globals = {
    location: { href: 'http://localhost:8093/#contact', origin: 'http://localhost:8093', pathname: '/', search: '' },
    document: { referrer: '', dispatchEvent() {} },
    window: {},
  };
  for (const [key, value] of Object.entries(globals)) {
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() => { delete globalThis[key]; });
  }
  const name = field('Тестовый клиент');
  const message = field('Синтетическая заявка');
  const method = field('email');
  const contact = field('visitor@example.test');
  const product = field('service-map');
  const note = field();
  const submit = field();
  const fields = field();
  const bytes = [];
  const lookup = { fieldset: fields, '#form-note': note, '#lead-contact-error': field(),
    '#lead-contact-label': field(), 'button[type="submit"]': submit };
  const form = Object.assign(field(), {
    querySelector: key => lookup[key], elements: { method, contact, product },
    dataset: { endpoint: 'http://localhost:8793/leads', consentVersion: 'test-v1' },
    reset() { name.value = ''; message.value = ''; },
  });
  t.mock.method(globalThis, 'FormData', function formData() {
    return new Map(Object.entries({
      name: name.value, message: message.value, contact: contact.value, method: method.value, product: product.value, consent: 'on',
    }));
  });
  t.mock.method(globalThis, 'fetch', async (_url, request) => {
    const body = JSON.parse(request.body);
    bytes.push(body);
    if (bytes.length === 1) throw new TypeError('Service unreachable');
    return new Response(JSON.stringify({ ok: true, id: body.id, message: 'Спасибо! Ваша заявка принята.' }), { status: 201 });
  });
  initLeadForm(form);
  const send = async () => {
    for (const listener of form.listeners.get('submit')) await listener({ preventDefault() {} });
  };
  await send();
  assert.match(note.textContent, /Сервер не подтвердил отправку/);
  assert.equal(name.value, 'Тестовый клиент');
  assert.equal(message.value, 'Синтетическая заявка');
  assert.equal(submit.textContent, 'Повторить отправку');
  assert.equal(fields.disabled, false);
  await send();
  assert.equal(bytes.length, 2);
  assert.deepEqual(bytes[0], bytes[1]);
  assert.match(note.textContent, /Ваша заявка принята/);
  assert.equal(name.value, '');
});
