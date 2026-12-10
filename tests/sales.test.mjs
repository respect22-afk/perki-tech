import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mount } from '../assets/labs/sales.js';

class Fixture {
  handlers = new Map();
  nodes = new Map();
  classList = { add() {} };
  html = '';

  set innerHTML(html) {
    this.html = html;
    this.nodes.clear();
  }

  addEventListener(name, callback) { this.handlers.set(name, callback); }
  contains() { return true; }

  querySelector(selector) {
    if (!this.nodes.has(selector)) {
      const callbacks = new Map();
      this.nodes.set(selector, {
        hidden: selector === '.sales-comparison',
        focus() {},
        open: false,
        showModal() { this.open = true; },
        addEventListener(name, callback) { callbacks.set(name, callback); },
        dispatch(name) { callbacks.get(name)({ preventDefault() {} }); },
      });
    }
    return this.nodes.get(selector);
  }

  querySelectorAll(selector) {
    if (selector !== '[data-sales-output]') return [];
    return [...this.html.matchAll(/data-sales-output="([^"]+)"/g)].map(([, key]) => {
      const node = this.querySelector(key);
      node.dataset = { salesOutput: key };
      return node;
    });
  }

  click(dataset) {
    const attributes = new Map();
    const button = { dataset, setAttribute(name, value) { attributes.set(name, value); } };
    this.handlers.get('click')({ target: { closest() { return button; } } });
    return attributes;
  }

  input(name, value) {
    this.handlers.get('input')({ target: { dataset: { salesNumber: name }, value: String(value) } });
  }

  changeOrder(name, value) {
    this.handlers.get('change')({ target: { dataset: { salesOrder: name }, value } });
  }

  output(name) {
    const value = this.querySelector(name).value;
    return (value ?? this.html.match(new RegExp(`data-sales-output="${name}">([^<]+)`))?.[1]).replace(/\s/g, '');
  }

  tab(name) { this.click({ salesTab: name }); }
  transfer() { this.click({ salesTransfer: '' }); }
  orderField(name) { return this.html.match(new RegExp(`value="([^"]*)" data-sales-number="${name}"`))?.[1]; }
}

function sales(variant = 'estimate') {
  const fixture = new Fixture();
  mount(fixture, { variant });
  return fixture;
}

test('calculator enters estimation and resets to estimation even after navigating elsewhere', () => {
  const ui = sales();
  assert.match(ui.html, /data-sales-tab="estimate" aria-pressed="true"/);
  assert.match(ui.html, /Стоимость и экономика работ/);
  assert.match(sales('navigator').html, /data-sales-tab="navigator" aria-pressed="true"/);
  ui.input('price', 80000);
  ui.tab('navigator');
  ui.click({ salesReset: '' });
  assert.match(ui.html, /Введённые данные, расчёты и чек-листы будут сброшены/);
  ui.click({ salesResetConfirm: '' });
  assert.match(ui.html, /data-sales-tab="estimate" aria-pressed="true"/);
  assert.equal(ui.orderField('price'), '86000');
});

test('10 m² at 3 m² per hour preserves exact effort and kopeck costs across handoff', () => {
  const ui = sales();
  ui.input('area', 10);
  ui.input('norm', 3);
  assert.equal(ui.output('hours'), '3,3333333чел.-ч');
  const labor = ui.output('labor');
  const cost = ui.output('cost');
  const profit = ui.output('profit');
  assert.equal(labor, '2066,67₽');
  assert.equal(cost, '24066,67₽');
  ui.transfer();
  assert.doesNotMatch(ui.html, /<dialog/);
  assert.equal(ui.orderField('hours'), String(10 / 3));
  assert.equal(ui.output('labor'), labor);
  assert.equal(ui.output('cost'), cost);
  assert.equal(ui.output('profit'), profit);
  assert.equal(ui.output('gap'), '0₽');
  assert.match(ui.html, /Число смен округляется вверх для графика и не меняет расходы/);
});

test('the 0.005 ₽ half-kopeck boundary and the smallest allowed effort follow the same rules in both modules', () => {
  const ui = sales();
  ui.input('area', 0.1);
  ui.input('norm', 20);
  ui.input('rate', 1);
  ui.input('materials', 0);
  ui.input('logistics', 0);
  assert.equal(ui.output('cost'), '0,01₽');
  ui.transfer();
  assert.equal(ui.output('cost'), '0,01₽');
  assert.equal(ui.output('gap'), '0₽');
  ui.tab('estimate');
  ui.input('norm', 1000000);
  ui.transfer();
  assert.equal(ui.output('hours'), '0,0000001чел.-ч');
  assert.equal(ui.output('gap'), '0₽');
});

test('upper bounds transfer without dropping a ruble from costs or changing the estimate', () => {
  const ui = sales();
  for (const [name, value] of Object.entries({ area: 10000000, norm: 0.1, rate: 1000000, materials: 1, logistics: 0 })) {
    ui.input(name, value);
  }
  assert.equal(ui.output('hours'), '100000000чел.-ч');
  assert.equal(ui.output('cost'), '100000000000001₽');
  ui.transfer();
  assert.equal(ui.output('cost'), '100000000000001₽');
  assert.equal(ui.output('gap'), '0₽');
});

test('repeat transfer supports comparison, cancellation, keep and explicit update without losing date and brigade', () => {
  const ui = sales();
  ui.transfer();
  ui.input('materials', 17000);
  ui.changeOrder('starts', '2027-01-21');
  ui.changeOrder('brigade', 'Бригада В');
  ui.tab('estimate');
  ui.input('price', 90000);
  ui.input('materials', 15500);
  ui.transfer();
  assert.equal(ui.querySelector('[data-sales-dialog]').open, true);
  assert.match(ui.html, /Ручная правка.*?<td>17\s000<\/td><td>15\s500<\/td>/);
  const attributes = ui.click({ salesCompare: '' });
  assert.equal(attributes.get('aria-expanded'), 'true');
  assert.equal(ui.querySelector('.sales-comparison').hidden, false);
  ui.querySelector('[data-sales-dialog]').dispatch('cancel');
  ui.tab('order');
  assert.equal(ui.orderField('materials'), '17000');
  assert.match(ui.html, /86\s000/);
  ui.tab('estimate');
  ui.transfer();
  ui.click({ salesTransferChoice: 'keep' });
  assert.equal(ui.orderField('materials'), '17000');
  assert.match(ui.html, /90\s000/);
  assert.equal(ui.output('gap'), '+1500₽');
  ui.tab('estimate');
  ui.transfer();
  ui.click({ salesTransferChoice: 'replace' });
  assert.equal(ui.orderField('materials'), '15500');
  assert.equal(ui.output('gap'), '0₽');
  assert.match(ui.html, /value="2027-01-21" data-sales-order="starts"/);
  assert.match(ui.html, /<option selected>Бригада В<\/option>/);
});

test('invalid edits hide computed outputs and persist across tabs until corrected', () => {
  const ui = sales();
  for (const [name, invalid] of [['crew', '1.5'], ['price', '-1'], ['materials', ''], ['shift', '0.50000001']]) {
    const original = ui.orderField(name);
    ui.input(name, invalid);
    assert.equal(ui.output('cost'), '—', name);
    const error = ui.querySelector('[data-sales-error]');
    assert.equal(error.hidden, false);
    assert.match(error.textContent, /введите|допустимо|используйте/);
    ui.tab('navigator');
    ui.tab('estimate');
    assert.equal(ui.orderField(name), invalid);
    ui.input(name, original);
    assert.equal(ui.output('cost'), '59200₽');
  }
  ui.input('price', 0);
  assert.equal(ui.output('margin'), '—');
  assert.equal(ui.output('profit'), '-59200₽');
});

test('cancelled reset leaves the commercial draft and plan untouched', () => {
  const ui = sales();
  ui.input('price', 90000);
  ui.transfer();
  ui.click({ salesReset: '' });
  assert.equal(ui.querySelector('[data-sales-dialog]').open, true);
  ui.click({ salesCancel: '' });
  assert.match(ui.html, /data-sales-tab="order" aria-pressed="true"/);
  assert.match(ui.html, /90\s000/);
  ui.tab('estimate');
  assert.equal(ui.orderField('price'), '90000');
});
