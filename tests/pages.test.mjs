import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { access, mkdtemp, readFile, readdir, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { caseStudies } from '../src/cases.mjs';
import { contacts } from '../src/contacts.mjs';
import { solutions } from '../src/solutions.mjs';
import { products } from '../src/site.mjs';

const run = promisify(execFile);
const builder = fileURLToPath(new URL('../build.mjs', import.meta.url));
const indexed = ['', ...solutions.map(({ slug }) => `products/${slug}/`), 'privacy.html', 'estimate/'];
const legacyPath = 'products/project-map/';
const contactProfiles = [contacts.telegram, contacts.max];
const messengerChannels = [
  ['telegram', 'Telegram', contacts.telegram],
  ['max', 'MAX', contacts.max],
  ['whatsapp', 'WhatsApp Business', contacts.whatsapp],
].filter(([, , url]) => url);
const messengerUrls = messengerChannels.map(([, , url]) => url);
const contactDraft = 'Здравствуйте! Хочу обсудить задачу для моего бизнеса. Интересуют услуги PERKI.';
const builds = [
  { address: 'https://perki.tech/' },
  { address: 'https://owner.github.io/perki/', overrideSiteURL: true },
];

for (const { address, overrideSiteURL } of builds) {
  test(`Статическая сборка для ${address}`, async (t) => {
    const temporaryRoot = await realpath(tmpdir());
    const output = await mkdtemp(join(temporaryRoot, 'perki-pages-'));
    assert.equal(dirname(output), temporaryRoot);
    t.after(() => rm(output, { recursive: true, force: true }));
    const env = { ...process.env };
    delete env.SITE_URL;
    delete env.ANALYTICS_METRIKA_PUBLIC;
    delete env.ANALYTICS_GOOGLE_PUBLIC;
    if (overrideSiteURL) env.SITE_URL = address;
    await run(process.execPath, [builder, '--output', output], { env });

    const base = new URL(address);
    const read = path => readFile(join(output, path), 'utf8');
    const pages = new Map(await Promise.all(indexed.map(async path => [
      path, await read(!path || path.endsWith('/') ? `${path}index.html` : path),
    ])));
    assert.deepEqual((await readdir(output)).sort(), ['album', 'assets', 'cases', 'demos', 'estimate', 'favicon.ico', 'index.html', 'privacy.html', 'products', 'robots.txt', 'sitemap.xml']);
    const sitemap = await read('sitemap.xml');
    assert.deepEqual([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url), indexed.map(path => address + path));
    assert.ok((await read('robots.txt')).includes(`Sitemap: ${address}sitemap.xml`));

    const home = pages.get('');
    assert.match(home, /для малого и среднего бизнеса<\/span><\/h1>/);
    assert.deepEqual([...home.matchAll(/class="metal-field diagonal-pair (?:left|right) (\w+)-pair"/g)].map(m=>m[1]),
      ['hero','process','cost','about']);
    for (const angle of [45, 50]) {
      assert.equal(home.split('rotate(-' + angle + ')').length - 1, 3);
      assert.equal(home.split('rotate(' + angle + ')').length - 1, 1);
    }
    for (const [path, html] of pages) {
      assert.doesNotMatch(html, /[↗↓]|ribbon-transition|metalRibbon|{{(?:ARROW|DOWN|PAIR)/, path);
      assert.match(html, /<svg class="direction-icon"[^>]+stroke="currentColor"[^>]+aria-hidden="true"/, path);
      assert.doesNotMatch(html, /id="analytics-consent"|assets\/analytics\.mjs|googletagmanager\.com|mc\.yandex\.ru/, path);
      assert.doesNotMatch(html, /href="(?:tel|mailto):|data-contact-channel="phone"|"telephone":/, path);
      assert.doesNotMatch(html, /Форма заявки пока недоступна|id="lead-form"/, path);
      for (const [rel, file] of [['icon', 'favicon-96.png'], ['apple-touch-icon', 'apple-touch-icon.png']]) {
        const links = [...html.matchAll(/<link rel="([^"]+)"[^>]*href="([^"]+)"/g)].filter(match => match[1].split(' ').includes(rel));
        assert.equal(links.length, 1, path);
        assert.equal(new URL(links[0][2], address + path).href, address + 'assets/' + file, path);
      }
      const canonical = address + path;
      assert.ok(html.includes(`rel="canonical" href="${canonical}"`), path);
      assert.equal(html.includes('name="robots" content="noindex, follow"'), false, path);
       {
        assert.ok(html.includes('property="og:site_name" content="PERKI"'), path);
        assert.ok(html.includes(`property="og:url" content="${canonical}"`), path);
        assert.ok(html.includes(`property="og:image" content="${address}assets/perki-share-aqua-v1.png"`), path);
        assert.match(html, /property="og:image:width" content="1200"/, path);
        assert.match(html, /property="og:image:height" content="630"/, path);
        const meta = Object.fromEntries([...html.matchAll(/<meta (?:name|property)="([^"]+)" content="([^"]*)"/g)].map(([,k,v])=>[k,v]));
        assert.equal(meta['og:title'], html.match(/<title>([^<]+)<\/title>/)[1]);
        assert.equal(meta['og:description'],meta.description);
        assert.equal(meta['og:image:type'],'image/png');
        assert.equal(meta['og:image:alt'],'PERKI — Прикладные цифровые инструменты для бизнеса');
        assert.equal(meta['twitter:card'],'summary_large_image');
        for (const key of ['title','description','image','image:alt']) {
          assert.equal(meta['twitter:'+key],meta['og:'+key],path);
        }
        assert.doesNotMatch(html,/Усиливаем бизнес технологиями|perki-share\.png|#0047ff/i);
        const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
        for (const [, url] of JSON.stringify(schema).matchAll(/"(?:url|item|@id)":"([^"]+)"/g)) {
          assert.ok(url.startsWith(address) || messengerUrls.includes(url), `${path} → ${url}`);
        }
        const studios = schema['@graph'].filter(node => node['@type'] === 'Organization');
        assert.equal(studios.length, 1, path);
        if (studios.length) {
          const [studio] = studios;
          assert.equal(studio['@id'], address + '#studio', path);
          assert.equal(studio.image,meta['og:image']);
          assert.ok(!('slogan' in studio));
          assert.equal(studio.email, contacts.email, path);
          assert.deepEqual(studio.sameAs, contactProfiles, path);
          assert.deepEqual(studio.contactPoint.map(point => [point['@type'], point.name, point.url]),
            messengerChannels.map(([, name, url]) => ['ContactPoint', name, url]), path);
        }
      }
      assert.doesNotMatch(html,/perki\.edition|data-edition-switch|data-lab|#demo|PERKI_.*?reference.*?html/);
      for(const block of ['header','footer']){
        const start=html.indexOf('<'+block);
        const area=html.slice(start,html.indexOf('</'+block+'>',start));
        assert.ok(area.includes(contacts.max),path);
        assert.ok(area.includes('copy-email'),path);
        const link=area.match(/href="(https:\/\/t\.me\/[^"]+)"/)[1];
        const url=new URL(link);
        assert.equal(url.searchParams.get('text'),contactDraft);
        url.search='';assert.equal(url.href,contacts.telegram);
        assert.ok(area.indexOf(contacts.max)<area.indexOf(link));
      }
      for (const [, ref] of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
        const target = new URL(ref, address + path);
        if (target.origin !== base.origin) continue;
        assert.ok(target.pathname.startsWith(base.pathname), `${path} → ${ref}`);
        const targetPath = target.pathname.slice(base.pathname.length);
        if (target.hash) assert.ok(pages.get(targetPath)?.includes(`id="${target.hash.slice(1)}"`), `${path} → ${ref}`);
        if (!pages.has(targetPath)) await access(join(output, targetPath));
      }
    }
    assert.ok(pages.get('').includes('<title>PERKI — Прикладные цифровые инструменты для бизнеса</title>'));
    const graph = path => JSON.parse(pages.get(path).match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1])['@graph'];
    const website = graph('').find(node => node['@type'] === 'WebSite');
    assert.equal(website.name, 'PERKI');
    assert.equal(website.publisher['@id'], address + '#studio');
    const founder = graph('').find(node => node['@type'] === 'Person');
    assert.equal(founder.name, 'Рамиль');
    assert.equal(founder.image, address + 'assets/founder-portrait.webp');
    assert.ok(pages.get('').includes('assets/founder-portrait.webp?v='));
    assert.ok(pages.get('').includes('alt="Рамиль, основатель PERKI"'));
    await access(join(output, 'assets', 'founder-portrait.webp'));
    assert.equal(graph('').find(node => node['@type'] === 'Organization').founder['@id'], founder['@id']);
    for (const size of [16, 32, 48, 96, 180, 192, 512]) {
      const file = size === 180 ? 'apple-touch-icon' : `favicon-${size}`;
      const png = await readFile(join(output, 'assets', file + '.png'));
      assert.equal(png.readUInt32BE(16), size);
      assert.equal(png.readUInt32BE(20), size);
    }
    const titles = indexed.map(path => pages.get(path).match(/<title>([^<]+)<\/title>/)[1]);
    const descriptions = indexed.map(path => pages.get(path).match(/<meta name="description" content="([^"]+)">/)[1]);
    assert.equal(new Set(titles).size, indexed.length);
    assert.equal(new Set(descriptions).size, indexed.length);
    for (const name of ['labs', 'labs.js', 'labs.css', 'showcase.js', 'case-studies.css', 'interface-preview.css']) {
      await assert.rejects(access(join(output, 'assets', name)), {code:'ENOENT'});
    }
    const share = await readFile(join(output, 'assets/perki-share-aqua-v1.png'));
    assert.equal(share.subarray(12, 16).toString('ascii'), 'IHDR');
    assert.deepEqual([share.readUInt32BE(16), share.readUInt32BE(20)], [1200, 630]);
    for (const channel of ['telegram', 'max']) await access(join(output, `assets/contact-${channel}.svg`));
  });
}

test('Идентификаторы решений и кейсов уникальны в своих справочниках', () => {
  for (const records of [solutions, caseStudies]) {
    const slugs = records.map(item => item.slug);
    assert.equal(new Set(slugs).size, slugs.length);
    for (const slug of slugs) assert.match(slug, /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/);
  }
  const serviceIds = new Set(products.map(product => product.slug));
  for (const study of caseStudies) assert.ok(serviceIds.has(study.product), study.slug);
});

test('Сборка аналитики требует утверждённые URL и версию согласия при включении любого счётчика', async (t) => {
  const output = await mkdtemp(join(await realpath(tmpdir()), 'perki-analytics-'));
  t.after(() => rm(output, { recursive: true, force: true }));
  for (const flag of ['ANALYTICS_METRIKA_PUBLIC', 'ANALYTICS_GOOGLE_PUBLIC']) {
    await assert.rejects(run(process.execPath, [builder, '--output', output], {
      env: { ...process.env, ANALYTICS_METRIKA_PUBLIC: '', ANALYTICS_GOOGLE_PUBLIC: '', [flag]: 'true',
        ANALYTICS_CONSENT_VERSION: '', ANALYTICS_CONSENT_URL: '' },
    }), /ANALYTICS_CONSENT_VERSION/);
  }
});

test('Согласие и один локальный загрузчик покрывают все страницы решений', async (t) => {
  const output = await mkdtemp(join(await realpath(tmpdir()), 'perki-analytics-'));
  t.after(() => rm(output, { recursive: true, force: true }));
  await run(process.execPath, [builder, '--output', output], {
    env: { ...process.env, SITE_URL: 'https://owner.github.io/perki/',
      ANALYTICS_METRIKA_PUBLIC: 'true', ANALYTICS_GOOGLE_PUBLIC: 'true',
      ANALYTICS_CONSENT_VERSION: 'preview-1', ANALYTICS_CONSENT_URL: 'https://example.test/analytics-consent' },
  });
  for (const path of indexed) {
    const page = await readFile(join(output, !path || path.endsWith('/') ? path + 'index.html' : path), 'utf8');
    assert.equal([...page.matchAll(/src="[^"]*assets\/analytics\.mjs\?v=/g)].length, 1, path);
    assert.ok(page.includes(`data-page-location="https://owner.github.io/perki/${path}"`), path);
    assert.match(page, /id="analytics-consent"[^>]+hidden/);
    assert.match(page, /<meta name="referrer" content="no-referrer">/);
    assert.match(page, /name="metrika"/);
    assert.match(page, /name="google"/);
    assert.doesNotMatch(page, /checked|googletagmanager\.com|mc\.yandex\.ru/, path);
  }
  const legacy = await readFile(join(output, legacyPath, 'index.html'), 'utf8');
  assert.ok(legacy.includes('url=../../products/service-map/'));
  assert.doesNotMatch(legacy, /analytics\.mjs|analytics-consent/);
  await access(join(output, 'assets/analytics.mjs'));
});

test('Публикация через Pages блокируется при флагах сбора данных или превью', async t => {
  const cwd = await mkdtemp(join(tmpdir(), 'perki-pages-'));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const env = { ...process.env, GITHUB_ACTIONS: 'true', PERKI_REVIEW: 'false', SITE_URL: 'https://perki.tech',
    LEAD_FORM_PUBLIC: 'false', ANALYTICS_METRIKA_PUBLIC: 'false', ANALYTICS_GOOGLE_PUBLIC: 'false' };
  const publish = overrides => run(process.execPath, [builder, '--output', 'dist'], { cwd, env: { ...env, ...overrides } });
  for (const flag of ['LEAD_FORM_PUBLIC', 'ANALYTICS_METRIKA_PUBLIC', 'ANALYTICS_GOOGLE_PUBLIC', 'PERKI_REVIEW']) {
    await assert.rejects(publish({ [flag]: 'true', SITE_URL: 'http://localhost:7901' }), /Публикация PERKI 3.1/);
  }
  await assert.rejects(access(join(cwd, 'dist')), { code: 'ENOENT' });
  await publish({});
  const page = await readFile(join(cwd, 'dist', 'estimate', 'index.html'), 'utf8');
  assert.match(page, /estimate-ui\.mjs/);
  assert.doesNotMatch(page, /noindex|lead-form\.mjs|analytics\.mjs/);
});
