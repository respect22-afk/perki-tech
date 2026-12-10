import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { access, mkdtemp, readFile, readdir, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { products } from '../src/site.mjs';

const run = promisify(execFile);
const builder = fileURLToPath(new URL('../build.mjs', import.meta.url));
const indexed = ['', 'privacy.html', ...products.map(({ slug }) => `products/${slug}/`)];
const embeds = new Map(products.map(({ slug }) => [`demos/${slug}/`, `products/${slug}/`]));
const legacyPath = 'products/project-map/';
embeds.set('demos/project-map/', 'products/service-map/');
const unindexed = new Map([...embeds, [legacyPath, 'products/service-map/']]);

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
    if (overrideSiteURL) env.SITE_URL = address;
    await run(process.execPath, [builder, '--output', output], { env });

    const base = new URL(address);
    const read = path => readFile(join(output, path), 'utf8');
    const pages = new Map(await Promise.all([...indexed, ...unindexed.keys()].map(async path => [
      path, await read(!path || path.endsWith('/') ? `${path}index.html` : path),
    ])));
    assert.deepEqual((await readdir(output)).sort(), ['assets', 'demos', 'index.html', 'privacy.html', 'products', 'robots.txt', 'sitemap.xml']);
    const sitemap = await read('sitemap.xml');
    assert.deepEqual([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url), [
      address, ...products.map(({ slug }) => `${address}products/${slug}/`), `${address}privacy.html`,
    ]);
    assert.ok((await read('robots.txt')).includes(`Sitemap: ${address}sitemap.xml`));

    for (const [path, html] of pages) {
      const canonical = address + (unindexed.get(path) ?? path);
      assert.ok(html.includes(`rel="canonical" href="${canonical}"`), path);
      assert.equal(html.includes('name="robots" content="noindex, follow"'), unindexed.has(path), path);
      if (path !== legacyPath) {
        assert.ok(html.includes('property="og:site_name" content="PERKI"'), path);
        assert.ok(html.includes(`property="og:url" content="${canonical}"`), path);
        const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
        for (const [, url] of JSON.stringify(schema).matchAll(/"(?:url|item|@id)":"([^"]+)"/g)) {
          assert.ok(url.startsWith(address), `${path} → ${url}`);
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
    await access(join(output, 'assets/labs/land.svg'));
    for (const { lab } of products) await access(join(output, `assets/labs/${lab}.js`));
  });
}
