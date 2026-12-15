import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const script = await readFile(new URL('../assets/app.js', import.meta.url), 'utf8');

function page({ reduced = false, blocked = false, startViewTransition } = {}) {
  const values = new Map();
  const css = new Map();
  const root = {
    dataset: {},
    style: { setProperty: css.set.bind(css), removeProperty: css.delete.bind(css) },
    classList: { add() {}, remove() {} },
  };
  const button = {
    hidden: true,
    setAttribute(name, value) { this[name] = value; },
    addEventListener(name, handler) { this[name] = handler; },
    getBoundingClientRect: () => ({ left: 78, top: 28, width: 44, height: 44 }),
  };
  const document = {
    documentElement: root, startViewTransition,
    querySelector: selector => selector === '[data-edition-switch]' ? button : null,
    querySelectorAll: () => [], getElementById: () => null, addEventListener() {},
  };
  const localStorage = {
    setItem(key, value) {
      if (blocked) throw new Error('Storage disabled');
      values.set(key, value);
    },
  };
  runInNewContext(script, {
    document, localStorage, window: { addEventListener() {} },
    matchMedia: () => ({ matches: reduced }), innerWidth: 400, innerHeight: 450,
  });
  return { button, root, css, values };
}

test('Смена темы доступна при отказе хранилища и без View Transitions', () => {
  const { button, root } = page({ blocked: true });
  assert.equal(button.hidden, false);
  assert.equal(root.dataset.edition, undefined);
  button.click();
  assert.equal(root.dataset.edition, 'copper');
  assert.match(button['aria-label'], /светлую/);
  button.click();
  assert.equal(root.dataset.edition, undefined);
  assert.match(button['aria-label'], /медную/);
});

test('Уменьшение движения отключает снимки, сохраняя выбор темы', () => {
  let starts = 0;
  const { button, values } = page({ reduced: true, startViewTransition() { starts++; } });
  button.click();
  assert.equal(starts, 0);
  assert.equal(values.get('perki.edition'), 'copper');
});

test('Волна достигает дальнего угла, повторный клик до снимка сохраняет последний выбор', async () => {
  let snapshot;
  let skipped = false;
  const { button, root, css, values } = page({
    startViewTransition(update) {
      snapshot = update;
      return { skipTransition() { skipped = true; }, ready: Promise.resolve(), finished: Promise.resolve() };
    },
  });
  button.click();
  assert.equal(css.get('--wave-origin'), '100px 50px');
  assert.equal(css.get('--wave-radius'), '500px');
  button.click();
  snapshot();
  assert.ok(skipped);
  assert.equal(root.dataset.edition, undefined);
  assert.equal(values.get('perki.edition'), 'light');
  await Promise.resolve();
  assert.equal(css.size, 0);
});
