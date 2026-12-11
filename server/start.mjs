import { isAbsolute } from 'node:path';
import { contacts } from '../src/contacts.mjs';
import { createLeadServer } from './leads.mjs';
import { createSMTPDelivery } from './smtp.mjs';

function required(key) {
  const value = process.env[key]?.trim();
  if (!value) throw new Error(`Настройте ${key}.`);
  return value;
}

const database = required('LEAD_DB_PATH');
if (!isAbsolute(database)) throw new Error('LEAD_DB_PATH должен быть абсолютным путём вне папки сайта.');
const consentVersion = required('LEAD_CONSENT_VERSION');
if (!/^[\w.-]{1,60}$/.test(consentVersion)) throw new Error('Неверная версия согласия.');
const retainDays = Number(required('LEAD_RETENTION_DAYS'));
if (!Number.isSafeInteger(retainDays) || retainDays < 1) throw new Error('Укажите срок хранения заявок в целых днях.');
const origins = required('LEAD_ORIGINS').split(',').map(value => {
  const url = new URL(value.trim());
  if (url.protocol !== 'https:' || url.href !== url.origin + '/') throw new Error('Укажите разрешённые HTTPS-origin.');
  return url.origin;
});
const smtpPort = Number(required('SMTP_PORT'));
if (![465, 587].includes(smtpPort)) throw new Error('Выберите SMTP через TLS на порту 465 или STARTTLS на 587.');
const port = Number(process.env.LEAD_PORT || 8788);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Неверный порт LEAD_PORT.');

process.umask(0o077);
const { email } = contacts;
const deliver = createSMTPDelivery({
  host: required('SMTP_HOST'), port: smtpPort, secure: smtpPort === 465, requireTLS: true,
  auth: { user: required('SMTP_USER'), pass: required('SMTP_PASS') },
  connectionTimeout: 5000, greetingTimeout: 5000, socketTimeout: 12000,
  disableFileAccess: true, disableUrlAccess: true,
}, email);
const server = createLeadServer({ database, origins, consentVersion, retainDays, deliver,
  from: { name: 'PERKI', address: email }, to: email, trustProxy: process.env.LEAD_TRUST_PROXY === '1' });
server.listen(port, '127.0.0.1', () => console.log(`PERKI leads: 127.0.0.1:${port}`));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close());
