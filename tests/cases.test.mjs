import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { products } from '../src/site.mjs';
import { solutions } from '../src/solutions.mjs';
import { caseStudies } from '../src/cases.mjs';
const read = path => readFile(new URL('../' + path + 'index.html', import.meta.url), 'utf8');

test('Порядок разделов, один переход на карточку и страницы решений', async () => {
  const home = await read('');
  assert.deepEqual([...home.matchAll(/data-block="([^"]+)"/g)].map(m=>m[1]),
    ['navigation','hero','process','insights','tasks','solutions','cost','terms','faq','about','contact','footer']);
  const cards = [...home.matchAll(/<article class="cf-service"[^>]*>([\s\S]*?)<\/article>/g)];
  assert.equal(cards.length, 8);
  const links = new Set();
  for (const [, card] of cards) {
    assert.equal(card.match(/<a /g).length,1);
    const [, link] = card.match(/href="([^"]+)"[^>]*>Как это работает<\/a>/);
    links.add(link);
    assert.ok(solutions.some(item => link === 'products/'+item.slug+'/'));
  }
  assert.equal(links.size, 8);
  for (const path of ['', 'estimate/', ...solutions.map(item=>'products/'+item.slug+'/')]) {
    const html = await read(path);
    assert.doesNotMatch(html, /демо|кейс|data-lab|data-calculator|data-showcase|#demo|cf-proof|(?:cases|demos)\//i);
    if(path.startsWith('products/')) assert.match(html,/Кому подойдёт[\s\S]*Результат для бизнеса[\s\S]*Как это работает[\s\S]*Возможности/);
  }
});
test('Старые адреса содержат только переходы без индексации', async () => {
  const routes = [['cases/','#solutions'], ...caseStudies.map(c=>['cases/'+c.slug+'/', 'products/'+c.product+'/']),
    ...products.map(p=>['demos/'+p.slug+'/', 'products/'+p.slug+'/']),
    ...['products','demos'].map(d=>[d+'/project-map/','products/service-map/'])];
  for (const [path, target] of routes) {
    const html = await read(path);
    assert.match(html,/noindex, follow/);
    const url = html.match(/refresh" content="0;url=([^"]+)"/)[1];
    assert.equal(new URL(url,'https://perki.tech/'+path).href,'https://perki.tech/'+target);
    assert.doesNotMatch(html, /<script|data-lab|<article/);
  }
});
