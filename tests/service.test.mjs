import assert from 'node:assert/strict';
import test from 'node:test';
import {
  boardMonth, boardOffset, cleanProject, initialView, matchingMonth, matchingYear,
  mount, movePeriod, readImport,
} from '../assets/labs/service.js';

const sampleProject = {
  id: 'SRV-08', company: 'Проект «Каскад»', title: 'Выставочный павильон',
  city: 'krasnoyarsk', work: 'Уборка после мероприятия',
  start: '2027-12-30', end: '2028-01-03', status: 'scheduled', amount: 95000, cost: 58000,
};

function importJSON(projects) {
  return JSON.stringify({ format: 'perki-service-demo', version: 1, projects });
}

class Fixture {
  constructor(dataset = {}) {
    this.dataset = dataset;
    this.value = '';
    this.attributes = new Map();
    this.events = new Map();
    this.isConnected = true;
  }

  setAttribute(name, value) { this.attributes.set(name, value); }
  addEventListener(name, handler, options) { this.events.set(name, { handler, once: options?.once }); }
  async fire(name, event = {}) {
    const binding = this.events.get(name);
    if (binding?.once) this.events.delete(name);
    return binding?.handler({ target: this, preventDefault() {}, ...event });
  }
  focus() { this.focused = true; }
  closest(selector) { return selector === 'label' ? this : null; }
}

class DialogFixture extends Fixture {
  set innerHTML(markup) {
    this.markup = markup;
    const kind = /data-service-form="(edit|move)"/.exec(markup)?.[1];
    this.form = kind ? new Fixture({ serviceForm: kind }) : undefined;
    if (this.form) {
      this.form.fields = {};
      this.form.querySelector = () => this.error;
      this.error = {};
    }
  }
  querySelector() { return this.form; }
  showModal() { this.open = true; }
  close(value = this.returnValue) { this.open = false; this.returnValue = value; return this.fire('close'); }
}

class WorkspaceFixture extends Fixture {
  set innerHTML(markup) {
    this.markup = markup;
    this.track = markup.includes('service-board__track') ? new Fixture() : null;
    this.mapList = this.track ? null : new Fixture();
    if (this.track) {
      this.track.clientWidth = 940;
      this.track.scrollWidth = 3450;
      this.track.scrollLeft = 0;
      this.track.matches = (selector) => selector === '.service-board__track';
      this.month = new Fixture({ serviceField: 'jump-month' });
    } else {
      this.mapList.scrollTop = 0;
      this.month = null;
    }
  }
  querySelector(selector) {
    if (selector === '.service-board__track') return this.track;
    if (selector === '.service-map-view__cards') return this.mapList;
    if (selector.includes('jump-month')) return this.month;
    return null;
  }
  contains() { return true; }
}

function makeService(t, variant) {
  t.mock.method(globalThis, 'FormData', function MockFormData(form) {
    return new Map(Object.entries(form.fields));
  });
  const app = new Fixture();
  const content = new WorkspaceFixture();
  const metrics = new Fixture();
  const year = new Fixture();
  const editor = new DialogFixture();
  const confirm = new DialogFixture();
  const search = new Fixture();
  const status = new Fixture();
  const mapMonth = new Fixture();
  const file = new Fixture();
  const announcement = new Fixture();
  const mapTab = new Fixture({ view: 'map' });
  const boardTab = new Fixture({ view: 'board' });
  const control = new Fixture();
  const targets = {
    '.service-metrics': metrics, '.service-view': content, '.service-year__value': year,
    '.service-dialog': editor, '.service-confirmation': confirm, '.service-announcement': announcement,
    '[data-service-field="search"]': search, '[data-service-field="month"]': mapMonth,
    '[data-service-field="status"]': status, '[data-service-field="import"]': file,
    '[data-service-action="import"]': control,
    '[data-service-action="view"][data-view="map"]': mapTab,
    '[data-service-action="view"][data-view="board"]': boardTab,
  };
  app.querySelector = (selector) => targets[selector];
  app.querySelectorAll = (selector) => selector === '[data-service-action="view"]' ? [mapTab, boardTab] : [];
  mount({
    classList: { add() {}, toggle() {} }, toggleAttribute() {}, querySelector: () => app,
  }, { variant });

  function click(action, dataset) {
    const button = new Fixture({ serviceAction: action, ...dataset });
    button.closest = (selector) => selector === '[data-service-action]' ? button : null;
    return app.fire('click', { target: button });
  }

  async function jump(value) {
    content.month.value = String(value);
    await content.fire('change', { target: content.month });
  }

  async function selectCity(id) {
    const pin = new Fixture({ city: id });
    pin.closest = (selector) => selector === 'button[data-city]' ? pin : null;
    await app.fire('click', { target: pin });
  }

  return {
    app, content, metrics, year, editor, confirm, search, status, mapMonth, file, announcement, mapTab, boardTab,
    click, jump, selectCity,
  };
}

test('board deep link and normal entry select the corresponding views', () => {
  assert.equal(initialView('board', false), 'board');
  assert.equal(initialView(undefined, false), 'map');
  assert.equal(initialView(undefined, true), 'board');
  assert.equal(initialView('map', true), 'map');
});

test('all months have a unique scroll position including the December edge', () => {
  for (const limit of [100, 2039, 2510, 8080]) {
    const offsets = Array.from({ length: 12 }, (_, index) => boardOffset(index, limit));
    assert.equal(new Set(offsets).size, 12);
    assert.equal(offsets[11], limit);
    offsets.forEach((offset, index) => assert.equal(boardMonth(Math.round(offset), limit), index));
  }
  assert.equal(boardMonth(-2, 100), 0);
  assert.equal(boardMonth(105, 100), 11);
  assert.equal(boardMonth(20, 0), 0);
});

test('manual scrolling, replacing the board and switching views keep the month synchronized', async (t) => {
  const context = makeService(t, 'board');
  await context.jump(11);
  assert.equal(context.content.track.scrollLeft, 2510);
  assert.equal(context.content.month.value, '11');
  context.status.value = 'scheduled';
  await context.status.fire('change');
  assert.equal(context.content.track.scrollLeft, 2510);
  assert.equal(context.content.month.value, '11');
  await context.click('view', { view: 'map' });
  await context.click('view', { view: 'board' });
  assert.equal(context.content.month.value, '11');
  context.content.track.scrollLeft = Math.round(boardOffset(7, 2510));
  await context.content.fire('scroll', { target: context.content.track });
  assert.equal(context.content.month.value, '7');
});

test('saving a carry-over project on the next-year board retains year, status, search and board position', async (t) => {
  const context = makeService(t, 'board');
  await context.click('year', { direction: '1' });
  context.search.value = 'павильон';
  context.status.value = 'scheduled';
  await context.search.fire('input');
  await context.jump(4);
  const originalOffset = context.content.track.scrollLeft;
  await context.click('edit', { id: 'SRV-08' });
  context.editor.form.fields = { ...sampleProject, crew: 'Тестовая бригада' };
  await context.editor.fire('submit', { target: context.editor.form });
  assert.equal(context.year.value, 2028);
  assert.equal(context.boardTab.attributes.get('aria-pressed'), 'true');
  assert.equal(context.search.value, 'павильон');
  assert.equal(context.status.value, 'scheduled');
  assert.equal(context.content.track.scrollLeft, originalOffset);
  assert.equal(context.content.month.value, '4');
  assert.match(context.announcement.textContent, /сохранён/);
});

test('create and move preserve map filters, city, scroll and explain when the result is hidden', async (t) => {
  const context = makeService(t);
  context.search.value = 'павильон';
  context.status.value = 'scheduled';
  context.mapMonth.value = '11';
  await context.mapMonth.fire('change');
  await context.selectCity('krasnoyarsk');
  context.content.mapList.scrollTop = 120;
  await context.click('create');
  context.editor.form.fields = { ...sampleProject, title: 'Новый павильон', city: 'moscow' };
  await context.editor.fire('submit', { target: context.editor.form });
  assert.equal(context.mapMonth.value, '11');
  assert.equal(context.status.value, 'scheduled');
  assert.equal(context.search.value, 'павильон');
  assert.equal(context.content.mapList.scrollTop, 120);
  assert.match(context.content.markup, /<h4>Красноярск<\/h4>/);
  assert.match(context.announcement.textContent, /скрыт текущими фильтрами/);
  await context.click('move', { id: 'SRV-08' });
  context.editor.form.fields = { year: '2028', month: '1' };
  await context.editor.fire('submit', { target: context.editor.form });
  assert.equal(context.year.value, 2027);
  assert.equal(context.mapTab.attributes.get('aria-pressed'), 'true');
  assert.equal(context.mapMonth.value, '11');
  assert.match(context.announcement.textContent, /вне выбранного 2027 года/);
});

test('reset needs explicit confirmation and retains the current view, year, selection and filters', async (t) => {
  const context = makeService(t, 'board');
  await context.click('year', { direction: '1' });
  context.search.value = 'павильон';
  context.status.value = 'scheduled';
  await context.search.fire('input');
  await context.jump(11);
  await context.click('edit', { id: 'SRV-08' });
  context.editor.form.fields = { ...sampleProject, title: 'Уточнённый павильон' };
  await context.editor.fire('submit', { target: context.editor.form });

  let action = context.click('reset');
  assert.equal(context.confirm.open, true);
  await context.confirm.close('cancel');
  await action;
  assert.match(context.content.markup, /Уточнённый павильон/);

  action = context.click('reset');
  await context.confirm.close('confirm');
  await action;
  assert.match(context.content.markup, /Выставочный павильон/);
  assert.doesNotMatch(context.content.markup, /Уточнённый павильон/);
  assert.equal(context.year.value, 2028);
  assert.equal(context.boardTab.attributes.get('aria-pressed'), 'true');
  assert.equal(context.search.value, 'павильон');
  assert.equal(context.status.value, 'scheduled');
  assert.equal(context.content.month.value, '11');
});

test('closing a dirty form offers to discard and retains draft data on cancellation', async (t) => {
  const context = makeService(t);
  await context.click('edit', { id: 'SRV-08' });
  context.editor.form.fields = { ...sampleProject, title: 'Черновой заголовок' };
  let action = context.click('close');
  assert.match(context.confirm.markup, /Отбросить изменения/);
  await context.confirm.close('cancel');
  await action;
  assert.equal(context.editor.open, true);
  assert.equal(context.editor.form.fields.title, 'Черновой заголовок');
  action = context.editor.fire('cancel');
  await context.confirm.close('confirm');
  await action;
  assert.equal(context.editor.open, false);
  assert.doesNotMatch(context.content.markup, /Черновой заголовок/);
});

test('invalid imports never replace data and valid imports wait for confirmation', async (t) => {
  const context = makeService(t, 'board');
  const input = (data) => {
    context.file.files = [{ size: data.length, async text() { return data; } }];
    return context.file.fire('change');
  };
  await input(importJSON([{ ...sampleProject, city: ['krasnoyarsk'] }]));
  assert.match(context.announcement.textContent, /Импорт не выполнен/);
  assert.match(context.content.markup, /Выставочный павильон/);
  const data = importJSON([{ ...sampleProject, title: 'Импортированный павильон' }]);
  let action = input(data);
  await Promise.resolve();
  assert.equal(context.confirm.open, true);
  assert.match(context.content.markup, /Выставочный павильон/);
  await context.confirm.close('cancel');
  await action;
  assert.doesNotMatch(context.content.markup, /Импортированный павильон/);
  action = input(data);
  await Promise.resolve();
  await context.confirm.close('confirm');
  await action;
  assert.match(context.content.markup, /Импортированный павильон/);
  assert.match(context.content.markup, /data-service-card="SRV-08"/);
  assert.equal(context.boardTab.attributes.get('aria-pressed'), 'true');
});

test('validates real dates, order, primitive fields and explicit amounts', () => {
  const input = { ...sampleProject, amount: '0', cost: '1000000000' };
  const normalized = cleanProject(input, input.id);
  assert.equal(normalized.amount, 0);
  assert.equal(normalized.cost, 1_000_000_000);
  for (const invalid of [
    { start: '2027-02-29' }, { end: '2027-12-29' }, { city: ['krasnoyarsk'] },
    { status: ['scheduled'] }, { amount: '' }, { amount: null }, { cost: -1 },
    { cost: 1.5 }, { cost: 1_000_000_001 }, { amount: '1e3' },
  ]) assert.throws(() => cleanProject({ ...sampleProject, ...invalid }, sampleProject.id));
  assert.throws(() => readImport(importJSON([sampleProject, sampleProject])), /уникальные/);
  assert.throws(() => readImport(importJSON([{ ...sampleProject, amount: '2' }])), /должны быть числами/);
});

test('move clamps leap-year dates, preserves duration and rejects unrepresentable ranges', () => {
  const original = { ...sampleProject, start: '2027-01-31', end: '2027-02-04' };
  const moved = movePeriod(original, 2028, 1);
  assert.equal(moved.start, '2028-02-29');
  assert.equal(moved.end, '2028-03-04');
  assert.equal(Date.parse(moved.end) - Date.parse(moved.start), Date.parse(original.end) - Date.parse(original.start));
  assert.equal(moved.amount, original.amount);
  assert.equal(moved.cost, original.cost);
  assert.ok(matchingYear(sampleProject, 2028));
  assert.ok(matchingMonth(sampleProject, 2028, 0));
  for (const [year, month] of [[1999, 0], [2100, 0], [2027, 12], [2027, 1.5], [2099, 11]]) {
    assert.throws(() => movePeriod(original, year, month));
  }
});
