import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { estimateCatalog, model, packages } from '../src/estimate-catalog.mjs';
import { estimateTypes } from '../src/customer-first.mjs';
import { estimateProject, estimateText, selectionFromURL } from '../assets/project-estimate.mjs';
import { proposal } from '../src/proposal.mjs';
import { products } from '../src/site.mjs';
import { caseStudies } from '../src/cases.mjs';

const origin = 'http://127.0.0.1:7901';
const builder = fileURLToPath(new URL('../build.mjs', import.meta.url));
const quote = (type, input) => estimateProject(model, type, input);
const url = query => origin + '/estimate/' + query;

test('Предвыбор принимает один разрешённый идентификатор', () => {
  for (const id of Object.keys(estimateCatalog)) assert.equal(selectionFromURL(estimateCatalog, url('?type=' + id)), id);
  for (const q of ['', '?type=special', '?type=toString', '?type=__proto__', '?type=site&type=kpi', '?type=%3Cimg%3E']) {
    assert.equal(selectionFromURL(estimateCatalog, url(q)), 'unknown');
  }
  for (const { slug } of products) assert.ok(estimateCatalog[estimateTypes[slug]]);
  for (const { product } of caseStudies) assert.ok(estimateCatalog[estimateTypes[product]]);
});

test('Все десять пакетов доступны по цене и сроку справочника', () => {
  const found = new Set();
  for (const [type, group] of Object.entries(estimateCatalog)) {
    for (const [n, field] of group.fields.entries()) {
      for (const [k, option] of field.options.entries()) {
        if (!option.pack || option.price) continue;
        const choices = group.fields.map((_, i) => i === n ? k : 0);
        const q = quote(type, { choices });
        const pack = packages[option.pack];
        assert.equal(q.price, pack.price, pack.id);
        assert.equal(q.days, pack.days);
        assert.ok(pack.scope && pack.limit && pack.running && pack.links.kwork.startsWith('https://kwork.ru/'));
        assert.equal(q.additions.length, 0);
        const offer = proposal(type, { choices });
        assert.ok(offer.includes(pack.scope) && offer.includes(pack.limit));
        assert.ok(offer.includes(pack.price.toLocaleString('ru-RU') + ' ₽'));
        found.add(pack.id);
      }
    }
  }
  assert.equal(found.size, 10);
  assert.deepEqual(found, new Set(Object.keys(packages)));
});

test('Для каждого набора параметров и дополнений сумма и срок считаются по уникальным работам', t => {
  const counts = { all: 0, fixed: 0, custom: 0 };
  const features = new Set();
  for (const [type, group] of Object.entries(estimateCatalog)) {
    const sets = group.fields.reduce((rows, f) =>
      rows.flatMap(row => [...f.options.keys(), null].map(choice => [...row, choice])), [[]]);
    const masks = Array.from({ length: 2 ** group.extras.length }, (_, mask) =>
      [...group.extras.keys()].filter(i => mask & (1 << i)));
    for (const choices of sets) for (const extras of masks) {
      const q = quote(type, { choices, extras });
      counts.all++;
      const opts = choices.map((v, i) => group.fields[i].options[v])
        .concat(extras.filter(i => !q.excluded.has(i)).map(i => group.extras[i]));
      const unique = new Map(opts.filter(o => o?.price).map(o => [o.id,o]));
      if (type === 'excel' && (choices[0] !== 0 || choices[1] === 1)) unique.delete('import');
      const pack = packages[opts.find(o => o?.pack)?.pack];
      if (!pack || opts.some(o => !o || o.custom) || unique.size > 3) {
        counts.custom++;
        assert.ok(q.reason);
        assert.equal(q.price, undefined);
        assert.equal(q.days, undefined);
      } else {
        counts.fixed++;
        assert.equal(q.additions.length, unique.size);
        assert.equal(q.price, [...unique.values()].reduce((v,o) => v + o.price, pack.price));
        assert.equal(q.days, [...unique.values()].reduce((v,o) => v + o.days, pack.days));
        assert.ok(Number.isInteger(q.price) && Number.isInteger(q.days) && q.price > 0 && q.days > 0);
        for (const option of q.additions) features.add(option.id);
      }
    }
  }
  const offered = Object.values(estimateCatalog).flatMap(g => g.fields.flatMap(f => f.options).concat(g.extras));
  assert.deepEqual(features, new Set(offered.filter(o => o.price).map(o => o.id)));
  t.diagnostic(JSON.stringify({ ...counts, additions: features.size }));
});

test('Повторные и включённые функции, смена пакета и неоднозначные вводные', () => {
  assert.equal(quote('calc', { choices: [1] }).price, packages.excel.price);
  assert.equal(quote('calc', { choices: [0,0,1], extras: [2,2] }).price, quote('calc', { extras: [2] }).price);
  assert.ok(quote('calc', { choices: [0,0,1] }).excluded.has(2));
  assert.equal(quote('excel', { extras: [2] }).price, packages.excel.price);
  assert.equal(quote('excel', { choices: [1,0,1], extras: [0] }).price, packages.report.price);
  assert.equal(quote('excel', { choices: [2,0,1], extras: [0,3] }).price, packages.files.price);
  assert.equal(quote('kpi', { choices: [1] }).price, packages.kpi.price);
  assert.equal(quote('site', { extras: [3] }).price, packages.landing.price);
  assert.ok(quote('site', { choices: [2], extras: [3] }).detail.includes('Каталог с корзиной'));
  assert.ok(quote('crm', { choices: [0,2,0,1], extras: [0] }).excluded.has(0));
  for (const q of [quote('web'), quote('crm'), quote('unknown'), quote('__proto__'),
    ...[null, -1, 100, 0.1, '1'].map(val => quote('bot', { choices: [val] }))]) {
    assert.match(estimateText(q), /После обсуждения/);
    assert.doesNotMatch(estimateText(q), /₽|NaN|undefined/);
  }
  assert.match(estimateText(quote('site')), /предварительно/);
});

test('Конфигуратор публикуется независимо от режима превью и без внутренних данных', async t => {
  const path = await mkdtemp(join(tmpdir(), 'perki-estimate-'));
  t.after(() => rm(path, { recursive: true, force: true }));
  const build = (folder, env) => execFileSync(process.execPath, [builder, '--output', folder], { env: { ...process.env, ...env }, stdio: 'pipe' });
  assert.throws(() => build(join(path, 'blocked'), { PERKI_REVIEW: 'true', SITE_URL: 'https://perki.tech/' }));
  const published = join(path, 'published'), local = join(path, 'local');
  const production = { PERKI_REVIEW: 'false', SITE_URL: 'https://perki.tech', LEAD_FORM_PUBLIC: 'false', ANALYTICS_METRIKA_PUBLIC: 'false', ANALYTICS_GOOGLE_PUBLIC: 'false' };
  build(published, production);
  await access(join(published, 'assets', 'project-estimate.mjs'));
  for (const asset of ['lead-form.mjs', 'lead-shared.mjs', 'analytics.mjs']) {
    await assert.rejects(access(join(published, 'assets', asset)), { code: 'ENOENT' });
  }
  const live = await readFile(join(published, 'estimate', 'index.html'), 'utf8');
  assert.match(live, /project-estimate\.mjs\?v=[a-f0-9]+/);
  assert.match(live, /rel="canonical" href="https:\/\/perki\.tech\/estimate\/"/);
  assert.doesNotMatch(live, /noindex|Закрытое превью|на согласовании|"hours"|"hourly"|id="lead-form"|analytics\.mjs/);
  assert.match(await readFile(join(published, 'sitemap.xml'), 'utf8'), /<loc>https:\/\/perki\.tech\/estimate\/<\/loc>/);
  build(local, { PERKI_REVIEW: 'true', SITE_URL: origin, LEAD_FORM_PUBLIC: 'true', ANALYTICS_METRIKA_PUBLIC: 'true' });
  assert.match(await readFile(join(local, 'robots.txt'), 'utf8'), /Disallow: \//);
  const page = await readFile(join(local, 'estimate', 'index.html'), 'utf8');
  assert.match(page, /noindex, follow/);
  assert.doesNotMatch(page, /"hours"|"hourly"|"links":\{"kwork"/);
  assert.deepEqual(JSON.parse(page.match(/data-estimate-data>(.*?)<\/script>/)[1]),
    JSON.parse(JSON.stringify(model, (k,v) => ['hours','links'].includes(k) ? undefined : v)));
  assert.match(page, /Закрытое превью/);
  assert.doesNotMatch(page, /id="lead-form"|id="analytics-consent"|analytics\.mjs/);
  assert.ok(page.includes('href="' + origin + '/estimate/"'));
  assert.doesNotMatch(await readFile(join(local, 'sitemap.xml'), 'utf8'), /\/estimate\//);
  assert.equal(live.match(/data-estimate-data>(.*?)<\/script>/)[1], page.match(/data-estimate-data>(.*?)<\/script>/)[1]);
  build(local, production);
  assert.equal(await readFile(join(local, 'estimate', 'index.html'), 'utf8'), live);
  for (const { slug } of products) {
    for (const dir of ['products', 'demos']) {
      const html = await readFile(join(local, dir, slug, 'index.html'), 'utf8');
      assert.ok(html.includes('estimate/?type=' + estimateTypes[slug]), slug);
    }
  }
  for (const { slug, product } of caseStudies) {
    const html = await readFile(join(local, 'cases', slug, 'index.html'), 'utf8');
    assert.ok(html.includes('estimate/?type=' + estimateTypes[product]), slug);
  }
  const home = await readFile(join(published, 'index.html'), 'utf8');
  assert.match(home, /href="estimate\/"/);
  assert.equal([...home.matchAll(/data-block="(?:hero|tasks|solutions|examples|process|terms|about|contact)"/g)].length, 8);
});

test('Предложение не добавляет внутренних ставок и не указывает цену сложной разработки', () => {
  const state = { choices: [0,0,1], extras: [2,0,0] };
  const expected = quote('calc', state);
  const offer = proposal('calc', state);
  assert.ok(offer.includes(expected.price.toLocaleString('ru-RU') + ' ₽'));
  assert.ok(offer.includes('в днях — ' + expected.days));
  assert.doesNotMatch(offer, /₽\/ч|hours|hourly/);
  assert.doesNotMatch(proposal('web'), /₽|undefined/);
});
