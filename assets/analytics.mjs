const METRIKA = 115066562;
const GTM = 'GTM-NRM2BDQX';
const GA4 = 'G-729CZ6WDV5';
const STORAGE_KEY = 'perki:analytics-consent';
const denied = {
  analytics_storage: 'denied', ad_storage: 'denied',
  ad_user_data: 'denied', ad_personalization: 'denied',
};
const anchorIds = new Set(['', '#top', '#main', '#solutions', '#cases', '#process', '#insights',
  '#services', '#contact', '#demo', '#scenario', '#tools', '#development', '#about', '#faq',
  '#tasks', '#terms', '#examples', '#product-grid', '#contact-options',
  '#solution-excel', '#solution-calc', '#solution-analytics', '#solution-crm',
  '#solution-kpi', '#solution-web', '#solution-site', '#solution-bot']);
const contactChannels = new Set(['telegram', 'max', 'whatsapp']);

const panel = document.getElementById('analytics-consent');
const form = panel.querySelector('form');
const settings = document.querySelectorAll('[data-analytics-open]');
const page = panel.dataset;
const pageURL = new URL(page.pageLocation);
let returnFocus;

function eligibleURL() {
  const url = new URL(location.href);
  if (url.origin !== pageURL.origin || url.pathname.replace(/\/index\.html$/, '/') !== pageURL.pathname) return false;
  if (url.search && !(page.serviceId === 'service-map' && url.search === '?view=board')) return false;
  if (!anchorIds.has(url.hash)) return false;
  // The downloaded scripts can inspect the document. Skip entries with a full referrer.
  if (document.referrer && document.referrer !== new URL(document.referrer).origin + '/') return false;
  try { return top.location.origin === location.origin; } catch { return false; }
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.async = true;
    script.referrerPolicy = 'no-referrer';
    script.onload = resolve;
    script.onerror = reject;
    script.src = src;
    document.head.append(script);
  });
}

function googleCommand() {
  window.dataLayer.push(arguments);
}

function googleConsent(granted) {
  window['ga-disable-' + GA4] = !granted;
  // The GTM consent template applies this update before the next queued event.
  window.dataLayer.push({ event: 'perki_analytics_consent', perki_analytics_storage: granted ? 'granted' : 'denied' });
}

const adapters = {
  metrika: {
    load() {
      if (!window.ym) {
        window.ym = function () { (window.ym.a ??= []).push(arguments); };
        window.ym.l = Date.now();
      }
      return loadScript('https://mc.yandex.ru/metrika/tag.js');
    },
    start() {
      window.ym(METRIKA, 'init', {
        defer: true, trackHash: false, trackLinks: true, clickmap: true,
        webvisor: false, ecommerce: false, accurateTrackBounce: true, ssr: true,
        childIframe: false, disableYtm: true,
      });
    },
    stop() { window.ym(METRIKA, 'destruct'); },
    send(name, data) {
      const { page_location, page_title, ...params } = data;
      if (name === 'page_view') {
        window.ym(METRIKA, 'hit', page_location, { title: page_title, referer: '', params });
      } else {
        window.ym(METRIKA, 'reachGoal', name, params);
      }
    },
  },
  google: {
    load() {
      window['ga-disable-' + GA4] = true;
      window.dataLayer ??= [];
      googleCommand('consent', 'default', { ...denied });
      googleCommand('set', {
        page_location: page.pageLocation, page_title: page.pageTitle, page_referrer: '',
        send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false,
      });
      window.dataLayer.push({ event: 'gtm.js', 'gtm.start': Date.now() });
      return loadScript('https://www.googletagmanager.com/gtm.js?id=' + GTM);
    },
    start() { googleConsent(true); },
    stop() { googleConsent(false); },
    send(name, data) {
      const { page_location, page_title, page_type, service_id, case_id, calculator_id, contact_channel } = data;
      window.dataLayer.push({
        event: 'perki_analytics', perki_event_name: name,
        perki_page_location: page_location, perki_page_title: page_title,
        perki_page_type: page_type, perki_service_id: service_id, perki_case_id: case_id,
        perki_calculator_id: calculator_id, perki_contact_channel: contact_channel,
      });
    },
  },
};

const destinations = [...form.querySelectorAll('input[type="checkbox"]')].map(input => ({
  input, adapter: adapters[input.name], allowed: false, requested: false, loaded: false,
  active: false, failed: false, waiting: [], sent: new Set(),
}));

function deliver(destination, { name, data, key }) {
  try {
    destination.adapter.send(name, data);
    if (key) destination.sent.add(key);
  } catch {
    // A vendor runtime failure must not interrupt site interactions.
  }
}

function start(destination) {
  if (!destination.allowed || destination.active || destination.failed || !eligibleURL()) return;
  try {
    destination.adapter.start();
  } catch {
    destination.failed = true;
    destination.waiting.length = 0;
    return;
  }
  destination.active = true;
  for (const event of destination.waiting.splice(0)) deliver(destination, event);
}

async function prepare(destination) {
  destination.requested = true;
  try {
    await destination.adapter.load();
    destination.loaded = true;
    start(destination);
  } catch {
    destination.failed = true;
    destination.waiting.length = 0;
  }
}

function updateDestination(destination, allowed) {
  destination.allowed = allowed && eligibleURL();
  if (!destination.allowed) {
    destination.waiting.length = 0;
    if (destination.active) {
      destination.active = false;
      try { destination.adapter.stop(); } catch { /* The local gate is already closed. */ }
    }
    return;
  }
  if (destination.loaded) {
    start(destination);
  } else if (!destination.requested) {
    prepare(destination);
  }
}

function emit(name, { service = page.serviceId, calculator = null, channel = null, key = null } = {}) {
  if (!eligibleURL()) return;
  const data = {
    page_location: page.pageLocation, page_title: page.pageTitle, page_type: page.pageType,
    service_id: service || null, case_id: page.caseId || null, calculator_id: calculator, contact_channel: channel,
  };
  for (const destination of destinations) {
    if (!destination.allowed || destination.failed) continue;
    if (key && (destination.sent.has(key) || destination.waiting.some(event => event.key === key))) continue;
    const event = { name, data, key };
    if (destination.active) deliver(destination, event);
    else if (destination.waiting.length < 50) destination.waiting.push(event);
  }
}

function readChoice() {
  try {
    const choice = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (choice?.version === page.analyticsVersion) return choice;
  } catch { /* Analytics remains optional when storage is unavailable. */ }
  return null;
}

function removeAnalyticsCookies(name) {
  const pattern = name === 'metrika' ? /^_ym[_.]/ : /^_(ga($|_)|gid$|gat($|_))/;
  try {
    for (const cookie of document.cookie.split(';')) {
      const key = cookie.trim().split('=')[0];
      if (!pattern.test(key)) continue;
      const expired = key + '=; Max-Age=0; Path=/';
      document.cookie = expired;
      document.cookie = expired + '; Domain=' + location.hostname;
    }
  } catch {
    // The browser may already block cookie access, for example in an embedded demo.
  }
}

function showPanel(show) {
  panel.hidden = !show;
  for (const button of settings) button.setAttribute('aria-expanded', String(show));
}

const lab = document.querySelector('[data-lab-live]');
const services = document.getElementById('services');
let servicesVisible = false;
let choice = readChoice();

function demo(initiated = false) {
  if (!lab?.hasAttribute('data-lab-ready')) return;
  if (initiated || page.pageType === 'demo' || location.hash === '#demo' || lab.closest('[data-case-demo][open]')) {
    emit('demo_start', { key: 'demo' });
  }
}

function applyChoice() {
  for (const destination of destinations) {
    const name = destination.input.name;
    destination.input.checked = choice?.providers?.[name] === true;
    updateDestination(destination, destination.input.checked);
  }
  emit('page_view', { key: 'page' });
  if (page.pageType === 'service') emit('service_view', { key: 'service' });
  if (page.pageType === 'case') emit('case_open', { key: 'case' });
  if (servicesVisible) emit('service_view', { service: 'services-catalog', key: 'services' });
  demo();
}

function saveChoice(reject) {
  const providers = Object.fromEntries(destinations.map(({ input }) => [input.name, !reject && input.checked]));
  choice = { version: page.analyticsVersion, providers, at: new Date().toISOString() };
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(choice)); } catch { /* Apply the choice for this page. */ }
  applyChoice();
  for (const { input } of destinations) if (!providers[input.name]) removeAnalyticsCookies(input.name);
  showPanel(false);
  returnFocus?.focus();
  returnFocus = null;
}

for (const button of settings) {
  button.hidden = false;
  button.addEventListener('click', () => {
    for (const { input } of destinations) input.checked = choice?.providers?.[input.name] === true;
    returnFocus = button;
    showPanel(true);
    panel.focus();
  });
}

form.addEventListener('submit', event => { event.preventDefault(); saveChoice(false); });
form.querySelector('[data-analytics-reject]').addEventListener('click', () => saveChoice(true));
window.addEventListener('storage', event => {
  if (event.key !== STORAGE_KEY && event.key !== null) return;
  choice = readChoice();
  applyChoice();
  showPanel(!choice);
});
window.addEventListener('pageshow', event => {
  if (!event.persisted) return;
  choice = readChoice();
  applyChoice();
  showPanel(!choice);
});
window.addEventListener('hashchange', applyChoice);

if (services && 'IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    servicesVisible = entry.isIntersecting;
    if (servicesVisible) emit('service_view', { service: 'services-catalog', key: 'services' });
  }).observe(services);
}
lab?.addEventListener('perki:demo-ready', () => demo());

document.addEventListener('click', event => {
  const target = event.target;
  if (!(target instanceof Element)) return;
  if (lab?.contains(target.closest('button, a, input, select, summary'))) demo(true);
  const link = target.closest('a[href]');
  if (!link) return;
  const channel = link.dataset.contactChannel;
  if (contactChannels.has(channel)) emit('contact_click', { channel });
  if (link.origin === location.origin && link.hash === '#contact' && !link.closest('.primary-nav')) {
    emit('lead_cta_click');
  }
}, { capture: true });

document.addEventListener('change', event => {
  const field = event.target;
  const inDemo = lab?.contains(field);
  if (inDemo) demo(true);
  let calculator;
  if (field.matches('[data-calculator] input[type="range"]')) calculator = 'time_savings';
  if (inDemo && field.matches('input[data-number]')) calculator = 'kpi';
  if (inDemo && field.matches('input[data-sales-number]')) {
    calculator = field.closest('.sales-operational') ? 'work_order' : 'commercial_estimate';
  }
  if (calculator) emit('calculator_use', { calculator, key: 'calculator:' + calculator });
}, { capture: true });

document.addEventListener('perki:email-copied', event => {
  if (event.target.matches('[data-copy-email]')) emit('email_copy');
});

applyChoice();
showPanel(!choice);
