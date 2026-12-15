import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { caseStudies } from '../src/cases.mjs';
import { products } from '../src/site.mjs';

const read = file => readFile(new URL('../' + file, import.meta.url), 'utf8');

test('Кейсы: основное меню, компактный блок главной и отдельный каталог', async () => {
  const [home, catalog] = await Promise.all([read('index.html'), read('cases/index.html')]);
  assert.match(home, /<nav[^>]+id="primary-nav"[\s\S]*?<a href="cases\/" class="primary-nav__cases">Кейсы<\/a>[\s\S]*?<\/nav>/);
  assert.match(catalog, /<a href="\.\.\/cases\/" class="primary-nav__cases" aria-current="page">Кейсы<\/a>/);
  const calculator = home.indexOf('data-block="calculator"');
  const listing = home.indexOf('data-block="cases"');
  const development = home.indexOf('data-block="development"');
  assert.ok(calculator >= 0 && listing > calculator && development > listing);
  for (const [html, prefix, tag] of [[home, '', 'h3'], [catalog, '../', 'h2']]) {
    assert.deepEqual([...html.matchAll(/data-case-card="([^"]+)"/g)].map(([, slug]) => slug), caseStudies.map(item => item.slug));
    for (const { slug } of caseStudies) {
      assert.ok(html.includes(`class="case-card__link" href="${prefix}cases/${slug}/"`), slug);
      assert.ok(html.includes(`<${tag} class="case-card__title" id="case-card-${slug}">`), slug);
    }
  }
});

test('Кейсы: у каждого материала есть карточка истории, живое демо и отдельный контакт', async () => {
  for (const study of caseStudies) {
    const { slug, product } = study;
    const html = await read(`cases/${slug}/index.html`);
    assert.equal([...html.matchAll(/<h1(?:\s[^>]*)?>/g)].length, 1, slug);
    const blocks = [...html.matchAll(/<section\b[^>]*\bdata-block="([^"]+)"/g)].map(([, name]) => name);
    assert.deepEqual(blocks, ['case-intro', 'case-context', 'case-solution', 'case-result', 'case-demo', 'other-cases', 'contact']);
    const intro = html.slice(html.indexOf('data-block="case-intro"'), html.indexOf('data-block="case-context"'));
    for (const point of Object.values(study.summary)) assert.ok(intro.includes(point), slug);
    assert.match(html, /href="#demo">Попробовать демо<\/a>/, slug);
    assert.match(html, /href="#contact">Обсудить похожую задачу<\/a>/, slug);
    assert.match(html, /<details class="case-demo__details" data-case-demo>/, slug);
    assert.ok(html.includes(`href="../../products/${product}/"`), slug);
    assert.ok(html.includes(`data-lab="${products.find(item => item.slug === product).lab}" data-lab-live`), slug);
    assert.match(html, /<script type="module" src="\.\.\/\.\.\/assets\/labs\.js\?v=/, slug);
    assert.match(html, /Кейсы основаны на опыте основателя PERKI\. Данные компаний обезличены\./, slug);
    assert.match(html, /Ежедневно с 05:00 до 18:00 МСК<\/p>/, slug);
    assert.match(html, /data-email-address>hello@perki\.tech/, slug);
    assert.match(html, /data-copy-email/, slug);
    assert.doesNotMatch(html, /data-lead-unavailable|Форма заявки пока недоступна/, slug);
    assert.doesNotMatch(html, /id="lead-form"|mailto:|09:00–22:00/, slug);
    const others = html.slice(html.indexOf('data-block="other-cases"'), html.indexOf('<footer'));
    assert.deepEqual([...others.matchAll(/href="\.\.\/\.\.\/cases\/([^/"#]+)\//g)].map(([, name]) => name),
      caseStudies.filter(item => item !== study).map(item => item.slug), slug);
  }
});

test('Кейсы: все шесть продуктов ведут к релевантным материалам', async () => {
  for (const { slug } of products) {
    const html = await read(`products/${slug}/index.html`);
    const links = html.match(/<aside[^>]+\bdata-related-cases>([\s\S]*?)<\/aside>/)[1];
    const expected = caseStudies.filter(study => study.product === slug || study.relatedProducts?.includes(slug));
    assert.ok(expected.length > 0, slug);
    assert.deepEqual([...links.matchAll(/href="\.\.\/\.\.\/cases\/([^/"#]+)\//g)].map(([, name]) => name),
      expected.map(study => study.slug), slug);
  }
});

test('Кейсы: визуализации графика и KPI отмечены как тестовые данные', async () => {
  const [service, motivation] = await Promise.all([read('cases/service-map/index.html'), read('cases/motivation/index.html')]);
  assert.match(service, /Карта объектов и годовой график · тестовые данные/);
  assert.match(service, /<img[^>]+land\.svg"[^>]+alt="Карта России с условными точками[^"]+"/);
  assert.match(motivation, /Два режима · тестовые данные/);
});

test('CRM-кейс и карточки не раскрывают объём клиентской базы', async () => {
  for (const route of ['index.html', 'cases/index.html', 'cases/crm-reactivation/index.html']) {
    assert.doesNotMatch(await read(route), /(?:2[ \u00a0\u202f]?000|1[ \u00a0\u202f]?800) (?:накопленных |карточек|сделок)/iu, route);
  }
  const { situation } = caseStudies.find(study => study.slug === 'crm-reactivation');
  assert.match(situation, /распределением ответственности, контролем сроков и планированием следующих контактов/);
});
