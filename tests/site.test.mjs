import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { products } from '../src/site.mjs';

const read = (file) => readFile(new URL('../' + file, import.meta.url), 'utf8');

test('Форма доступна на главной и всех страницах продуктов, точки входа ведут к ней', async () => {
  const home = await read('index.html');
  assert.match(home, /<form class="lead-form" id="lead-form"/);
  for (const { slug } of products) {
    const page = await read(`products/${slug}/index.html`);
    assert.match(page, /href="#contact">Заказать адаптацию/);
    assert.match(page, /<form class="lead-form" id="lead-form"/);
    assert.ok(page.includes(`<option value="${slug}" selected>`), slug);
    assert.doesNotMatch(page, /mailto:/);
  }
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
