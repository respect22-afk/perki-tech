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
    focus() { this.focused = true; },
  };
}

function fixture(t, { isSecureContext = true, ...values } = {}) {
  const globals = {
    location: { href: 'http://localhost:8093/#contact', origin: 'http://localhost:8093', pathname: '/', search: '' },
    document: { dispatchEvent() {} },
    window: { isSecureContext },
  };
  for (const [key, value] of Object.entries(globals)) {
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() => { delete globalThis[key]; });
  }
  const data = { name: 'Тестовый клиент', company: '', phone: '', email: 'visitor@example.test',
    product: 'service-map', message: 'Синтетическая заявка', website: '', consent: 'on', ...values };
  const elements = Object.fromEntries(Object.entries(data).map(([name, value]) => [name, field(value)]));
  const note = field();
  const submit = Object.assign(field(), { disabled: true });
  const fields = Object.assign(field(), { disabled: true });
  const lookup = { fieldset: fields, '#form-note': note, 'button[type="submit"]': submit };
  for (const key of ['name', 'phone', 'email', 'message', 'consent']) lookup[`#lead-${key}-error`] = field();
  const form = Object.assign(field(), {
    querySelector: key => lookup[key], elements,
    dataset: { endpoint: 'http://localhost:8793/leads', consentVersion: 'test-v1' },
    reset() { for (const input of Object.values(elements)) input.value = ''; },
  });
  t.mock.method(globalThis, 'FormData', function formData() {
    return new Map(Object.entries(elements).flatMap(([key, input]) => key === 'consent' && !input.value ? [] : [[key, input.value]]));
  });
  initLeadForm(form);
  const send = async () => {
    for (const listener of form.listeners.get('submit')) await listener({ preventDefault() {} });
  };
  return { elements, note, submit, fields, send, lookup };
}

test('Сетевой сбой и неподтверждённое сообщение сохраняют данные и идентификатор заявки', async t => {
  const { elements, note, submit, fields, send } = fixture(t);
  const bytes = [];
  t.mock.method(globalThis, 'fetch', async (_url, request) => {
    const body = JSON.parse(request.body);
    bytes.push(body);
    if (bytes.length === 1) throw new TypeError('Service unreachable');
    const id = bytes.length === 2 ? 'другая заявка' : body.id;
    return new Response(JSON.stringify({ ok: true, id,
      message: 'Спасибо! Ваша заявка получена. Ответим в течение 30 минут.' }), { status: 201 });
  });
  await send();
  assert.match(note.textContent, /Сервер не подтвердил отправку/);
  assert.equal(elements.name.value, 'Тестовый клиент');
  assert.equal(elements.message.value, 'Синтетическая заявка');
  assert.equal(submit.textContent, 'Повторить отправку');
  assert.equal(fields.disabled, false);
  await send();
  assert.match(note.textContent, /Не удалось подтвердить отправку/);
  assert.equal(elements.email.value, 'visitor@example.test');
  await send();
  assert.equal(bytes.length, 3);
  assert.deepEqual(bytes[0], bytes[1]);
  assert.deepEqual(bytes[0], bytes[2]);
  assert.equal(bytes[0].email, 'visitor@example.test');
  assert.equal(bytes[0].phone, '');
  assert.ok(!('utm' in bytes[0]) && !('source' in bytes[0]));
  assert.equal(note.textContent, 'Спасибо! Ваша заявка получена. Ответим в течение 30 минут.');
  assert.equal(elements.name.value, '');
  assert.equal(elements.product.value, 'service-map');
  assert.equal(elements.consent.value, '');
});

test('Пустые или неверные контакты, пробелы в описании и отсутствие согласия блокируют запрос', async t => {
  const { elements, send, lookup, note } = fixture(t, { email: '', message: ' ', consent: '' });
  const fetch = t.mock.method(globalThis, 'fetch', async () => {});
  await send();
  assert.equal(fetch.mock.callCount(), 0);
  assert.match(lookup['#lead-phone-error'].textContent, /телефон или электронную почту/);
  assert.equal(elements.phone.focused, true);
  assert.match(lookup['#lead-message-error'].textContent, /Опишите задачу/);
  assert.match(lookup['#lead-consent-error'].textContent, /Подтвердите согласие/);
  elements.phone.value = '+7 (913) 123-45-67';
  elements.email.value = 'не адрес';
  await send();
  assert.equal(fetch.mock.callCount(), 0);
  assert.match(lookup['#lead-email-error'].textContent, /корректный адрес/);
  assert.equal(note.textContent, '');
});

test('Форма в публичном HTTP-контексте остаётся закрытой', async t => {
  const { fields, submit, send, note } = fixture(t, { isSecureContext: false });
  const fetch = t.mock.method(globalThis, 'fetch', async () => {});
  await send();
  assert.equal(fields.disabled, true);
  assert.equal(submit.disabled, true);
  assert.equal(fetch.mock.callCount(), 0);
  assert.match(note.textContent, /HTTPS/);
});
