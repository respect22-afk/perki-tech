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
const indexed = ['', ...products.map(({ slug }) => `products/${slug}/`), 'privacy.html', ...caseRoutes];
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
const messengerLinks = messengerChannels.map(([channel, , url]) => [channel, url]);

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
    assert.deepEqual((await readdir(output)).sort(), ['assets', 'cases', 'demos', 'index.html', 'privacy.html', 'products', 'robots.txt', 'sitemap.xml']);
    const sitemap = await read('sitemap.xml');
    assert.deepEqual([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url), indexed.map(path => address + path));
    assert.ok((await read('robots.txt')).includes(`Sitemap: ${address}sitemap.xml`));

    for (const [path, html] of pages) {
      assert.doesNotMatch(html, /id="analytics-consent"|assets\/analytics\.mjs|googletagmanager\.com|mc\.yandex\.ru/, path);
      assert.doesNotMatch(html, /href="(?:tel|mailto):|data-contact-channel="phone"|"telephone":/, path);
      const canonical = address + (unindexed.get(path) ?? path);
      assert.ok(html.includes(`rel="canonical" href="${canonical}"`), path);
      assert.equal(html.includes('name="robots" content="noindex, follow"'), unindexed.has(path), path);
      if (path !== legacyPath) {
        assert.ok(html.includes('property="og:site_name" content="PERKI"'), path);
        assert.ok(html.includes(`property="og:url" content="${canonical}"`), path);
        const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
        for (const [, url] of JSON.stringify(schema).matchAll(/"(?:url|item|@id)":"([^"]+)"/g)) {
          assert.ok(url.startsWith(address) || messengerUrls.includes(url), `${path} → ${url}`);
        }
        const studios = schema['@graph'].filter(node => node['@type'] === 'ProfessionalService');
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
      if (!unindexed.has(path)) {
        const footer = html.match(/<footer[^>]*>([\s\S]+?)<\/footer>/)?.[1];
        assert.ok(footer, path);
        assert.ok(footer.includes(`data-email-address>${contacts.email}<`), path);
        assert.match(footer, /data-copy-email/, path);
        assert.deepEqual([...footer.matchAll(/data-contact-channel="([^"]+)" href="([^"]+)" target="_blank" rel="noopener noreferrer"/g)]
          .map(([, channel, url]) => [channel, url]), messengerLinks, path);
        if (html.includes('id="contact"')) {
          assert.deepEqual([...html.split('<footer')[0].matchAll(/data-contact-channel="([^"]+)" href="([^"]+)"/g)]
            .map(([, channel, url]) => [channel, url]), messengerLinks, path);
        }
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
    for (const channel of ['telegram', 'max']) await access(join(output, `assets/contact-${channel}.svg`));
    for (const { lab } of products) await access(join(output, `assets/labs/${lab}.js`));
  });
}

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
