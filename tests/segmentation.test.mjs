import assert from 'node:assert/strict';
import test from 'node:test';
import { mount } from '../assets/labs/segmentation.js';

function createHarness(t, options) {
  const handlers = {};
  const status = { textContent: '' };
  const downloads = [];
  let pendingBlob;
  const oldDocument = globalThis.document;
  globalThis.document = {
    body: { append() {} },
    createElement() {
      return { click() { downloads.push({ filename: this.download, blob: pendingBlob }); }, remove() {} };
    },
  };
  t.after(() => {
    if (oldDocument === undefined) delete globalThis.document;
    else globalThis.document = oldDocument;
  });
  t.mock.method(URL, 'createObjectURL', (blob) => {
    pendingBlob = blob;
    return 'blob:perki-test';
  });
  t.mock.method(URL, 'revokeObjectURL', () => {});
  t.mock.method(globalThis, 'setTimeout', (callback) => callback());

  const root = {
    innerHTML: '',
    classList: { add() {} },
    contains: () => true,
    addEventListener(name, handler) { handlers[name] = handler; },
    querySelector(selector) { return selector === '[data-seg-message]' ? status : { focus() {} }; },
  };
  mount(root, options);
  const filter = (name, value) => handlers.change({ target: { name, value, matches: () => true } });
  const click = (key, value) => {
    const attribute = { segExport: 'data-seg-export', segView: 'data-seg-view', segReset: 'data-seg-reset' }[key];
    const button = { dataset: { [key]: value }, hasAttribute: (name) => name === attribute };
    handlers.click({ target: { closest: () => button } });
  };
  return { root, filter, click, downloads, status };
}

test('Сегментация: CSV всей выборки и CSV замечаний имеют разные составы', async (t) => {
  const { root, filter, click, downloads, status } = createHarness(t);
  assert.match(root.innerHTML, /Выгрузить всю текущую выборку \(16\)/);
  assert.match(root.innerHTML, /Выгрузить только записи с замечаниями \(6\)/);
  filter('direction', 'goods');
  click('segView', 'quality');
  assert.match(root.innerHTML, /Выгрузить всю текущую выборку \(8\)/);
  assert.match(root.innerHTML, /Выгрузить только записи с замечаниями \(3\)/);
  click('segExport', 'all');
  click('segExport', 'flagged');
  assert.equal(downloads[0].filename, 'perki-segments-demo.csv');
  assert.equal(downloads[1].filename, 'perki-segments-issues-demo.csv');
  const overview = (await downloads[0].blob.text()).split('\r\n');
  const issuesOnly = (await downloads[1].blob.text()).split('\r\n');
  assert.equal(overview.length - 1, 8);
  assert.equal(issuesOnly.length - 1, 3);
  assert.deepEqual(issuesOnly.slice(1).map(row => row.slice(1, 6)), ['S-105', 'S-106', 'S-110']);
  assert.match(status.textContent, /Записей в файле: 3/);
});

test('Сегментация: пустые выборки и выборки без замечаний отключают только недоступный экспорт', (t) => {
  const { root, filter, click, downloads } = createHarness(t);
  filter('direction', 'goods');
  filter('industry', 'Производство');
  assert.match(root.innerHTML, /data-seg-export="all">Выгрузить всю текущую выборку \(2\)/);
  assert.match(root.innerHTML, /data-seg-export="flagged" disabled>Выгрузить только записи с замечаниями \(0\)/);
  click('segExport', 'flagged');
  assert.equal(downloads.length, 0);
  filter('direction', 'service');
  filter('industry', 'unknown');
  assert.match(root.innerHTML, /data-seg-export="all" disabled>Выгрузить всю текущую выборку \(0\)/);
  assert.match(root.innerHTML, /data-seg-export="flagged" disabled>Выгрузить только записи с замечаниями \(0\)/);
  click('segExport', 'all');
  assert.equal(downloads.length, 0);
});

test('Сегментация: сброс восстанавливает фильтры и режим входа', (t) => {
  const { root, filter, click } = createHarness(t, { variant: 'quality' });
  filter('direction', 'goods');
  click('segView', 'segments');
  click('segReset', true);
  assert.match(root.innerHTML, /data-seg-view="quality" aria-pressed="true"/);
  assert.match(root.innerHTML, /Выгрузить всю текущую выборку \(16\)/);
});
