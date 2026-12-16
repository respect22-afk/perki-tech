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
import { products } from '../src/site.mjs';

const run = promisify(execFile);
const builder = fileURLToPath(new URL('../build.mjs', import.meta.url));
const caseRoutes = ['cases/', ...caseStudies.map(({ slug }) => `cases/${slug}/`)];
const indexed = ['', ...products.map(({ slug }) => `products/${slug}/`), 'privacy.html', ...caseRoutes, 'estimate/'];
const embeds = new Map(products.map(({ slug }) => [`demos/${slug}/`, `products/${slug}/`]));
const legacyPath = 'products/project-map/';
embeds.set('demos/project-map/', 'products/service-map/');
const unindexed = new Map([...embeds, [legacyPath, 'products/service-map/']]);
const contactProfiles = [contacts.telegram, contacts.max];
const messengerChannels = [
  ['telegram', 'Telegram', contacts.telegram],
  ['max', 'MAX', contacts.max],
  ['whatsapp', 'WhatsApp Business', contacts.whatsapp],
].filter(([, , url]) => url);
const messengerUrls = messengerChannels.map(([, , url]) => url);
const contactDraft = 'Здравствуйте! Хочу обсудить задачу для моего бизнеса. Интересуют услуги PERKI.';
const messengerLinks = messengerChannels.map(([channel, , url]) => [
  channel, url, channel === 'telegram' ? contactDraft : null,
]);
const shortcutLinks = messengerLinks.filter(([channel]) => channel === 'telegram' || channel === 'max');
const contactLinksIn = html => [...html.matchAll(/data-contact-channel="([^"]+)" href="([^"]+)" target="_blank" rel="noopener noreferrer"/g)]
  .map(([, channel, href]) => {
    const url = new URL(href.replaceAll('&amp;', '&'));
    const text = url.searchParams.get('text');
    if (channel === 'telegram') url.searchParams.delete('text');
    return [channel, url.href, text];
  });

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
    const pages = new Map(await Promise.all([...indexed, ...unindexed.keys()].map(async path => [
      path, await read(!path || path.endsWith('/') ? `${path}index.html` : path),
    ])));
    assert.deepEqual((await readdir(output)).sort(), ['assets', 'cases', 'demos', 'estimate', 'favicon.ico', 'index.html', 'privacy.html', 'products', 'robots.txt', 'sitemap.xml']);
    const sitemap = await read('sitemap.xml');
    assert.deepEqual([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url), indexed.map(path => address + path));
    assert.ok((await read('robots.txt')).includes(`Sitemap: ${address}sitemap.xml`));

    for (const [path, html] of pages) {
      assert.doesNotMatch(html, /id="analytics-consent"|assets\/analytics\.mjs|googletagmanager\.com|mc\.yandex\.ru/, path);
      assert.doesNotMatch(html, /href="(?:tel|mailto):|data-contact-channel="phone"|"telephone":/, path);
      assert.doesNotMatch(html, /Форма заявки пока недоступна|id="lead-form"/, path);
      for (const [rel, file] of [['icon', 'favicon-96.png'], ['apple-touch-icon', 'apple-touch-icon.png']]) {
        const links = [...html.matchAll(/<link rel="([^"]+)"[^>]*href="([^"]+)"/g)].filter(match => match[1].split(' ').includes(rel));
        assert.equal(links.length, 1, path);
        assert.equal(new URL(links[0][2], address + path).href, address + 'assets/' + file, path);
      }
      const canonical = address + (unindexed.get(path) ?? path);
      assert.ok(html.includes(`rel="canonical" href="${canonical}"`), path);
      assert.equal(html.includes('name="robots" content="noindex, follow"'), unindexed.has(path), path);
      if (path !== legacyPath) {
        assert.ok(html.includes('property="og:site_name" content="PERKI"'), path);
        assert.ok(html.includes(`property="og:url" content="${canonical}"`), path);
        assert.ok(html.includes(`property="og:image" content="${address}assets/perki-share.png"`), path);
        assert.match(html, /property="og:image:width" content="1200"/, path);
        assert.match(html, /property="og:image:height" content="630"/, path);
        const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
        for (const [, url] of JSON.stringify(schema).matchAll(/"(?:url|item|@id)":"([^"]+)"/g)) {
          assert.ok(url.startsWith(address) || messengerUrls.includes(url), `${path} → ${url}`);
        }
        const studios = schema['@graph'].filter(node => node['@type'] === 'Organization');
        assert.equal(studios.length, unindexed.has(path) ? 0 : 1, path);
        if (studios.length) {
          const [studio] = studios;
          assert.equal(studio['@id'], address + '#studio', path);
          assert.equal(studio.email, contacts.email, path);
          assert.deepEqual(studio.sameAs, contactProfiles, path);
          assert.deepEqual(studio.contactPoint.map(point => [point['@type'], point.name, point.url]),
            messengerChannels.map(([, name, url]) => ['ContactPoint', name, url]), path);
        }
      }
      assert.ok(html.indexOf("localStorage.getItem('perki.edition')") > 0, path);
      assert.ok(html.indexOf("localStorage.getItem('perki.edition')") < html.indexOf('<link rel="stylesheet"'), path);
      assert.equal([...html.matchAll(/data-edition-switch/g)].length, path === legacyPath ? 0 : 1, path);
      if (!unindexed.has(path)) {
        const header = html.match(/<header class="topbar"[^>]*>([\s\S]+?)<\/header>/)?.[1];
        assert.ok(header, path);
        assert.deepEqual(contactLinksIn(header), shortcutLinks, path);
        assert.ok(header.indexOf('topbar__cta') < header.indexOf('data-contact-channel'), path);
        assert.match(header, /title="Telegram"/, path);
        assert.match(header, /title="MAX"/, path);
        const footer = html.match(/<footer[^>]*>([\s\S]+?)<\/footer>/)?.[1];
        assert.ok(footer, path);
        assert.match(header, /data-copy-email/, path);
        assert.match(header, /data-copy-status role="status"/, path);
        const contact = html.match(/<section[^>]* id="contact"[^>]*>([\s\S]+?)<\/section>/)?.[1];
        const panel = contact || footer;
        assert.ok(panel.includes(`data-email-address>${contacts.email}<`), path);
        assert.match(panel, /data-copy-email/, path);
        assert.deepEqual(contactLinksIn(panel), messengerLinks, path);
        if (contact) assert.doesNotMatch(footer, /data-copy-email|data-contact-channel/, path);
      }
      if (embeds.has(path)) assert.deepEqual(contactLinksIn(html), shortcutLinks, path);
      for (const [link] of html.matchAll(/<a [^>]+data-contact-channel="[^"]+"[^>]+>/g)) {
        assert.match(link, /ym-disable-tracklink/, path);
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
    assert.ok(pages.get('').includes('<title>PERKI — Усиливаем бизнес технологиями</title>'));
    const graph = path => JSON.parse(pages.get(path).match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1])['@graph'];
    const website = graph('').find(node => node['@type'] === 'WebSite');
    assert.equal(website.name, 'PERKI');
    assert.equal(website.publisher['@id'], address + '#studio');
    const founder = graph('').find(node => node['@type'] === 'Person');
    assert.equal(founder.name, 'Рамиль');
    assert.equal(founder.image, address + 'assets/founder-portrait.webp');
    assert.match(pages.get(''), /<img class="founder__portrait" src="\.\/assets\/founder-portrait\.webp\?v=[a-f0-9]+"[^>]+alt="Рамиль, основатель PERKI"/);
    await access(join(output, 'assets', 'founder-portrait.webp'));
    assert.equal(graph('').find(node => node['@type'] === 'Organization').founder['@id'], founder['@id']);
    for (const size of [16, 32, 48, 96, 180, 192, 512]) {
      const file = size === 180 ? 'apple-touch-icon' : `favicon-${size}`;
      const png = await readFile(join(output, 'assets', file + '.png'));
      assert.equal(png.readUInt32BE(16), size);
      assert.equal(png.readUInt32BE(20), size);
    }
    const catalogGraph = graph('cases/');
    assert.ok(catalogGraph.some(item => item['@type'] === 'CollectionPage' && item.url === address + 'cases/'));
    const caseList = catalogGraph.find(item => item['@type'] === 'ItemList');
    assert.deepEqual(caseList.itemListElement.map(item => item.url), caseRoutes.slice(1).map(path => address + path));
    const titles = indexed.map(path => pages.get(path).match(/<title>([^<]+)<\/title>/)[1]);
    const descriptions = indexed.map(path => pages.get(path).match(/<meta name="description" content="([^"]+)">/)[1]);
    assert.equal(new Set(titles).size, indexed.length);
    assert.equal(new Set(descriptions).size, indexed.length);
    for (const [index, study] of caseStudies.entries()) {
      const path = caseRoutes[index + 1];
      const html = pages.get(path);
      assert.match(html, /property="og:type" content="article"/);
      assert.ok(html.includes(`property="og:title" content="${study.title} — кейс PERKI"`), path);
      assert.ok(html.includes(`property="og:description" content="${study.description}"`), path);
      const [article, trail] = graph(path);
      assert.equal(article['@type'], 'Article');
      assert.equal(article.headline, study.title);
      assert.equal(article.mainEntityOfPage['@id'], address + path);
      assert.equal(article.about.url, `${address}products/${study.product}/`);
      assert.equal(article.publisher['@id'], address + '#studio');
      assert.equal(trail['@type'], 'BreadcrumbList');
      assert.deepEqual(trail.itemListElement.map(item => item.item), [address, address + 'cases/', address + path]);
    }
    await access(join(output, 'assets/labs/land.svg'));
    const share = await readFile(join(output, 'assets/perki-share.png'));
    assert.equal(share.subarray(12, 16).toString('ascii'), 'IHDR');
    assert.deepEqual([share.readUInt32BE(16), share.readUInt32BE(20)], [1200, 630]);
    for (const channel of ['telegram', 'max']) await access(join(output, `assets/contact-${channel}.svg`));
    for (const { lab } of products) await access(join(output, `assets/labs/${lab}.js`));
  });
}

test('Идентификаторы решений и кейсов уникальны в своих справочниках', () => {
  for (const records of [products, caseStudies]) {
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

test('Согласие и один локальный загрузчик покрывают страницы, кейсы и самостоятельные демо', async (t) => {
  const output = await mkdtemp(join(await realpath(tmpdir()), 'perki-analytics-'));
  t.after(() => rm(output, { recursive: true, force: true }));
  await run(process.execPath, [builder, '--output', output], {
    env: { ...process.env, SITE_URL: 'https://owner.github.io/perki/',
      ANALYTICS_METRIKA_PUBLIC: 'true', ANALYTICS_GOOGLE_PUBLIC: 'true',
      ANALYTICS_CONSENT_VERSION: 'preview-1', ANALYTICS_CONSENT_URL: 'https://example.test/analytics-consent' },
  });
  for (const path of [...indexed, ...embeds.keys()]) {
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
  assert.match(legacy, /url=\.\.\/service-map\/\?view=board#demo/);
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
  assert.match(page, /project-estimate\.mjs/);
  assert.doesNotMatch(page, /noindex|lead-form\.mjs|analytics\.mjs/);
});
