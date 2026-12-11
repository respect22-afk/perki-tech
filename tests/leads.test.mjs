import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:net';
import test from 'node:test';
import { validContact } from '../assets/lead-shared.mjs';
import { createLeadServer, leadEmail, replyMessage } from '../server/leads.mjs';
import { createSMTPDelivery } from '../server/smtp.mjs';
import { caseStudies } from '../src/cases.mjs';
import { products } from '../src/site.mjs';

const origin = 'https://perki.tech';
const to = 'hello@perki.tech';
const date = new Date('2026-12-12T17:59:59+03:00');
const version = 'test-v1';

function example(slug = '') {
  return {
    id: randomUUID(), name: 'Тестовый клиент', company: 'Пример', city: 'Москва',
    method: 'email', contact: 'visitor@example.test', product: slug, message: 'Синтетическая заявка',
    page: origin + (slug ? `/products/${slug}/` : '/'), source: 'https://example.test/a?token=omit',
    utm: { utm_source: 'tests', utm_medium: 'test', unexpected: 'ignore' }, consent: true, consentVersion: version, website: '',
  };
}

function currentExample({ product = '', path = '/', phone = '', email = 'visitor@example.test' } = {}) {
  return {
    id: randomUUID(), name: 'Тестовый клиент', company: 'Пример', phone, email,
    product, message: 'Синтетическая заявка', page: origin + path,
    consent: true, consentVersion: version, website: '',
  };
}

async function fixture(t, deliver, overrides = {}) {
  const server = createLeadServer({ database: ':memory:', origins: [origin], consentVersion: version, retainDays: 2,
    deliver, from: 'sender@example.test', to, now: () => date, report: () => {}, ...overrides });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const endpoint = `http://127.0.0.1:${server.address().port}/leads`;
  const post = (body, headers = {}) => fetch(endpoint, { method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
  return { endpoint, post };
}

test('Контакты проверяются по выбранному способу связи', () => {
  for (const phone of ['+7 (913) 123-45-67', '8 913 123 45 67', '9131234567', '+49 30 12345678', '+1 (415) 555-2671']) {
    assert.ok(validContact('phone', phone), phone);
    assert.ok(!validContact('email', phone), phone);
  }
  for (const email of ['visitor+test@example.test', 'Имя@пример.рф']) {
    assert.ok(validContact('email', email), email);
    assert.ok(!validContact('phone', email), email);
  }
  for (const invalid of ['', 'свяжитесь со мной', '+7 000 000 00 00', '+7913123456', '+7 () 913 123 45 67', '8 (913 1234567',
    'user@example', 'a..b@example.test', 'a@-example.test', 'a@ex ample.test', 'a@b..ru', 'a@b.ru@example.test', 'a@b.ru\r\nBcc: other@x.ru']) {
    assert.ok(!validContact('phone', invalid) && !validContact('email', invalid), invalid);
  }
});

test('Московское расписание одинаково в будни, субботу и воскресенье', () => {
  for (const day of ['2026-12-11', '2026-12-12', '2026-12-13']) {
    for (const [time, expectation] of [
      ['00:00:00', 'сегодня после 05:00'], ['04:59:59', 'сегодня после 05:00'],
      ['05:00:00', 'в течение 30 минут'], ['17:59:59', 'в течение 30 минут'],
      ['18:00:00', 'завтра после 05:00'], ['23:59:59', 'завтра после 05:00'],
    ]) assert.ok(replyMessage(new Date(`${day}T${time}+03:00`)).includes(expectation), `${day} ${time}`);
  }
});

test('Одиннадцать страниц доставляют письма в локальный SMTP с нужной темой и контактами', async t => {
  const mail = [];
  const smtp = createServer(socket => {
    let buffer = '';
    let reading = false;
    let data = [];
    socket.setEncoding('utf8');
    socket.write('220 perki-local.test ESMTP\r\n');
    socket.on('data', chunk => {
      buffer += chunk;
      while (buffer.includes('\r\n')) {
        const index = buffer.indexOf('\r\n');
        const line = buffer.slice(0, index);
        buffer = buffer.slice(index + 2);
        if (reading && line === '.') {
          mail.push(data.join('\r\n'));
          reading = false;
          data = [];
          socket.write('250 Queued locally\r\n');
        } else if (reading) {
          data.push(line);
        } else if (line === 'DATA') {
          reading = true;
          socket.write('354 Finish with dot\r\n');
        } else if (line === 'QUIT') socket.end('221 Bye\r\n');
        else socket.write('250 OK\r\n');
      }
    });
  });
  smtp.listen(0, '127.0.0.1');
  await once(smtp, 'listening');
  t.after(() => new Promise(resolve => smtp.close(resolve)));
  const smtpDeliver = createSMTPDelivery({ host: '127.0.0.1', port: smtp.address().port, ignoreTLS: true,
    connectionTimeout: 2500, socketTimeout: 2500 }, to);
  const messages = [];
  const deliver = async message => { await smtpDeliver(message); messages.push(message); };
  const { post } = await fixture(t, deliver);
  for (const product of [null, ...products]) {
    const body = example(product?.slug);
    const result = await post(body);
    assert.equal(result.status, 201);
    assert.deepEqual(await result.json(), { ok: true, id: body.id, message: replyMessage(date) });
    const message = messages.at(-1);
    assert.equal(message.subject, 'PERKI | Новая заявка | ' + (product?.title ?? 'Общее обращение'));
    assert.match(message.text, /Тестовый клиент[\s\S]+Пример[\s\S]+Москва/);
    assert.ok(message.text.includes(body.page));
    assert.match(message.text, /utm_source: tests/);
    assert.doesNotMatch(message.text, /token=omit|unexpected/);
    assert.match(mail.at(-1), /Reply-To: visitor@example\.test/i);
    assert.ok(mail.at(-1).includes(`Message-ID: <${body.id}@perki.tech>`));
  }
  assert.equal(mail.length, 7);
  assert.equal(leadEmail({ ...example(), method: 'phone' }, randomUUID(), date, 'sender@example.test', to).replyTo, undefined);
  const current = await fixture(t, deliver);
  for (const [index, study] of caseStudies.entries()) {
    const body = currentExample({ product: study.product, path: `/cases/${study.slug}/`,
      phone: index === 1 ? '' : '+7 (913) 123-45-67', email: index === 0 ? '' : 'visitor@example.test' });
    const result = await current.post(body);
    assert.equal(result.status, 201);
    assert.deepEqual(await result.json(), { ok: true, id: body.id, message: replyMessage(date) });
    const message = messages.at(-1);
    assert.equal(message.to, 'hello@perki.tech');
    assert.equal(message.subject, 'PERKI | Новая заявка | ' + products.find(item => item.slug === study.product).title);
    assert.equal(message.replyTo?.address || '', body.email);
    assert.ok(message.text.includes(`Телефон: ${body.phone || '—'}`));
    assert.ok(message.text.includes(`Электронная почта: ${body.email || '—'}`));
    assert.ok(message.text.includes(body.page));
    assert.doesNotMatch(message.text, /Источник|utm_|Город/);
    assert.match(mail.at(-1), /To: hello@perki\.tech/);
  }
  assert.equal(mail.length, 11);
});

test('API требует описание, минимум один корректный контакт и отдельное согласие', async t => {
  let delivered = 0;
  const { post } = await fixture(t, async () => { delivered += 1; });
  for (const changes of [
    { email: '', phone: '' }, { phone: '+7 000 000 00 00' },
    { email: null }, { email: 'ошибка', phone: '+7 (913) 123-45-67' },
    { message: ' \n ' }, { name: ' ' }, { consent: false },
  ]) {
    const response = await post({ ...currentExample(), ...changes });
    assert.equal(response.status, 400, JSON.stringify(changes));
    assert.notEqual((await response.json()).ok, true);
  }
  assert.equal(delivered, 0);
});

test('Повтор новой заявки использует подтверждение SMTP и актуальное московское расписание', async t => {
  let current = new Date('2026-12-12T17:59:59+03:00');
  let delivered = 0;
  const { post } = await fixture(t, async () => {
    delivered += 1;
    current = new Date('2026-12-12T18:00:01+03:00');
  }, { now: () => current });
  const body = currentExample();
  const first = await post(body);
  assert.equal(first.status, 201);
  assert.match((await first.json()).message, /^Спасибо! Ваша заявка получена\. Ответим завтра после 05:00 МСК\.$/);
  const retry = await post(body);
  assert.equal(retry.status, 200);
  assert.equal((await retry.json()).id, body.id);
  assert.equal(delivered, 1);
});

test('Сервер отклоняет спам, неверный origin, обязательные поля и устаревшее согласие', async t => {
  let delivered = 0;
  const { post, endpoint } = await fixture(t, async () => { delivered += 1; });
  const preflight = await fetch(endpoint, { method: 'OPTIONS', headers: { Origin: origin } });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-origin'), origin);
  const foreign = await post(example(), { Origin: 'https://example.test' });
  assert.equal(foreign.status, 403);
  assert.equal(foreign.headers.get('access-control-allow-origin'), null);
  for (const fields of [
    { website: 'bot.example.test' }, { name: ' ' }, { name: 'x'.repeat(91) }, { consent: false },
    { consentVersion: 'old' }, { contact: 'bad email' }, { method: 'phone' }, { product: 'fake' },
    { page: 'https://example.test/' }, { message: 'x'.repeat(2501) },
  ]) assert.equal((await post({ ...example(), ...fields })).status, 400, JSON.stringify(fields).slice(0, 100));
  assert.equal((await post(example())).status, 429);
  assert.equal(delivered, 0);
});

test('Одинаковые и одновременные запросы не создают повторного письма', async t => {
  let release;
  let markStarted;
  const started = new Promise(resolve => { markStarted = resolve; });
  const delivery = new Promise(resolve => { release = resolve; });
  let count = 0;
  const { post } = await fixture(t, async () => { count += 1; markStarted(); await delivery; });
  const body = example();
  const first = post(body);
  try {
    await started;
    const duplicate = await post(body);
    assert.equal(duplicate.status, 409);
  } finally { release(); }
  assert.equal((await first).status, 201);
  assert.equal((await post(body)).status, 200);
  assert.equal((await post({ ...body, name: 'Другое имя' })).status, 409);
  assert.equal(count, 1);
});

test('Явный отказ SMTP можно повторить, неопределённый результат оставляется на проверку', async t => {
  let attempts = 0;
  const { post } = await fixture(t, async message => {
    attempts += 1;
    if (attempts === 1) throw Object.assign(new Error('synthetic error'), { responseCode: 451 });
    if (message.text.includes('Неопределённый результат')) throw Object.assign(new Error('synthetic disconnect'), { command: 'DATA' });
  });
  const retryable = example();
  const failed = await post(retryable);
  assert.equal(failed.status, 503);
  assert.notEqual((await failed.json()).ok, true);
  assert.equal((await post(retryable)).status, 201);
  const uncertain = { ...example(), message: 'Неопределённый результат' };
  const ambiguous = await post(uncertain);
  assert.equal(ambiguous.status, 503);
  assert.ok((await ambiguous.json()).message.includes(uncertain.id));
  assert.equal((await post(uncertain)).status, 503);
  assert.equal(attempts, 3);
});
