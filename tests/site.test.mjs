import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import { solutions as products } from '../src/solutions.mjs';

const read = (file) => readFile(new URL('../' + file, import.meta.url), 'utf8');

test('Открытая навигация сохраняет восемь разделов и корректные цели на всех страницах сайта', async () => {
  const pages = [
    { path: 'index.html', prefix: '' },
    { path: 'privacy.html', prefix: './' },
    { path: 'estimate/index.html', prefix: '../', current: 'Стоимость' },
    ...products.map(({ slug }) => ({ path: `products/${slug}/index.html`, prefix: '../../', localContact: true, current: 'Решения' })),
  ];
  for (const { path, prefix, localContact, current, currentType = 'location' } of pages) {
    const html = await read(path);
    const navigation = html.match(/<nav[^>]*id="primary-nav"[^>]*>([\s\S]+?)<\/nav>/)?.[1];
    assert.ok(navigation, path);
    assert.doesNotMatch(html, /aria-controls="primary-nav"/, path);
    const links = [...navigation.matchAll(/<a href="([^"]+)"([^>]*)>([^<]+)<\/a>/g)];
    assert.deepEqual(links.map(([, href, , label]) => [label.replaceAll('\u00a0', ' '), href]), [
      ['Как работаем', prefix + '#process'], ['Бизнес и технологии', prefix + '#insights'],
      ['Бизнес‑задачи', prefix + '#tasks'], ['Решения', prefix + '#solutions'],
      ['Стоимость', prefix + '#cost'], ['Условия', prefix + '#terms'], ['FAQ', prefix + '#faq'], ['О студии', prefix + '#about'],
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
    assert.match(page, /href="#contact">Обсудить задачу/);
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
