import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import { products } from '../src/site.mjs';

const read = (file) => readFile(new URL('../' + file, import.meta.url), 'utf8');
const app = await read('assets/app.js');

function createField(value = '') {
  return {
    value,
    textContent: '',
    hidden: true,
    attributes: new Map(),
    listeners: new Map(),
    addEventListener(event, callback) { this.listeners.set(event, callback); },
    setCustomValidity(message) { this.validationMessage = message; },
    setAttribute(name, val) { this.attributes.set(name, val); },
    removeAttribute(name) { this.attributes.delete(name); },
    focus() { this.focused = true; },
  };
}

function simulateForm(search = '') {
  const note = createField();
  note.textContent = 'Деморежим';
  const contact = createField();
  const message = createField();
  const errorNote = createField();
  const submit = { disabled: true };
  const lookup = { '#form-note': note, '#lead-contact': contact, '#lead-contact-error': errorNote, '#lead-message': message, 'button[type="submit"]': submit };
  const form = Object.assign(createField(), { querySelector: key => lookup[key], reset() { throw new Error('Введённые поля были очищены'); } });
  const document = { getElementById: id => id === 'lead-form' ? form : null, querySelector: () => null, querySelectorAll: () => [] };
  const context = vm.createContext({ document, location: { search }, URLSearchParams });
  vm.runInContext(app, context);
  return { note, contact, message, errorNote, submit, form, validContact: vm.runInContext('validContact', context) };
}

test('Контакт: распознаёт типовые телефоны и email, отклоняет текст, неверные адреса и короткие номера', () => {
  const { validContact } = simulateForm();
  for (const input of ['+7 (913) 123-45-67', '8 913 123 45 67', '9131234567', '+49 30 12345678', '+1 (415) 555-2671',
    'person+project@example.org', 'Имя@пример.рф']) assert.equal(validContact(input), true, input);
  for (const input of ['', 'abc', '12-34', '+7 000 000 00 00', '+7913123456', '+7 () 913 123 45 67', '8 (913 1234567',
    'mail@', 'mail@example', 'a..b@example.org', 'a@-example.org', 'a@ex ample.org', 'a@a.c', 'a@b..ru', 'a@b.ru@example.org']) {
    assert.equal(validContact(input), false, input);
  }
});

test('Демоформа: префилл продукта, ручная валидация, сохранение введённого и запрет отправки', () => {
  const { form, note, contact, message, errorNote, submit } = simulateForm('?product=' + encodeURIComponent('Анализ и сегментация CRM'));
  let blocked = 0;
  const attempt = () => form.listeners.get('submit')({ preventDefault() { blocked += 1; } });
  assert.equal(submit.disabled, false);
  assert.match(message.value, /Анализ и сегментация CRM/);
  contact.value = 'abc';
  attempt();
  assert.ok(contact.validationMessage);
  assert.equal(errorNote.hidden, false);
  assert.equal(contact.focused, true);
  assert.equal(note.textContent, 'Деморежим');
  contact.value = 'visitor@example.org';
  contact.listeners.get('input')();
  attempt();
  assert.equal(blocked, 2);
  assert.equal(contact.validationMessage, '');
  assert.equal(errorNote.hidden, true);
  assert.equal(contact.value, 'visitor@example.org');
  assert.match(note.textContent, /отправка отключена/);
});

test('Маршруты: каталог содержит только шесть продуктов, все демо открываются по целевым якорям', async () => {
  const home = await read('index.html');
  assert.equal(products.length, 6);
  assert.equal([...home.matchAll(/data-product-card>/g)].length, 6);
  assert.equal([...home.matchAll(/data-showcase-slide\b/g)].length, 4);
  assert.ok(home.includes('data-calculator'));
  for (const { slug, lab } of products) {
    assert.ok(home.includes(`href="products/${slug}/"`), slug);
    assert.ok(home.includes(`href="products/${slug}/#demo"`), slug);
    const page = await read(`products/${slug}/index.html`);
    const embed = await read(`demos/${slug}/index.html`);
    assert.ok(page.includes('id="demo"'), slug);
    assert.ok(page.includes(`data-lab="${lab}" data-lab-live`), slug);
    assert.ok(embed.includes(`data-lab="${lab}" data-lab-live`), slug);
  }
  assert.ok(!home.includes('products/project-map/'));
});

test('Маршруты: калькулятор стартует в режиме расчёта, а старый адрес доски открывает сервис', async () => {
  for (const route of ['products', 'demos']) {
    const page = await read(`${route}/calculators/index.html`);
    assert.match(page, /data-lab="sales" data-lab-live data-initial="estimate"/);
  }
  const redirect = await read('products/project-map/index.html');
  assert.ok(redirect.includes('url=../service-map/?view=board#demo'));
  const oldEmbed = await read('demos/project-map/index.html');
  assert.match(oldEmbed, /data-lab="service" data-lab-live data-initial="board"/);
});

test('Продуктовые страницы: сразу после описания идёт инструкция и рабочее демо', async () => {
  for (const { slug, demoGuide } of products) {
    const page = await read(`products/${slug}/index.html`);
    const blocks = [...page.matchAll(/<section\b[^>]*\bdata-block="([^"]+)"[^>]*>([\s\S]*?)<\/section>/g)];
    assert.deepEqual(blocks.slice(0, 2).map(([, name]) => name), ['product-intro', 'product-demo'], slug);
    const demo = blocks[1][2];
    const guide = demo.indexOf(demoGuide);
    assert.ok(guide !== -1 && guide < demo.indexOf('data-lab-live'), slug);
    assert.match(demo, /Сбросить демо/);
    assert.equal([...page.matchAll(/\bdata-lab-live\b/g)].length, 1, slug);
    assert.doesNotMatch(page, /Скриншоты интерфейса|data-(?:product-gallery|gallery-shot)|assets\/screens\/|<img\b/, slug);
  }
});
