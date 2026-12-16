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

test('Пять разделов на всех маршрутах, почта и контактные действия', async()=>{
 for(const path of ['index.html','privacy.html','estimate/index.html',...products.map(p=>'products/'+p.slug+'/index.html')]){
 const page=await read(path);
 const prefix=path==='index.html'?'':path==='privacy.html'?'./':path==='estimate/index.html'?'../':'../../';
 for(const id of ['id="nav"','class="footer-nav"']){
 const nav=page.split(id)[1].split('</nav>')[0];
 assert.deepEqual([...nav.matchAll(/href="([^"]+)"/g)].map(m=>m[1]).slice(0,5),['tasks','solutions','process','cost','about'].map(x=>prefix+'#'+x),path)
 }
 assert.match(page,/hello@perki\.tech/);assert.doesNotMatch(page,/mailto:|lead-form|perki\.edition/);
 assert.equal(page.includes('class="founder"'),path==='index.html');
 }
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
