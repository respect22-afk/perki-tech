import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { caseStudies } from '../src/cases.mjs';
import { products } from '../src/site.mjs';

const read = (file) => readFile(new URL('../' + file, import.meta.url), 'utf8');

test('Открытая навигация сохраняет шесть разделов и корректные цели на всех страницах сайта', async () => {
  const pages = [
    { path: 'index.html', prefix: '' },
    { path: 'privacy.html', prefix: './' },
    { path: 'cases/index.html', prefix: '../', current: 'Кейсы', currentType: 'page' },
    ...caseStudies.map(({ slug }) => ({ path: `cases/${slug}/index.html`, prefix: '../../', localContact: true, current: 'Кейсы' })),
    ...products.map(({ slug }) => ({ path: `products/${slug}/index.html`, prefix: '../../', localContact: true, current: 'Решения' })),
  ];
  for (const { path, prefix, localContact, current, currentType = 'location' } of pages) {
    const html = await read(path);
    const navigation = html.match(/<nav[^>]*id="primary-nav"[^>]*>([\s\S]+?)<\/nav>/)?.[1];
    assert.ok(navigation, path);
    assert.doesNotMatch(html, /aria-controls="primary-nav"/, path);
    const links = [...navigation.matchAll(/<a href="([^"]+)"([^>]*)>([^<]+)<\/a>/g)];
    assert.deepEqual(links.map(([, href, , label]) => [label.replaceAll('\u00a0', ' '), href]), [
      ['Решения', prefix + '#solutions'], ['Кейсы', prefix + 'cases/'],
      ['Подход', prefix + '#process'], ['Бизнес и технологии', prefix + '#insights'],
      ['Возможности', prefix + '#services'], ['Контакты', (localContact ? '' : prefix) + '#contact'],
    ], path);
    assert.deepEqual(links.filter(([, , attributes]) => attributes.includes('aria-current='))
      .map(([, , attributes, label]) => [label, attributes.match(/aria-current="([^"]+)"/)[1]]),
      current ? [[current, currentType]] : [], path);
  }
});

test('Контакты предлагают копирование адреса без почтового клиента, публичный приём закрыт', async () => {
  const pages = [await read('index.html')];
  for (const { slug } of products) {
    const page = await read(`products/${slug}/index.html`);
    pages.push(page);
    assert.match(page, /href="#contact">Обсудить внедрение/);
    assert.ok(page.indexOf('id="contact"') < page.indexOf('Другие решения'), slug);
  }
  for (const page of pages) {
    assert.match(page, /data-email-address>hello@perki\.tech/);
    assert.match(page, /data-copy-email/);
    assert.doesNotMatch(page, /data-lead-unavailable|Форма заявки пока недоступна/);
    assert.match(page, /Ежедневно с 05:00 до 18:00 МСК<\/p>/);
    assert.doesNotMatch(page, /id="lead-form"|lead-form\.mjs|mailto:|09:00–22:00/);
  }
  const privacy = await read('privacy.html');
  assert.match(privacy, /data-email-address>hello@perki\.tech/);
  assert.match(privacy, /data-copy-email/);
  assert.doesNotMatch(privacy, /mailto:/);
});

test('Форма доступна в сборке с явным включением и сохраняет выбор продукта', async (t) => {
  const output = await mkdtemp(join(tmpdir(), 'perki-lead-preview-'));
  t.after(() => rm(output, { recursive: true, force: true }));
  const builder = fileURLToPath(new URL('../build.mjs', import.meta.url));
  await promisify(execFile)(process.execPath, [builder, '--output', output], {
    env: { ...process.env, LEAD_FORM_PUBLIC: 'true', LEAD_ENDPOINT: 'https://example.test/leads',
      LEAD_CONSENT_URL: 'https://example.test/consent', LEAD_POLICY_URL: 'https://example.test/policy',
      LEAD_CONSENT_VERSION: 'preview-1' },
  });
  const paths = [
    ['index.html', ''],
    ...products.map(({ slug }) => [`products/${slug}/index.html`, slug]),
    ...caseStudies.map(({ slug, product }) => [`cases/${slug}/index.html`, product]),
  ];
  for (const [path, selected] of paths) {
    const page = await readFile(join(output, path), 'utf8');
    assert.match(page, /<form class="lead-form" id="lead-form"/);
    assert.match(page, /type="module" src="[^"]*lead-form\.mjs/);
    if (selected) assert.ok(page.includes(`<option value="${selected}" selected>`), path);
    assert.match(page, /Ваше имя[\s\S]+Название компании[\s\S]+Телефон[\s\S]+Электронная почта[\s\S]+Интересующее решение[\s\S]+Расскажите о вашей задаче/);
    assert.match(page, /name="message"[^>]+required/);
    assert.match(page, /type="checkbox"[^>]+required/);
    assert.doesNotMatch(page, /name="consent"[^>]+checked|name="method"|mailto:/);
    assert.match(page, /Мы не передаём их третьим лицам для рекламных целей и не подписываем вас на рассылки/);
    assert.match(page, /href="https:\/\/example\.test\/consent">Текст согласия/);
    assert.match(page, /href="https:\/\/example\.test\/policy">Политика конфиденциальности/);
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
  for (const { slug, demoSteps } of products) {
    const page = await read(`products/${slug}/index.html`);
    const blocks = [...page.matchAll(/<section\b[^>]*\bdata-block="([^"]+)"[^>]*>([\s\S]*?)<\/section>/g)];
    assert.deepEqual(blocks.slice(0, 2).map(([, name]) => name), ['product-intro', 'product-demo'], slug);
    const demo = blocks[1][2];
    assert.ok(demoSteps.length >= 2 && demoSteps.length <= 3, slug);
    for (const step of demoSteps) {
      const guide = demo.indexOf(`<li>${step}</li>`);
      assert.ok(guide !== -1 && guide < demo.indexOf('data-lab-live'), slug);
    }
    assert.match(demo, /Сбросить демо/);
    assert.equal([...page.matchAll(/\bdata-lab-live\b/g)].length, 1, slug);
    assert.doesNotMatch(page, /Скриншоты интерфейса|data-(?:product-gallery|gallery-shot)|assets\/screens\/|<img\b/, slug);
  }
});
