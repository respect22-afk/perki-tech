import { copyFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { brand, products } from './src/site.mjs';
import { caseCatalog, caseStudies } from './src/cases.mjs';
import { caseDemo, caseListing, casePath, caseStory, otherCases, productCaseLinks } from './src/case-sections.mjs';
import { contacts } from './src/contacts.mjs';
import { escapeHTML, heading } from './src/html.mjs';
import { insights } from './src/insights.mjs';
import { needsList, serviceList, estimateTypes, estimateLink, kworkLink } from './src/customer-first.mjs';
import { estimateTitle, estimateDescription, estimateBody } from './src/estimate-page.mjs';
import { interfacePreview } from './src/previews.mjs';
import { leadSchedule } from './src/lead-schedule.mjs';
import { analyticsOptions, analyticsPanel, analyticsPrivacy, analyticsSettings } from './src/analytics.mjs';

const root = new URL('./', import.meta.url);
const [outputFlag, outputPath, ...extraArgs] = process.argv.slice(2);
if (outputFlag !== undefined && (outputFlag !== '--output' || !outputPath?.trim() || extraArgs.length)) {
  throw new Error('Использование: node build.mjs [--output <папка>]');
}
const output = outputPath ? pathToFileURL(resolve(outputPath) + sep) : root;
const siteURL = new URL(process.env.SITE_URL ?? brand.siteURL);
const localHTTP = siteURL.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(siteURL.hostname);
if ((!localHTTP && siteURL.protocol !== 'https:') || siteURL.username || siteURL.password || siteURL.search || siteURL.hash) {
  throw new Error('SITE_URL должен содержать адрес сайта HTTPS без логина, пароля, параметров и якоря. HTTP доступен для локальной сборки.');
}
const siteBase = siteURL.origin + siteURL.pathname.replace(/\/+$/, '');
const review = process.env.PERKI_REVIEW === 'true';
if (review && (!localHTTP || !outputPath)) {
  throw new Error('Для закрытого превью PERKI_REVIEW укажите локальный SITE_URL и отдельный --output.');
}

const telegramChat = contacts.telegram ? new URL(contacts.telegram) : null;
if (telegramChat) {
  telegramChat.searchParams.set('text', contacts.telegramDraft);
  telegramChat.search = telegramChat.search.replaceAll('+', '%20');
}
const messengerChannels = [
  { channel: 'telegram', name: 'Telegram', url: contacts.telegram, href: telegramChat?.href, icon: true },
  { channel: 'max', name: 'MAX', url: contacts.max, icon: true },
  { channel: 'whatsapp', name: 'WhatsApp Business', url: contacts.whatsapp },
].filter(({ url }) => url);
const founder = {
  '@type': 'Person', '@id': siteBase + '/#founder',
  name: 'Рамиль', image: siteBase + '/assets/founder-portrait.webp',
  jobTitle: 'Основатель PERKI', knowsAbout: ['Управление продажами', 'Логистика', 'B2B', 'B2C'],
  worksFor: { '@id': siteBase + '/#studio' },
};
const studio = {
  '@type': 'Organization', '@id': siteBase + '/#studio', name: brand.name, slogan: brand.slogan,
  description: 'Студия цифровых решений для бизнеса', areaServed: 'RU', url: siteBase + '/',
  email: contacts.email, logo: siteBase + '/assets/favicon-512.png',
  sameAs: [contacts.telegram, contacts.max].filter(Boolean),
  contactPoint: messengerChannels.map(({ name, url }) => ({ '@type': 'ContactPoint', name, url, contactType: 'sales' })),
};

const read = (path) => readFile(new URL(path, root), 'utf8');
const write = (path, content) => writeFile(new URL(path, output), content);
// The existing Pages job uploads dist. Stop before writing it if a repository
// variable would unexpectedly enable collection or expose a review build.
const pagesRelease = process.env.GITHUB_ACTIONS === 'true' && outputPath && resolve(outputPath) === resolve('dist');
const collectionFlags = ['LEAD_FORM_PUBLIC', 'ANALYTICS_METRIKA_PUBLIC', 'ANALYTICS_GOOGLE_PUBLIC'];
if (pagesRelease && (review || collectionFlags.some(key => process.env[key] === 'true'))) {
  throw new Error('Публикация PERKI 3.1 требует отключённой аналитики, формы и режима превью.');
}
const analytics = analyticsOptions(review ? {} : process.env);
const showLeadForm = !review && process.env.LEAD_FORM_PUBLIC === 'true';
const leadTemplate = showLeadForm ? await read('src/lead-form.html') : '';
const leadConfig = {
  endpoint: process.env.LEAD_ENDPOINT || '',
  policy: process.env.LEAD_POLICY_URL || '',
  consent: process.env.LEAD_CONSENT_URL || '',
  version: process.env.LEAD_CONSENT_VERSION || '',
};
if (showLeadForm) {
  if (!Object.values(leadConfig).every(Boolean)) {
    throw new Error('Для публикации формы заполните LEAD_ENDPOINT, LEAD_POLICY_URL, LEAD_CONSENT_URL и LEAD_CONSENT_VERSION.');
  }
  for (const key of ['endpoint', 'policy', 'consent']) {
    const url = new URL(leadConfig[key]);
    const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if ((url.protocol !== 'https:' && !(localHTTP && loopback && url.protocol === 'http:'))
      || url.username || url.password || url.search || url.hash) {
      throw new Error('Для формы укажите публичные URL с HTTPS. HTTP допустим для локальной проверки.');
    }
    leadConfig[key] = url.href;
  }
  if (!/^[\w.-]{1,60}$/.test(leadConfig.version) || leadConfig.policy === leadConfig.consent) {
    throw new Error('Укажите версию согласия и отдельный адрес его текста.');
  }
}
const labFiles = await readdir(new URL('assets/labs/', root));
const labSheets = labFiles.filter(file => file.endsWith('.css'));
const labScripts = labFiles.filter(file => file.endsWith('.js')).sort().map(file => `labs/${file}`);
const labSources = await Promise.all(labScripts.map(file => read('assets/' + file)));
const pageAssets = [
  'edition.css', 'app.js', 'labs.js', 'styles.css', 'labs.css', 'showcase.js', 'interface-preview.css', 'product-showcase.css', 'hero-showcase.css',
  'case-studies.css', 'customer-first.css', 'project-estimate.mjs', 'founder-portrait.webp',
  ...(showLeadForm ? ['lead-form.mjs', 'lead-shared.mjs'] : []),
  ...(analytics.enabled ? ['analytics.mjs', 'analytics.css'] : []),
  ...labSheets.map(file => 'labs/' + file),
];
const revisions = new Map(await Promise.all(pageAssets.map(async (file) => {
  const hash = createHash('sha256').update(await readFile(new URL('assets/' + file, root)));
  if (file === 'labs.js') for (const source of labSources) hash.update('\n').update(source);
  if (file === 'lead-form.mjs') hash.update(await read('assets/lead-shared.mjs'));
  return [file, hash.digest('hex').slice(0, 10)];
})));
const asset = (prefix, file) => `${prefix}assets/${file}?v=${revisions.get(file)}`;

const icons = prefix => `<link rel="icon" type="image/png" sizes="96x96" href="${prefix}assets/favicon-96.png">
  <link rel="apple-touch-icon" sizes="180x180" href="${prefix}assets/apple-touch-icon.png">`;

if (output.href !== root.href) {
  await mkdir(new URL('assets/labs/', output), { recursive: true });
  await copyFile(new URL('favicon.ico', root), new URL('favicon.ico', output));
  const iconFiles = [16, 32, 48, 96, 192, 512].map(size => `favicon-${size}.png`);
  await Promise.all([...iconFiles, 'apple-touch-icon.png', ...pageAssets, ...labScripts, 'labs/land.svg', 'contact-telegram.svg', 'contact-max.svg', 'perki-share.png'].map((file) =>
    copyFile(new URL('assets/' + file, root), new URL('assets/' + file, output))));
}

// Run before the first stylesheet, including on the legacy redirect.
const restoreEdition = `<script>try {
  if (localStorage.getItem('perki.edition') === 'copper') document.documentElement.dataset.edition = 'copper';
} catch {}</script>`;

const editionSwitch = `<button hidden type="button" class="edition-switch" data-edition-switch aria-label="Включить медную тему">
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
    <path class="moon" d="M20.9 14.2A9.2 9.2 0 0 1 9.8 3.1a9.2 9.2 0 1 0 11.1 11.1Z"/>
    <g class="sun"><circle cx="12" cy="12" r="4.3"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4.2 4.2l2.2 2.2m11.2 11.2 2.2 2.2M4.2 19.8l2.2-2.2M17.6 6.4l2.2-2.2"/></g>
  </svg>
</button>`;

function wordmark(home) {
  return `<a class="wordmark" href="${home}" aria-label="${escapeHTML(brand.name)} — главная">${escapeHTML(brand.wordmark)}<span aria-hidden="true">.</span></a>`;
}

function footer(home = './', prefix = '', { contactsInFooter = false, product } = {}) {
  return `<footer class="footer" data-block="footer">
  <div class="wrap footer__grid">
    ${wordmark(home)}
    <p>${escapeHTML(brand.slogan)}</p>
    <nav aria-label="Навигация в подвале">

      <a href="${home}#about">О PERKI</a>
      <a href="${home}#tasks">Бизнес-задачи</a>
      <a href="${home}#solutions">Решения</a>
      <a href="${prefix}cases/">Кейсы</a>
      <a href="${home}#insights">Бизнес и технологии</a>
      <a href="${home}#contact">Контакты</a>
      ${estimateLink(prefix, estimateTypes[product?.slug], 'Калькулятор стоимости', product?.slug)}
      <a href="${prefix}privacy.html">Конфиденциальность</a>${analytics.enabled ? '\n      ' + analyticsSettings : ''}
    </nav>
    ${contactsInFooter ? `<div class="footer__contacts" role="group" aria-label="Контакты PERKI">
      ${contactOptions()}
    </div>` : ''}
    <small>© <span id="year">${new Date().getFullYear()}</span> ${escapeHTML(brand.name)}. Информация на сайте не является публичной офертой.</small>
  </div>
</footer>`;
}

function heroShowcase() {
  const slides = products.filter(product => product.showcase);
  return `<div class="hero-showcase" data-showcase role="region" aria-label="Витрина продуктов PERKI">
  <div class="hero-showcase__stage" id="hero-interface">
    ${slides.map(({ slug, title, preview }, index) => `<article class="hero-showcase__slide" data-showcase-slide data-title="${heading(title)}"${index ? ' hidden' : ''}>
      <div class="hero-showcase__screen">
        ${interfacePreview(preview)}
        <a class="hero-showcase__target" href="products/${slug}/" aria-label="${escapeHTML(title)}"></a>
      </div>
    </article>`).join('\n    ')}
  </div>
  <div class="hero-showcase__controls" data-showcase-controls hidden>
    <div class="hero-showcase__choices" aria-label="Выбор продукта" role="group">
      ${slides.map(({ showcase }, index) => `<button type="button" data-showcase-choice aria-pressed="${index === 0}" aria-controls="hero-interface">${escapeHTML(showcase)}</button>`).join('')}
    </div>
    <button type="button" data-showcase-motion aria-label="Пауза — остановить автоматическую смену">Пауза</button>
  </div>
  <p class="hero-showcase__caption" data-showcase-caption><a class="text-link" data-showcase-link href="products/${slides[0].slug}/">${heading(slides[0].title)}</a><span>Интерфейс демо</span></p>
  <p class="hero-showcase__status" data-showcase-status aria-live="polite" aria-atomic="true"></p>
</div>`;
}

function breadcrumbs(items) {
  return `<nav class="crumbs" aria-label="Хлебные крошки"><ol>${items.map(({ name, href }) =>
    `<li>${href ? `<a href="${href}">${escapeHTML(name)}</a>` : `<span aria-current="page">${escapeHTML(name)}</span>`}</li>`
  ).join('')}</ol></nav>`;
}

function breadcrumbSchema(items) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map(({ name, path }, index) => ({
      '@type': 'ListItem', position: index + 1, name, item: siteBase + path,
    })),
  };
}

function primaryHeader(prefix = '', {
  current = '', currentType = 'location', contact = prefix + '#contact',
  actionLabel = 'Обсудить задачу', actionTarget = contact,
} = {}) {
  const links = [

    ['tasks', prefix + '#tasks', 'Бизнес-задачи'],
    ['solutions', prefix + '#solutions', 'Решения'],
    ['cases', prefix + 'cases/', 'Кейсы'],
    ['process', prefix + '#process', 'Как работаем'],
    ['insights', prefix + '#insights', 'Бизнес и технологии'],
    ['about', prefix + '#about', 'О PERKI'],
  ];
  return `<header class="topbar" data-block="navigation">
  <div class="wrap topbar__inner">
    <div class="brand-controls">${wordmark(prefix || '#top')}${editionSwitch}</div>
    <nav class="primary-nav" id="primary-nav" aria-label="Основная навигация">
      ${links.map(([section, href, label]) => `<a href="${href}"${section === 'cases' ? ' class="primary-nav__cases"' : ''}${section === current ? ` aria-current="${currentType}"` : ''}>${heading(label)}</a>`).join('\n      ')}
    </nav>
    <div class="topbar__actions">
      <a class="btn topbar__cta" href="${actionTarget}">${actionLabel}</a>

      ${messengerLinks({ compact: true })}
    </div>
  </div>
  <div class="scroll-progress" data-scroll-progress hidden aria-hidden="true"></div>
</header>`;
}

function page({ title, description, path, body, prefix = '', schema, lab, embed = false, showcase = false, lead = false, caseStyles = false, estimate = false, ogType = 'website', tracking }) {
  const canonical = escapeHTML(siteBase + path);
  const shareImage = escapeHTML(siteBase + '/assets/perki-share.png');
  const graph = embed ? schema : [...schema, path === '/' ? { ...studio, founder: { '@id': founder['@id'] } } : studio];
  const metadata = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 2).replaceAll('<', '\\u003c');
  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  ${restoreEdition}
  <meta name="viewport" content="width=device-width, initial-scale=1">${analytics.enabled ? '\n  <meta name="referrer" content="no-referrer">' : ''}
  <title>${escapeHTML(title)}</title>
  <meta name="description" content="${escapeHTML(description)}">
  ${review || embed ? '<meta name="robots" content="noindex, follow">' : ''}
  <link rel="canonical" href="${canonical}">
  <meta property="og:type" content="${ogType}">
  <meta property="og:locale" content="ru_RU">
  <meta property="og:site_name" content="${escapeHTML(brand.name)}">
  <meta property="og:title" content="${escapeHTML(title)}">
  <meta property="og:description" content="${escapeHTML(description)}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${shareImage}">
  <meta property="og:image:type" content="image/png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="PERKI — Усиливаем бизнес технологиями">
  <meta name="twitter:card" content="summary_large_image">
  ${icons(prefix)}
  <link rel="stylesheet" href="${prefix}assets/theme.css">
  <link rel="stylesheet" href="${asset(prefix, 'styles.css')}">
  <link rel="stylesheet" href="${asset(prefix, 'labs.css')}">${analytics.enabled ? `\n  <link rel="stylesheet" href="${asset(prefix, 'analytics.css')}">
  <script type="module" src="${asset(prefix, 'analytics.mjs')}"></script>` : ''}
  ${showcase ? `<link rel="stylesheet" href="${asset(prefix, 'interface-preview.css')}">
  <link rel="stylesheet" href="${asset(prefix, 'product-showcase.css')}">
  <link rel="stylesheet" href="${asset(prefix, 'hero-showcase.css')}">
  <script src="${asset(prefix, 'showcase.js')}" defer></script>` : ''}
  ${caseStyles ? `<link rel="stylesheet" href="${asset(prefix, 'case-studies.css')}">` : ''}
  ${labSheets.filter(file => file === lab + '.css').map(file =>
    `<link rel="stylesheet" href="${asset(prefix, 'labs/' + file)}">`).join('\n  ')}

  <link rel="stylesheet" href="${asset(prefix, 'edition.css')}">
  <link rel="stylesheet" href="${asset(prefix, 'customer-first.css')}">
  ${estimate ? `<script type="module" src="${asset(prefix, 'project-estimate.mjs')}"></script>` : ''}
  <script src="${asset(prefix, 'app.js')}" defer></script>
  ${lead ? `<script type="module" src="${asset(prefix, 'lead-form.mjs')}"></script>` : ''}
  ${lab ? `<script type="module" src="${asset(prefix, 'labs.js')}"></script>` : ''}
  <script type="application/ld+json">${metadata}</script>
</head>
<body id="top"${embed ? ' class="lab-embed"' : ''}>
<a href="#main" class="skip-link">К содержанию</a>
${body}${analytics.enabled ? '\n' + (embed ? analyticsSettings + '\n' : '') + analyticsPanel(analytics, {
    ...tracking, title, url: siteBase + (tracking.path ?? path),
  }) : ''}
</body>
</html>
`;
}

function leadForm(product) {
  const options = ['<option value="">Не выбрано</option>', ...products.map(({slug, title}) =>
    `<option value="${escapeHTML(slug)}"${slug === product?.slug ? ' selected' : ''}>${escapeHTML(title)}</option>`)];
  const policies = `<a class="text-link policy-link ym-disable-tracklink" target="_blank" rel="noopener" href="${escapeHTML(leadConfig.consent)}">Текст согласия</a>
       <a class="text-link policy-link ym-disable-tracklink" target="_blank" rel="noopener" href="${escapeHTML(leadConfig.policy)}">Политика конфиденциальности</a>`;
  return leadTemplate
    .replace('{{LEAD_ENDPOINT}}', () => escapeHTML(leadConfig.endpoint))
    .replace('{{LEAD_CONSENT_VERSION}}', escapeHTML(leadConfig.version))
    .replace('{{LEAD_PRODUCTS}}', options.join('\n            '))
    .replace('{{LEAD_POLICIES}}', () => policies);
}

function emailContact() {
  return `<div class="contact-address ym-disable-clickmap" data-email-copy>
    <div class="contact-address__row">
      <span class="contact-email" data-email-address>${escapeHTML(contacts.email)}</span>
      <button class="contact-copy" type="button" data-copy-email aria-label="Скопировать адрес электронной почты" hidden>Скопировать</button>
    </div>
    <p class="contact-copy-status" data-copy-status role="status"></p>
  </div>`;
}

function emailShortcut() {
  return `<div class="mail-shortcut ym-disable-clickmap" data-email-copy>
    <button class="contact-link contact-link--icon-only" type="button" data-copy-email hidden
      aria-label="Скопировать почту PERKI" title="Скопировать почту PERKI">
      <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
        <path d="M2 4.5h20v15H2zM2 5l10 8L22 5"/>
      </svg>
    </button>
    <div class="mail-notice">
      <span data-copy-status role="status"></span>
      <span data-email-address hidden>${escapeHTML(contacts.email)}</span>
    </div>
  </div>`;
}

function messengerLinks({ compact = false } = {}) {
  const channels = compact ? messengerChannels.filter(({ icon }) => icon) : messengerChannels;
  if (!channels.length) return '';
  return `<div class="contact-links${compact ? ' contact-links--compact' : ''} ym-disable-clickmap" role="group" aria-label="Связь с PERKI">${compact ? emailShortcut() : ''}${channels.map(({ channel, name, url, href = url, icon }) =>
    `<a class="contact-link${compact ? ' contact-link--icon-only' : ''} ym-disable-tracklink" data-contact-channel="${channel}" href="${escapeHTML(href)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHTML(name)} (откроется в новой вкладке)"${compact ? ` title="${escapeHTML(name)}"` : ''}>${icon ? '<span class="contact-link__icon" aria-hidden="true"></span>' : ''}${compact ? '' : escapeHTML(name)}</a>`).join('')}</div>`;
}

function contactOptions() {
  return `<div class="contact-options">
    ${emailContact()}
    ${messengerLinks()}
  </div>`;
}

function contactSection(product, { homepage = false, estimateType = '' } = {}) {
  const { opens, closes, timeZone, replyMinutes } = leadSchedule;
  return `<section class="section ${product ? 'section--line' : 'section--dark'} section--compact${homepage ? ' cf-contact-home' : ''}" id="contact" data-block="contact" aria-labelledby="contact-title">
    <div class="wrap section-grid">

      <h2 id="contact-title">${homepage ? 'Вы знаете свой бизнес. Мы помогаем сделать его эффективнее с помощью технологий.' : 'Обсудим вашу задачу'}</h2>
      <div class="contact-details">
        <p class="intro">${homepage ? 'Необязательно знать, какой инструмент вам нужен. Расскажите, что хотите изменить, улучшить или автоматизировать. Начнём с малого.' : 'Расскажите, какой процесс хотите улучшить. Вместе определим, с чего начать, и согласуем объём, срок и стоимость.'}</p>
        ${homepage ? '<a class="btn" href="#contact-options">Обсудить задачу <span aria-hidden="true">↗</span></a>' : ''}
        ${estimateType ? `<p>${estimateLink('../../', estimateType, 'Рассчитать аналогичный проект', product.slug)}</p>` : ''}

        <div class="contact-panel" id="contact-options">
          ${contactOptions()}
          <p class="contact-hours">Ежедневно с ${opens} до ${closes} МСК</p>
          <p class="contact-response" data-contact-status data-opens="${opens}" data-closes="${closes}" data-time-zone="${timeZone}" data-reply-minutes="${replyMinutes}">В рабочее время отвечаем в течение ${replyMinutes} минут.</p>
        </div>
        ${product ? kworkLink(product.slug) : ''}
      </div>
      ${showLeadForm ? `<div class="lead-area ym-disable-clickmap">${leadForm(product)}</div>` : ''}
    </div>
  </section>`;
}

function labShell(product, { standalone = false } = {}) {
  const lab = escapeHTML(product.lab);
  return `<div class="lab-shell">
    <div class="lab-shell__bar"><div class="brand-controls"><span class="demo-wordmark">${escapeHTML(brand.wordmark)}<span>.</span></span>${standalone ? editionSwitch : ''}</div><p>${escapeHTML(product.title)}</p><strong>Демо</strong>${standalone ? messengerLinks({ compact: true }) : ''}</div>
    <div class="lab-shell__body lab-${lab} ym-disable-clickmap ym-disable-tracklink" data-lab="${lab}" data-lab-live data-initial="${escapeHTML(product.variant || '')}">
      <p>Интерфейс загружается.</p>
      <noscript><p>Для интерактивного интерфейса нужен JavaScript. Описание продукта доступно на странице.</p></noscript>
    </div>
    ${!standalone ? `<p class="cf-standalone-actions">${estimateLink('../../', estimateTypes[product.slug], 'Хочу похожее решение', product.slug)}</p>` : ''}
  </div>`;
}

function productDemo(product) {
  return `<section class="section section--blue" id="demo" data-block="product-demo" aria-labelledby="demo-title">
    <div class="wrap">
      <div class="section-heading">
        <h2 id="demo-title">Попробуйте демо</h2>
        <div class="product-demo__guide">
          <ol>${product.demoSteps.map(step => `<li>${escapeHTML(step)}</li>`).join('')}</ol>
          <p class="lab-note">Данные вымышлены. Чтобы начать заново, нажмите «Сбросить демо».</p>
        </div>
      </div>
      ${labShell(product)}
    </div>
  </section>`;
}

function productPage(product) {
  const home = '../../';
  const path = `/products/${product.slug}/`;
  const adaptation = '#contact';
  const items = [
    { name: 'Главная', href: home, path: '/' },
    { name: 'Решения', href: home + '#solutions', path: '/#solutions' },
    { name: product.title, path },
  ];
  const introStyle = { 'manager-desk': ' inner-hero--desk', calculators: ' inner-hero--calculation' }[product.slug] ?? '';
  const body = `${primaryHeader(home, { current: 'solutions', contact: adaptation, actionLabel: 'Обсудить задачу' })}
<main id="main">
  <section class="section inner-hero${introStyle}" data-block="product-intro">
    <div class="wrap">
      ${breadcrumbs(items)}
      <p class="kicker">${escapeHTML(product.category)}</p>
      <h1>${heading(product.title)}</h1>
      <div class="section-heading">
        <p class="intro">${escapeHTML(product.summary)}</p>

        <div class="actions"><a class="btn" href="${adaptation}">Обсудить задачу</a><a class="text-link" href="#demo">Попробовать демо</a>${estimateLink(home, estimateTypes[product.slug], undefined, product.slug)}</div>
      </div>
      <dl class="product-facts">
        <div><dt>Кому подойдёт</dt><dd>${escapeHTML(product.audience)}</dd></div>
        <div><dt>Результат для бизнеса</dt><dd>${escapeHTML(product.outcome)}</dd></div>
      </dl>
    </div>
  </section>
  ${productDemo(product)}
  <section class="section" id="scenario" data-block="product-features">
    <div class="wrap section-grid">
      <div>
        <h2>Как это работает</h2>
        <p class="intro">${escapeHTML(product.task)}</p>
        <div class="product-notes"><h3>Пример</h3><p class="intro">${escapeHTML(product.scenario)}</p></div>
      </div>
      <div>
        <h3>Возможности</h3>
        <ul class="feature-list">${product.features.map((feature) => `<li>${escapeHTML(feature)}</li>`).join('')}</ul>
        <div class="faq-list product-notes">${product.notes.map(([question, answer]) => `<details><summary>${escapeHTML(question)}</summary><p>${escapeHTML(answer)}</p></details>`).join('')}</div>
        ${productCaseLinks(product, home)}
      </div>
    </div>
  </section>
  ${contactSection(product)}
  <section class="section section--dark" data-block="product-links">
    <div class="wrap section-grid">
      <h2>Другие решения</h2>
      <ul class="feature-list">${products.filter((item) => item !== product).map((item) => `<li><a class="text-link" href="../${item.slug}/">${escapeHTML(item.title)}</a></li>`).join('')}</ul>
    </div>
  </section>
</main>
${footer(home, home, { product })}`;
  return page({ title: `${product.title} — ${brand.name}`, description: product.description, path, prefix: home, body,
    lab: product.lab, lead: showLeadForm, tracking: { type: 'service', service: product.slug }, schema: [
    { '@type': 'WebPage', name: product.title, description: product.description, url: siteBase + path, inLanguage: 'ru' },
    breadcrumbSchema(items),
  ] });
}

const home = (await read('src/home.html'))
  .replace('{{PRIMARY_HEADER}}', primaryHeader())
  .replace('{{FOUNDER_TITLE}}', escapeHTML(founder.name))
  .replace('{{FOUNDER_IMAGE}}', asset('./', 'founder-portrait.webp'))
  .replace('{{NEEDS}}', needsList())
  .replace('{{SERVICES}}', serviceList())
  .replace('{{HERO_SHOWCASE}}', heroShowcase())

  .replace('{{DEMOS}}', `<div class="cf-demo-grid">${products.map(product => `<article class="cf-demo-card" data-product-card>
    <h3>${escapeHTML(product.title)}</h3><p>${escapeHTML(product.summary)}</p>
    <div class="actions"><a class="text-link" href="products/${product.slug}/#demo">Попробовать демо</a><a class="text-link" href="products/${product.slug}/">О продукте</a></div>
  </article>`).join('')}</div>`)
  .replace('{{CASE_LISTING}}', caseListing())
  .replace('{{INSIGHTS}}', insights.map(({ title, summary }) => `<article><h3>${heading(title)}</h3><p>${escapeHTML(summary)}</p></article>`).join('\n'))

  .replace('{{ESTIMATE_FAQ}}', estimateLink('', '', 'Калькулятор стоимости'))
  .replace('{{CONTACT_SECTION}}', contactSection(undefined, { homepage: true }));

const homePage = page({
  title: `${brand.name} — ${brand.slogan}`,

  description: 'PERKI — независимая студия цифровых решений для бизнеса. Помогаем сократить ручную работу, упростить расчёты и отчётность, автоматизировать процессы или создать сайт.',
  path: '/',
  tracking: { type: 'home' },
  body: home + footer(),
  showcase: true,
  lead: showLeadForm,
  caseStyles: true,
  schema: [
    founder,
    { '@type': 'WebSite', name: brand.name, url: siteBase + '/', inLanguage: 'ru', publisher: { '@id': siteBase + '/#studio' } },
    { '@type': 'ItemList', name: 'Цифровые решения', itemListElement: products.map(({ slug, title }, index) => ({ '@type': 'ListItem', position: index + 1, name: title, url: `${siteBase}/products/${slug}/` })) },
  ],
});

const casesPath = '/cases/';
const catalogItems = [{ name: 'Главная', href: '../', path: '/' }, { name: 'Кейсы', path: casesPath }];
const casesPage = page({
  title: `Кейсы из практики B2B — ${brand.name}`,
  description: caseCatalog.description,
  path: casesPath,
  tracking: { type: 'case_catalog' },
  prefix: '../',
  caseStyles: true,
  body: primaryHeader('../', { current: 'cases', currentType: 'page' }) +
    `<main id="main">${caseListing('../', { catalog: true, crumbs: breadcrumbs(catalogItems) })}</main>` +
    footer('../', '../', { contactsInFooter: true }),
  schema: [
    { '@type': 'CollectionPage', name: 'Кейсы PERKI', description: caseCatalog.description, url: siteBase + casesPath, inLanguage: 'ru',
      mainEntity: { '@id': siteBase + casesPath + '#list' } },
    { '@type': 'ItemList', '@id': siteBase + casesPath + '#list', name: 'Кейсы',
      itemListElement: caseStudies.map((study, index) => ({
        '@type': 'ListItem', position: index + 1, name: study.title, url: siteBase + casePath(study),
      })) },
    breadcrumbSchema(catalogItems),
  ],
});

function casePage(study) {
  const home = '../../';
  const path = casePath(study);
  const product = products.find(({ slug }) => slug === study.product);
  const items = [{ name: 'Главная', href: home, path: '/' },
    { name: 'Кейсы', href: '../', path: casesPath }, { name: study.title, path }];
  const body = primaryHeader(home, { current: 'cases', contact: '#contact' }) + `<main id="main">
  ${caseStory(study, home, breadcrumbs(items))}

  ${caseDemo(study, product, home, labShell(product))}
  ${otherCases(study, home)}
  ${contactSection(product, { estimateType: estimateTypes[product.slug] })}
</main>${footer(home, home, { product })}`;

  return page({ title: `${study.title} — кейс ${brand.name}`, description: study.description, path, prefix: home, body,
    caseStyles: true, ogType: 'article', lab: product.lab, lead: showLeadForm,
    tracking: { type: 'case', service: product.slug, caseId: study.slug },
    schema: [
      { '@type': 'Article', headline: study.title, articleSection: 'Кейсы', description: study.description,
        url: siteBase + path, inLanguage: 'ru', mainEntityOfPage: { '@id': siteBase + path },
        publisher: { '@id': siteBase + '/#studio' },
        about: { '@type': 'WebPage', name: product.title, url: `${siteBase}/products/${product.slug}/` } },
      breadcrumbSchema(items),
    ],
  });
}

const privacyPath = '/privacy.html';
const privacyTitle = 'Политика конфиденциальности';
const privacyItems = [{ name: 'Главная', href: './', path: '/' }, { name: privacyTitle, path: privacyPath }];
const privacyPage = page({
  title: `${privacyTitle} — ${brand.name}`,
  description: 'Политика обработки персональных данных при обращении в PERKI.',
  path: privacyPath,
  tracking: { type: 'privacy' },
  body: primaryHeader('./', { actionLabel: 'На главную', actionTarget: './' }) + (await read('src/privacy.html'))
    .replace('{{BREADCRUMBS}}', breadcrumbs(privacyItems))
    .replace('{{PRIVACY_TEXT}}', () => showLeadForm
      ? `<p class="intro"><a class="text-link ym-disable-tracklink" href="${escapeHTML(leadConfig.policy)}">Открыть политику обработки персональных данных</a></p>`
      : `<p class="intro">Вопросы об обработке данных можно отправить по электронной почте.</p>${emailContact()}`)
    .replace('{{ANALYTICS_PRIVACY}}', () => analyticsPrivacy(analytics)) + footer('./', '', { contactsInFooter: true }),
  schema: [{ '@type': 'WebPage', name: privacyTitle, url: siteBase + privacyPath, inLanguage: 'ru' }, breadcrumbSchema(privacyItems)],
});

const theme = `/* Сгенерировано из src/site.mjs командой node build.mjs. */
:root {
  --white: ${brand.palette.white};
  --ink: ${brand.palette.ink};
  --accent: ${brand.palette.accent};
}
`;

await write('index.html', homePage);
async function writeEstimate() {
  const title = estimateTitle + ' — ' + brand.name;
  const path = '/estimate/';
  const items = [{ name: 'Главная', href: '../', path: '/' }, { name: 'Решения', href: '../#solutions', path: '/#solutions' }, { name: estimateTitle, path }];
  await mkdir(new URL('estimate/', output), { recursive: true });
  await write('estimate/index.html', page({
    title, description: estimateDescription, path, prefix: '../', estimate: true,
    body: primaryHeader('../', { contact: '#contact' }) + estimateBody(breadcrumbs(items), contactSection(), { review }) + footer('../', '../'),
    schema: [{ '@type': 'WebPage', name: estimateTitle, url: siteBase + path, inLanguage: 'ru' }, breadcrumbSchema(items)],
    tracking: { type: 'service' },
  }));
}
await writeEstimate();
await write('privacy.html', privacyPage);
await write('assets/theme.css', theme);
await write('assets/favicon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path fill="${brand.palette.ink}" d="M0 0h64v64H0z"/><text x="12" y="46" fill="${brand.palette.white}" font-family="Arial,sans-serif" font-weight="700" font-size="46">${escapeHTML(brand.wordmark[0])}</text><path fill="${brand.palette.accent}" d="M45 37h10v10H45z"/></svg>\n`);

async function writeDemo(product, slug = product.slug) {
  const directory = `products/${product.slug}/`;
  const embedDirectory = `demos/${slug}/`;
  await mkdir(new URL(embedDirectory, output), { recursive: true });
  await write(embedDirectory + 'index.html', page({
    title: `Демо: ${product.title} — ${brand.name}`,
    description: product.description,
    path: '/' + directory,

    body: `<main id="main"><h1 class="skip-link">${escapeHTML(product.title)}</h1>${labShell(product, { standalone: true })}
    <div class="cf-standalone-actions"><a class="text-link" href="../../#contact">Обсудить задачу</a><a class="text-link" href="../../${directory}">О продукте</a>
    ${estimateLink('../../', estimateTypes[product.slug], 'Хочу похожее решение', product.slug)}</div></main>`,
    prefix: '../../',
    schema: [{ '@type': 'WebPage', name: product.title, url: siteBase + '/' + directory, inLanguage: 'ru' }],
    lab: product.lab,
    embed: true,
    tracking: { type: 'demo', service: product.slug, path: '/' + embedDirectory },
  }));
}

for (const product of products) {
  const directory = `products/${product.slug}/`;
  await mkdir(new URL(directory, output), { recursive: true });
  await write(directory + 'index.html', productPage(product));
  await writeDemo(product);
}

const serviceProduct = products.find(product => product.slug === 'service-map');
const legacyTarget = '../service-map/?view=board#demo';
await mkdir(new URL('products/project-map/', output), { recursive: true });
await write('products/project-map/index.html', `<!doctype html>
<html lang="ru"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${analytics.enabled ? '\n<meta name="referrer" content="no-referrer">' : ''}
<meta name="robots" content="noindex, follow"><meta http-equiv="refresh" content="0;url=${legacyTarget}">
<link rel="canonical" href="${escapeHTML(siteBase)}/products/service-map/">
${icons("../../")}
${restoreEdition}
<link rel="stylesheet" href="${asset('../../', 'edition.css')}">
<title>Карта объектов и график сервиса — ${escapeHTML(brand.name)}</title>
</head><body><main><p>План-график доступен на странице <a href="${legacyTarget}">Карты объектов и графика сервиса</a>.</p></main></body></html>
`);
await writeDemo({ ...serviceProduct, variant: 'board' }, 'project-map');

await mkdir(new URL('cases/', output), { recursive: true });
await write('cases/index.html', casesPage);
for (const study of caseStudies) {
  const directory = casePath(study).slice(1);
  await mkdir(new URL(directory, output), { recursive: true });
  await write(directory + 'index.html', casePage(study));
}

const paths = ['/', ...products.map(({ slug }) => `/products/${slug}/`), privacyPath, casesPath, ...caseStudies.map(casePath), '/estimate/'];
await write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${(review ? [] : paths).map((path) => `  <url><loc>${escapeHTML(siteBase + path)}</loc></url>`).join('\n')}
</urlset>
`);
await write('robots.txt', review ? `User-agent: *\nDisallow: /\n` : `User-agent: *\nAllow: /\nSitemap: ${siteBase}/sitemap.xml\n`);

console.log(`Собрано страниц: ${paths.length}`);
