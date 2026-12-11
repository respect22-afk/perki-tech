import { createHash, createHmac, randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { isIP } from 'node:net';
import { DatabaseSync } from 'node:sqlite';
import { leadLimits, utmKeys, validContact, contactMethods, contactErrors } from '../assets/lead-shared.mjs';
import { leadSchedule } from '../src/lead-schedule.mjs';
import { products } from '../src/site.mjs';

const productTitles = new Map(products.map(({slug, title}) => [slug, title]));
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const bodyLimit = 20000;
const tenMinutes = 600000;
const clockFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: leadSchedule.timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const dateFormat = new Intl.DateTimeFormat('ru-RU', {
  timeZone: leadSchedule.timeZone, dateStyle: 'medium', timeStyle: 'medium',
});

export function replyMessage(date) {
  const time = clockFormat.format(date);
  const reply = time >= leadSchedule.closes
    ? `Ответим завтра после ${leadSchedule.opens} МСК.`
    : time < leadSchedule.opens
      ? `Ответим сегодня после ${leadSchedule.opens} МСК.`
      : `Ответим в течение ${leadSchedule.replyMinutes} минут.`;
  return `Спасибо! Ваша заявка получена. ${reply}`;
}

class LeadError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function bounded(value, max, label, multiline = false) {
  const invalid = multiline ? /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/ : /[\u0000-\u001F\u007F]/;
  if (typeof value !== 'string' || value.length > max || invalid.test(value)) {
    throw new LeadError(`Проверьте поле «${label}».`);
  }
  return value.trim();
}

function parseLead(body, origin, consentVersion) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || typeof body.id !== 'string' || !uuid.test(body.id)) {
    throw new LeadError('Запрос не содержит корректного номера заявки.');
  }
  if (body.website !== '') throw new LeadError('Проверка формы не пройдена.');
  if (body.consent !== true || body.consentVersion !== consentVersion) {
    throw new LeadError('Подтвердите актуальное согласие. При необходимости обновите страницу.');
  }
  const name = bounded(body.name, leadLimits.name, 'Имя');
  if (!name) throw new LeadError('Укажите имя.');
  const company = bounded(body.company ?? '', leadLimits.company, 'Название компании');
  const message = bounded(body.message, leadLimits.message, 'Описание задачи', true);
  if (!message) throw new LeadError('Опишите задачу.');
  if (body.product !== '' && !productTitles.has(body.product)) throw new LeadError('Выберите продукт из списка.');
  let page;
  try {
    const url = new URL(bounded(body.page, 2048, 'Страница'));
    if (url.origin !== origin || url.username || url.password) throw new Error();
    page = url.origin + url.pathname;
  } catch {
    throw new LeadError('Не удалось определить страницу отправки.');
  }
  if ('phone' in body || 'email' in body) {
    const phone = bounded(body.phone === undefined ? '' : body.phone, leadLimits.contact, 'Телефон');
    const email = bounded(body.email === undefined ? '' : body.email, leadLimits.contact, 'Электронная почта');
    const [error] = Object.values(contactErrors(phone, email));
    if (error) throw new LeadError(error);
    return { name, company, phone, email, product: body.product, message, consentVersion, page };
  }

  // Keep the legacy payload shape so an existing request ID can still be retried.
  if (!validContact(body.method, body.contact)) throw new LeadError('Укажите телефон или электронную почту.');
  let source = '';
  if (body.source) {
    try {
      const ref = new URL(bounded(body.source, 255, 'Источник'));
      if (['http:', 'https:'].includes(ref.protocol) && !ref.username && !ref.password) source = ref.origin;
    } catch { throw new LeadError('Не удалось определить источник отправки.'); }
  }
  const utm = Object.fromEntries(utmKeys.flatMap(key => {
    const value = bounded(body.utm?.[key] ?? '', leadLimits.utm, key);
    return value ? [[key, value]] : [];
  }));
  return { name, company, city: bounded(body.city, leadLimits.city, 'Город'),
    method: body.method, contact: body.contact.trim(), product: body.product, message,
    consentVersion, page, source, utm };
}

export function leadEmail(lead, id, occurred, from, to) {
  const title = productTitles.get(lead.product) ?? 'Общее обращение';
  const legacy = 'method' in lead;
  const email = legacy ? lead.method === 'email' && lead.contact : lead.email;
  return {
    from, to, replyTo: email ? { address: email, name: '' } : undefined,
    subject: `PERKI | Новая заявка | ${title}`,
    messageId: `<${id}@perki.tech>`,
    date: occurred,
    text: [
      `Номер заявки: ${id}`, `Поступила: ${dateFormat.format(occurred)} МСК`,
      `Имя: ${lead.name}`, `Компания: ${lead.company || '—'}`,
      ...(legacy ? [`Город: ${lead.city || '—'}`, `Способ связи: ${contactMethods[lead.method]}`, `Контакт: ${lead.contact}`]
        : [`Телефон: ${lead.phone || '—'}`, `Электронная почта: ${lead.email || '—'}`]),
      `Продукт: ${title}`, `Описание задачи:\n${lead.message}`, `Страница: ${lead.page}`,
      ...(legacy ? [`Источник: ${lead.source || 'Прямой или неизвестный'}`,
        ...Object.entries(lead.utm || {}).map(([key, value]) => `${key}: ${value}`)] : []),
    ].join('\n'),
  };
}

function openStore(file) {
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; PRAGMA secure_delete = ON;
    CREATE TABLE IF NOT EXISTS leads (
      id TEXT PRIMARY KEY, digest TEXT NOT NULL, received INTEGER NOT NULL,
      attempted INTEGER NOT NULL, state TEXT NOT NULL, payload TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS leads_received ON leads(received);
    CREATE TABLE IF NOT EXISTS limits (
      bucket TEXT NOT NULL, window INTEGER NOT NULL, count INTEGER NOT NULL,
      PRIMARY KEY(bucket, window)
    );`);
  return db;
}

async function readJson(req) {
  if (Number(req.headers['content-length']) > bodyLimit) throw new LeadError('Данные заявки слишком большие.', 413);
  let size = 0;
  const chunks = [];
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > bodyLimit) {
      req.resume();
      throw new LeadError('Данные заявки слишком большие.', 413);
    }
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new LeadError('Не удалось прочитать данные заявки.'); }
}

export function createLeadServer({
  database, origins, consentVersion, retainDays, deliver, from, to,
  trustProxy = false, now = () => new Date(), report = console.error,
}) {
  const db = openStore(database);
  const allowed = new Set(origins);
  const rateSecret = randomBytes(32);
  const rate = db.prepare(`INSERT INTO limits VALUES (?, ?, 1)
    ON CONFLICT(bucket, window) DO UPDATE SET count = count + 1 RETURNING count`);
  const insert = db.prepare("INSERT OR IGNORE INTO leads VALUES (?, ?, ?, ?, 'sending', ?)");
  const select = db.prepare('SELECT digest, received, attempted, state FROM leads WHERE id = ?');
  const retry = db.prepare("UPDATE leads SET state = 'sending', attempted = ? WHERE id = ? AND state = 'retryable'");
  const update = db.prepare("UPDATE leads SET state = ? WHERE id = ? AND state = 'sending'");
  const pruneLimits = db.prepare('DELETE FROM limits WHERE window < ?');
  const pruneLeads = db.prepare("DELETE FROM leads WHERE received < ? AND attempted < ? AND state != 'sending'");
  let lastCleanup;

  function cleanup(time) {
    const window = Math.floor(time / tenMinutes);
    if (window === lastCleanup) return window;
    const cutoff = time - retainDays * 86400000;
    db.prepare("UPDATE leads SET state = 'review' WHERE state = 'sending' AND attempted < ?").run(time - 120000);
    pruneLeads.run(cutoff, cutoff);
    pruneLimits.run(window - 1);
    lastCleanup = window;
    return window;
  }
  const cleanupTimer = setInterval(() => {
    try { cleanup(now().getTime()); }
    catch { report('lead storage cleanup failed'); }
  }, tenMinutes).unref();

  const server = createServer({ requestTimeout: 25000 }, async (req, res) => {
    const origin = req.headers.origin;
    const permitted = allowed.has(origin);
    const send = (status, data, extra = {}) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', Vary: 'Origin',
        ...(permitted ? { 'Access-Control-Allow-Origin': origin } : {}), ...extra });
      res.end(data === undefined ? undefined : JSON.stringify(data));
    };
    try {
      if (req.url !== '/leads') return send(404, { message: 'Адрес не найден.' });
      if (!permitted) return send(403, { message: 'Эта страница не может отправлять заявки.' });
      if (req.method === 'OPTIONS') return send(204, undefined, { 'Access-Control-Allow-Methods': 'POST',
        'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '600' });
      if (req.method !== 'POST') return send(405, { message: 'Используйте форму заявки.' }, { Allow: 'POST, OPTIONS' });
      if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') {
        return send(415, { message: 'Формат данных не поддерживается.' });
      }

      const time = now().getTime();
      const window = cleanup(time);
      const forwarded = req.headers['x-perki-client-ip'];
      const ip = trustProxy && typeof forwarded === 'string' && isIP(forwarded) ? forwarded : req.socket.remoteAddress;
      const bucket = createHmac('sha256', rateSecret).update(ip || 'unknown').digest('hex');
      if (rate.get(bucket, window).count > 10 || rate.get('all', window).count > 100) {
        return send(429, { message: 'Слишком много попыток. Попробуйте через несколько минут.' }, { 'Retry-After': '600' });
      }

      const body = await readJson(req);
      const lead = parseLead(body, origin, consentVersion);
      const id = body.id.toLowerCase();
      const payload = JSON.stringify(lead);
      const digest = createHash('sha256').update(payload).digest('hex');
      const claimed = insert.run(id, digest, time, time, payload).changes === 1;
      const row = select.get(id);
      const receipt = () => ({ ok: true, id, message: replyMessage(now()) });
      if (row.digest !== digest) return send(409, { message: 'Номер заявки уже связан с другими данными. Обновите страницу.' });
      if (row.state === 'sent') return send(200, receipt());
      const inReview = 'Отправка требует проверки. Сохраните номер заявки ' + id + ' для обращения в PERKI.';
      if (row.state === 'review' || (row.state === 'sending' && !claimed && time - row.attempted >= 120000)) {
        return send(503, { message: inReview });
      }
      if (!claimed && (row.state !== 'retryable' || retry.run(time, id).changes !== 1)) {
        return send(409, { message: 'Заявка обрабатывается. Повторите проверку чуть позже.' });
      }

      try {
        await deliver(leadEmail(lead, id, new Date(row.received), from, to));
      } catch (error) {
        const safeToRetry = Number.isInteger(error?.responseCode) && error.responseCode >= 400 && error.responseCode < 600
          || ['CONN', 'EHLO', 'HELO', 'STARTTLS', 'AUTH', 'MAIL FROM', 'RCPT TO'].includes(error?.command);
        update.run(safeToRetry ? 'retryable' : 'review', id);
        report(`lead delivery ${id}: ${safeToRetry ? 'retryable' : 'review'}`);
        return send(503, { message: safeToRetry ? 'Почтовый сервер не принял заявку. Поля сохранены. Повторите отправку.' : inReview });
      }
      if (update.run('sent', id).changes !== 1) throw new Error('Unconfirmed delivery state');
      return send(201, receipt());
    } catch (error) {
      if (error instanceof LeadError) return send(error.status, { message: error.message });
      report('lead request processing failed');
      return send(503, { message: 'Сервис временно недоступен. Поля сохранены. Повторите отправку.' });
    }
  });
  server.on('close', () => { clearInterval(cleanupTimer); db.close(); });
  return server;
}
