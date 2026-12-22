import { decorate } from './src/decor.mjs';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { brand, products } from './src/site.mjs';
import { solutions } from './src/solutions.mjs';
import { caseStudies } from './src/cases.mjs';
import { contacts } from './src/contacts.mjs';
import { escapeHTML } from './src/html.mjs';
import { cards, taskCards, view } from './src/solution-view.mjs';
import { publicCatalog } from './src/scenarios.mjs';
import { estimateTitle, estimateDescription } from './src/estimate-page.mjs';
import { leadSchedule } from './src/lead-schedule.mjs';
import { analyticsOptions, analyticsPanel, analyticsPrivacy } from './src/analytics.mjs';

const root = new URL('./', import.meta.url);
const [outputFlag, outputPath, ...extraArgs] = process.argv.slice(2);
if (outputFlag !== undefined && (outputFlag !== '--output' || !outputPath?.trim() || extraArgs.length)) {
  throw new Error('Использование: node build.mjs [--output <папка>]');
}
const output = outputPath ? pathToFileURL(resolve(outputPath) + sep) : root;
const siteURL = new URL(process.env.SITE_URL ?? brand.siteURL);
const localHTTP =
  siteURL.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(siteURL.hostname);
if (
  (!localHTTP && siteURL.protocol !== 'https:') ||
  siteURL.username ||
  siteURL.password ||
  siteURL.search ||
  siteURL.hash
) {
  throw new Error(
    'SITE_URL должен содержать адрес сайта HTTPS без логина, пароля, параметров и якоря. HTTP доступен для локальной сборки.',
  );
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
  '@type': 'Person',
  '@id': siteBase + '/#founder',
  name: 'Рамиль',
  image: siteBase + '/assets/founder-portrait.webp',
  jobTitle: 'Основатель PERKI',
  knowsAbout: ['Управление продажами', 'Логистика', 'B2B', 'B2C'],
  worksFor: { '@id': siteBase + '/#studio' },
};
const studio = {
  '@type': 'Organization',
  '@id': siteBase + '/#studio',
  name: brand.name,
  description: brand.description,
  image: siteBase + '/assets/' + brand.shareImage,
  areaServed: 'RU',
  url: siteBase + '/',
  email: contacts.email,
  logo: siteBase + '/assets/favicon-512.png',
  sameAs: [contacts.telegram, contacts.max].filter(Boolean),
  contactPoint: messengerChannels.map(({ name, url }) => ({
    '@type': 'ContactPoint',
    name,
    url,
    contactType: 'sales',
  })),
};

const read = (path) => readFile(new URL(path, root), 'utf8');
const write = (path, content) => writeFile(new URL(path, output), content);
// The existing Pages job uploads dist. Stop before writing it if a repository
// variable would unexpectedly enable collection or expose a review build.
const pagesRelease =
  process.env.GITHUB_ACTIONS === 'true' && outputPath && resolve(outputPath) === resolve('dist');
const collectionFlags = ['LEAD_FORM_PUBLIC', 'ANALYTICS_METRIKA_PUBLIC', 'ANALYTICS_GOOGLE_PUBLIC'];
if (pagesRelease && (review || collectionFlags.some((key) => process.env[key] === 'true'))) {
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
    throw new Error(
      'Для публикации формы заполните LEAD_ENDPOINT, LEAD_POLICY_URL, LEAD_CONSENT_URL и LEAD_CONSENT_VERSION.',
    );
  }
  for (const key of ['endpoint', 'policy', 'consent']) {
    const url = new URL(leadConfig[key]);
    const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (
      (url.protocol !== 'https:' && !(localHTTP && loopback && url.protocol === 'http:')) ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    ) {
      throw new Error('Для формы укажите публичные URL с HTTPS. HTTP допустим для локальной проверки.');
    }
    leadConfig[key] = url.href;
  }
  if (!/^[\w.-]{1,60}$/.test(leadConfig.version) || leadConfig.policy === leadConfig.consent) {
    throw new Error('Укажите версию согласия и отдельный адрес его текста.');
  }
}
const pageAssets = [
  'app.js',
  'styles.css',
  'estimate-controls.css',
  'customer-first.css',
  'estimate-ui.mjs',
  'quote.mjs',
  'founder-portrait.webp',
  ...(showLeadForm ? ['lead-form.mjs', 'lead-shared.mjs'] : []),
  ...(analytics.enabled ? ['analytics.mjs', 'analytics.css'] : []),
];
const revisions = new Map(
  await Promise.all(
    pageAssets.map(async (file) => {
      const hash = createHash('sha256').update(await readFile(new URL('assets/' + file, root)));
      if (file === 'estimate-ui.mjs') hash.update(await read('assets/quote.mjs'));
      if (file === 'lead-form.mjs') hash.update(await read('assets/lead-shared.mjs'));
      return [file, hash.digest('hex').slice(0, 10)];
    }),
  ),
);
const asset = (prefix, file) => `${prefix}assets/${file}?v=${revisions.get(file)}`;

const icons = (
  prefix,
) => `<link rel="icon" type="image/png" sizes="96x96" href="${prefix}assets/favicon-96.png">
  <link rel="apple-touch-icon" sizes="180x180" href="${prefix}assets/apple-touch-icon.png">`;

if (output.href !== root.href) {
  await mkdir(new URL('assets/', output), { recursive: true });
  await copyFile(new URL('favicon.ico', root), new URL('favicon.ico', output));
  const iconFiles = [16, 32, 48, 96, 192, 512].map((size) => `favicon-${size}.png`);
  await Promise.all(
    [
      ...iconFiles,
      'apple-touch-icon.png',
      ...pageAssets,
      'contact-telegram.svg',
      'contact-max.svg',
      brand.shareImage,
    ].map((file) => copyFile(new URL('assets/' + file, root), new URL('assets/' + file, output))),
  );
}

// Run before the first stylesheet, including on the legacy redirect.

const bar = await read('src/bar.html'),
  foot = await read('src/footer.html');
function withContacts(html) {
  return html
    .replaceAll('{{MAX}}', escapeHTML(contacts.max))
    .replaceAll('{{TELEGRAM}}', escapeHTML(telegramChat.href))
    .replaceAll('{{EMAIL}}', escapeHTML(contacts.email));
}
function chrome(template, prefix) {
  return withContacts(template)
    .replaceAll('href="#', 'href="' + prefix + '#')
    .replace('{{PRIVACY}}', prefix + 'privacy.html');
}
function primaryHeader(prefix = '', estimate = false) {
  const html = chrome(bar, prefix);
  return estimate
    ? html.replace(
        'href="../#about" aria-label="Обсудить задачу"',
        'href="#result" id="header-discuss" aria-label="Обсудить задачу"',
      )
    : html;
}
function footer(prefix = '') {
  return chrome(foot, prefix) + '<div class="toast" hidden id="notice" role="status"></div>';
}
function breadcrumbs(items) {
  return `<nav class="crumbs" aria-label="Хлебные крошки"><ol>${items
    .map(
      ({ name, href }) =>
        `<li>${href ? `<a href="${href}">${escapeHTML(name)}</a>` : `<span aria-current="page">${escapeHTML(name)}</span>`}</li>`,
    )
    .join('')}</ol></nav>`;
}

function breadcrumbSchema(items) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map(({ name, path }, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name,
      item: siteBase + path,
    })),
  };
}

function page({
  title,
  description,
  path,
  body,
  prefix = '',
  schema,
  lead = false,
  estimate = false,
  ogType = 'website',
  tracking,
}) {
  const canonical = escapeHTML(siteBase + path);
  const shareImage = escapeHTML(siteBase + '/assets/' + brand.shareImage);
  const shareAlt = escapeHTML(brand.name + ' — ' + brand.positioning);
  const graph = [...schema, path === '/' ? { ...studio, founder: { '@id': founder['@id'] } } : studio];
  const metadata = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 2).replaceAll(
    '<',
    '\\u003c',
  );
  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">

  <meta name="viewport" content="width=device-width, initial-scale=1">${analytics.enabled ? '\n  <meta name="referrer" content="no-referrer">' : ''}
  <title>${escapeHTML(title)}</title>
  <meta name="description" content="${escapeHTML(description)}">
  ${review ? '<meta name="robots" content="noindex, follow">' : ''}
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
  <meta property="og:image:alt" content="${shareAlt}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHTML(title)}">
  <meta name="twitter:description" content="${escapeHTML(description)}">
  <meta name="twitter:image" content="${shareImage}">
  <meta name="twitter:image:alt" content="${shareAlt}">
  <meta name="theme-color" content="${brand.palette.ink}">
  ${icons(prefix)}

  <link rel="stylesheet" href="${asset(prefix, 'styles.css')}">
  ${estimate ? `<link rel="stylesheet" href="${asset(prefix, 'estimate-controls.css')}">` : ''}
  ${
    analytics.enabled
      ? `\n  <link rel="stylesheet" href="${asset(prefix, 'analytics.css')}">
  <script type="module" src="${asset(prefix, 'analytics.mjs')}"></script>`
      : ''
  }

  <link rel="stylesheet" href="${asset(prefix, 'customer-first.css')}">
  ${estimate ? `<script type="module" src="${asset(prefix, 'estimate-ui.mjs')}"></script>` : ''}
  <script src="${asset(prefix, 'app.js')}" defer></script>
  ${lead ? `<script type="module" src="${asset(prefix, 'lead-form.mjs')}"></script>` : ''}
  <script type="application/ld+json">${metadata}</script>
</head>
<body class="${estimate ? 'estimate-page' : path === '/' ? 'home-page' : 'solution-page'}" data-email="${escapeHTML(contacts.email)}">
${decorate(body)}${
    analytics.enabled
      ? '\n' +
        analyticsPanel(analytics, {
          ...tracking,
          title,
          url: siteBase + (tracking.path ?? path),
        })
      : ''
  }
</body>
</html>
`;
}

function leadForm(product) {
  const options = [
    '<option value="">Не выбрано</option>',
    ...solutions.map(
      ({ slug, title }) =>
        `<option value="${escapeHTML(slug)}"${slug === product?.slug ? ' selected' : ''}>${escapeHTML(title)}</option>`,
    ),
  ];
  const policies = `<a class="text-link policy-link ym-disable-tracklink" target="_blank" rel="noopener" href="${escapeHTML(leadConfig.consent)}">Текст согласия</a>
       <a class="text-link policy-link ym-disable-tracklink" target="_blank" rel="noopener" href="${escapeHTML(leadConfig.policy)}">Политика конфиденциальности</a>`;
  return leadTemplate
    .replace('{{LEAD_ENDPOINT}}', () => escapeHTML(leadConfig.endpoint))
    .replace('{{LEAD_CONSENT_VERSION}}', escapeHTML(leadConfig.version))
    .replace('{{LEAD_PRODUCTS}}', options.join('\n            '))
    .replace('{{LEAD_POLICIES}}', () => policies);
}

function productPage(product) {
  const path = '/products/' + product.slug + '/',
    prefix = '../../';
  const items = [
    { name: 'Главная', path: '/' },
    { name: 'Решения', path: '/#solutions' },
    { name: product.title, path },
  ];
  return page({
    title: product.title + ' — ' + brand.name,
    description: product.description,
    path,
    prefix,
    lead: showLeadForm,
    tracking: { type: 'service', service: product.slug },
    body: primaryHeader(prefix) + view(product) + (showLeadForm ? leadForm(product) : '') + footer(prefix),
    schema: [
      {
        '@type': 'WebPage',
        name: product.title,
        description: product.description,
        url: siteBase + path,
        inLanguage: 'ru',
      },
      breadcrumbSchema(items),
    ],
  });
}
const { opens, closes, timeZone, replyMinutes } = leadSchedule;
const home =
  primaryHeader() +
  withContacts(await read('src/home.html'))
    .replace('{{NEEDS}}', taskCards)
    .replace('{{SERVICES}}', cards)
    .replace('{{PORTRAIT}}', asset('', 'founder-portrait.webp'))
    .replace(
      '{{SCHEDULE}}',
      `<p class="schedule">Ежедневно с ${opens} до ${closes} МСК<br><span data-contact-status data-opens="${opens}" data-closes="${closes}" data-time-zone="${timeZone}" data-reply-minutes="${replyMinutes}"></span></p>`,
    ) +
  (showLeadForm ? leadForm() : '');
const homePage = page({
  title: `${brand.name} — ${brand.positioning}`,

  description: brand.description,
  path: '/',
  tracking: { type: 'home' },
  body: home + footer(),
  lead: showLeadForm,
  schema: [
    founder,
    {
      '@type': 'WebSite',
      description: brand.description,
      name: brand.name,
      url: siteBase + '/',
      inLanguage: 'ru',
      publisher: { '@id': siteBase + '/#studio' },
    },
    {
      '@type': 'ItemList',
      name: 'Цифровые решения',
      itemListElement: solutions.map(({ slug, title }, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: title,
        url: `${siteBase}/products/${slug}/`,
      })),
    },
  ],
});

const privacyPath = '/privacy.html';
const privacyTitle = 'Политика конфиденциальности';
const privacyItems = [
  { name: 'Главная', href: './', path: '/' },
  { name: privacyTitle, path: privacyPath },
];
const privacyPage = page({
  title: `${privacyTitle} — ${brand.name}`,
  description: 'Политика обработки персональных данных при обращении в PERKI.',
  path: privacyPath,
  tracking: { type: 'privacy' },
  body:
    primaryHeader('./') +
    (await read('src/privacy.html'))
      .replace('{{BREADCRUMBS}}', breadcrumbs(privacyItems))
      .replace('{{PRIVACY_TEXT}}', () =>
        showLeadForm
          ? `<p class="intro"><a class="text-link ym-disable-tracklink" href="${escapeHTML(leadConfig.policy)}">Открыть политику обработки персональных данных</a></p>`
          : `<p class="intro">Вопросы об обработке данных можно отправить по электронной почте.</p><button class="btn copy-email">${escapeHTML(contacts.email)}</button>`,
      )
      .replace('{{ANALYTICS_PRIVACY}}', () => analyticsPrivacy(analytics)) +
    footer('./'),
  schema: [
    { '@type': 'WebPage', name: privacyTitle, url: siteBase + privacyPath, inLanguage: 'ru' },
    breadcrumbSchema(privacyItems),
  ],
});

await write('index.html', homePage);
async function writeEstimate() {
  const title = estimateTitle + ' — ' + brand.name;
  const path = '/estimate/';
  const items = [
    { name: 'Главная', href: '../', path: '/' },
    { name: 'Решения', href: '../#solutions', path: '/#solutions' },
    { name: estimateTitle, path },
  ];
  await mkdir(new URL('estimate/', output), { recursive: true });
  await write(
    'estimate/index.html',
    page({
      title,
      description: estimateDescription,
      path,
      prefix: '../',
      estimate: true,
      body:
        primaryHeader('../', true) +
        withContacts(await read('src/estimate.html')) +
        (review ? '<div class="review">Закрытое превью · вилка +12% для проверки</div>' : '') +
        '<script type="application/json" data-estimate-data>' +
        JSON.stringify(review ? { ...publicCatalog, previewPercent: 12 } : publicCatalog).replaceAll(
          '<',
          '\\u003c',
        ) +
        '</script>' +
        footer('../'),
      schema: [
        { '@type': 'WebPage', name: estimateTitle, url: siteBase + path, inLanguage: 'ru' },
        breadcrumbSchema(items),
      ],
      tracking: { type: 'service' },
    }),
  );
}
await writeEstimate();
await write('privacy.html', privacyPage);

await write(
  'assets/favicon.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path fill="${brand.palette.ink}" d="M0 0h64v64H0z"/><text x="12" y="46" fill="${brand.palette.text}" font-family="Arial,sans-serif" font-weight="700" font-size="46">${escapeHTML(brand.wordmark[0])}</text><path fill="${brand.palette.accent}" d="M45 37h10v10H45z"/></svg>\n`,
);

for (const product of solutions) {
  const directory = `products/${product.slug}/`;
  await mkdir(new URL(directory, output), { recursive: true });
  await write(directory + 'index.html', productPage(product));
}

// GitHub Pages serves static files. Keep only a non-indexable handoff at retired URLs.
async function redirect(directory, slug) {
  const prefix = '../'.repeat(directory.split('/').length);
  const target = slug ? 'products/' + slug + '/' : '#solutions';
  await mkdir(new URL(directory + '/', output), { recursive: true });
  await write(
    directory + '/index.html',
    `<!doctype html>
<html lang="ru"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, follow">
<meta http-equiv="refresh" content="0;url=${prefix}${target}">
<link rel="canonical" href="${escapeHTML(siteBase)}/${slug ? target : ''}">
<title>Решения PERKI</title></head>
<body><main><a href="${prefix}${target}">Перейти к решению</a></main></body></html>\n`,
  );
}
await redirect('cases');
for (const { slug, product } of caseStudies) await redirect('cases/' + slug, product);
for (const { slug } of products) await redirect('demos/' + slug, slug);
for (const dir of ['products', 'demos']) await redirect(dir + '/project-map', 'service-map');

const paths = ['/', ...solutions.map(({ slug }) => `/products/${slug}/`), privacyPath, '/estimate/'];
await write(
  'sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${(review ? [] : paths).map((path) => `  <url><loc>${escapeHTML(siteBase + path)}</loc></url>`).join('\n')}
</urlset>
`,
);
await write(
  'robots.txt',
  review ? `User-agent: *\nDisallow: /\n` : `User-agent: *\nAllow: /\nSitemap: ${siteBase}/sitemap.xml\n`,
);

console.log(`Собрано страниц: ${paths.length}`);

// Standalone album. Keep it out of the landing page and sitemap.
if (output.href !== root.href) {
  const folder = new URL('album/', root);
  await mkdir(new URL('album/', output), {recursive:true});
  for (const name of ['index.html','app.js','open.js','nunito.woff','caveat.woff','caveat-license.txt','nunito-license.txt']) {
    await copyFile(new URL(name, folder),new URL('album/'+name, output));
  }
  const {readdir} = await import('node:fs/promises');
  const chunks = (await readdir(folder)).filter(f=>/^part-\d+\.bin$/.test(f)).sort();
  if (!chunks.length) throw Error('Missing album data');
  await write('album/pages.bin',Buffer.concat(await Promise.all(chunks.map(f=>readFile(new URL(f,folder))))));
}
