const own = (obj, key) => typeof key === 'string' && Object.hasOwn(obj, key);

export function selectionFromURL(catalog, url) {
  const values = new URL(url).searchParams.getAll('type');
  return values.length === 1 && own(catalog, values[0]) ? values[0] : 'unknown';
}

// Only package choices set a base price. No fallback tariff for custom work.
export function estimateProject(model, type, state = {}) {
  const { catalog, packages } = model;
  const key = own(catalog, type) ? type : 'unknown';
  const item = catalog[key];
  const options = item.fields.map((field, index) => {
    const n = state?.choices?.[index];
    return n === undefined ? 0 : Number.isInteger(n) && field.options[n] ? n : null;
  });
  const chosen = item.fields.map((f, index) => f.options[options[index]]);
  const pack = packages[chosen.find(o => o?.pack)?.pack];
  const excluded = new Map();
  const disable = (index, reason) => excluded.set(index, reason);
  if (key === 'site' && options[0] !== 2) disable(3, 'Корзина доступна при выборе каталога.');
  if (key === 'crm') {
    if (options[3] !== 1) disable(0, 'Права доступа нужны для совместной работы онлайн.');
    else if (options[1] > 0) disable(0, 'Базовые роли уже учтены в командном сценарии.');
    if (pack?.id !== 'segments') disable(1, 'Выберите анализ выгрузки.');
  }
  if (key === 'web' && options[1] === 1) disable(2, 'Оповещения уточним вместе с командными сценариями.');
  if (key === 'excel') {
    if (pack?.id === 'excel') disable(2, 'Проверка ввода входит в пакет.');
    if (pack?.id === 'report' || pack?.id === 'files') disable(0, 'Запуск обработки входит в пакет.');
    if (pack?.id === 'files') disable(3, 'Один выходной файл уже включён.');
  }
  if (key === 'calc' && pack?.id === 'excel') disable(3, 'Встраивание доступно для браузерной версии.');
  const selected = new Set(Array.isArray(state?.extras) ? state.extras : []);
  const charges = new Map();
  const fieldNotes = [];
  let individual = false;
  function account(o) {
    if (!o) return '';
    if (o.custom) { individual = true; return 'По согласованию'; }
    if (!o.id) return '';
    if (charges.has(o.id)) return 'Уже учтено';
    charges.set(o.id, o);
    return surcharge(o);
  }
  chosen.forEach((o, n) => {
    if (key === 'excel' && o?.id === 'import' && (pack?.id !== 'excel' || charges.has('source'))) {
      fieldNotes[n] = 'Чтение файла уже учтено';
    } else {
      fieldNotes[n] = account(o);
    }
  });
  const applicable = [];
  for (const [i, extra] of item.extras.entries()) {
    if (extra.id && charges.has(extra.id)) disable(i, 'Уже учтено в выбранных параметрах.');
    if (!selected.has(i) || excluded.has(i)) continue;
    applicable.push(extra);
    account(extra);
  }
  const labels = item.fields.map(({ label }, index) =>
    label + ' — ' + (chosen[index]?.label ?? 'Нужна помощь с выбором'));
  const detail = [...labels, ...applicable.map(({ label }) => label)];
  const reason = options.includes(null) ? 'Уточним пункты, где нужна помощь с выбором.' :
    key === 'unknown' && !pack ? 'Подберём подход после знакомства с задачей.' :
    individual || !pack ? 'Для этого проекта сначала уточним объём работ и условия.' :
    charges.size > 3 ? 'Сначала проверим, как выбранные функции работают вместе.' : '';
  const running = reason ? item.running : pack.running;
  const common = { type: key, item, options, excluded, detail, pack, fieldNotes, running };
  if (reason) return { ...common, reason };
  const additions = [...charges.values()];
  const total = field => additions.reduce((sum, o) => sum + o[field], pack[field]);
  return { ...common, additions, price: total('price'), days: total('days') };
}

const format = new Intl.NumberFormat('ru-RU');
const money = value => format.format(value) + ' ₽';
const plurals = new Intl.PluralRules('ru');
const duration = value => value + ' ' + ({ one: 'день', few: 'дня', many: 'дней' })[plurals.select(value)];
const surcharge = option => option.custom ? 'По согласованию' : '+' + money(option.price) + ' · +' + duration(option.days);
const breakdown = result => result.reason ? result.detail : [
  result.pack.name + ' — ' + money(result.pack.price) + ' · ' + duration(result.pack.days),
  ...result.additions.map(option => option.label + ' — ' + surcharge(option)),
];

export function estimateText(result) {
  return [
    'Здравствуйте! Хочу обсудить проект с PERKI.',
    'Направление — ' + result.item.name,
    ...result.detail.map(line => '• ' + line),
    ...(result.reason ? [result.reason] : [result.pack.scope, result.pack.limit, ...breakdown(result)]),
    'Разработка — ' + (result.price ? money(result.price) + ' (предварительно)' : 'После обсуждения'),
    'Срок — ' + (result.days ? duration(result.days) : 'Уточним'),
    'Регулярные расходы — ' + result.running,
    'Окончательные стоимость и срок согласуем до начала работ.',
  ].join('\n');
}

function mount(root) {
  const model = JSON.parse(root.querySelector('[data-estimate-data]').textContent);
  const { catalog, revision } = model;
  const get = selector => root.querySelector(selector);
  const states = new Map();
  const storageKey = 'perki.estimate.' + revision.version;
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? '{}');
    for (const id of [...Object.keys(catalog), 'crm:segments', 'crm:custom']) {
      const direction = id.split(':')[0];
      if (!own(saved ?? {}, id)) continue;
      const entry = saved[id];
      if (!entry || !Array.isArray(entry.choices) || !Array.isArray(entry.extras)) continue;
      const result = estimateProject(model, direction, entry);
      const extras = [...new Set(entry.extras)].filter(index =>
        Number.isInteger(index) && catalog[direction].extras[index] && !result.excluded.has(index));
      states.set(id, { choices: result.options, extras });
    }
  } catch { /* The configuration still works in this document with storage blocked. */ }
  function save() {
    try { sessionStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(states))); }
    catch { /* Storage is optional. */ }
  }
  let type = selectionFromURL(catalog, location.href);
  // Separate drafts keep segmentation and custom CRM entry points independent.
  function draftKey() {
    const params = new URL(location.href).searchParams;
    const mode = params.get('package');
    return type === 'crm' && params.getAll('package').length === 1 && ['custom', 'segments'].includes(mode)
      ? type + ':' + mode : type;
  }
  const telegram = get('[data-contact-channel="telegram"]');
  const standardTelegram = telegram?.href;
  let result;
  const state = () => states.get(draftKey()) ?? (draftKey() === 'crm:segments' ? { choices: [1] } : {});
  const elements = {
    heading: get('[data-estimate-type]'), intro: get('[data-estimate-intro]'),
    fields: get('[data-estimate-fields]'), extras: get('[data-estimate-extras]'),
    amount: get('[data-estimate-amount]'), days: get('[data-estimate-days]'),
    running: get('[data-estimate-running]'), reason: get('[data-estimate-reason]'),
    list: get('[data-estimate-list]'), announce: get('[data-estimate-announce]'),
  };
  function update() {
    result = estimateProject(model, type, state());
    if (telegram) telegram.href = standardTelegram;
    get('[data-estimate-backup]').hidden = true;
    get('[data-estimate-copy-status]').textContent = '';
    elements.heading.textContent = result.item.name;
    elements.amount.textContent = result.price ? money(result.price) : 'После обсуждения';
    elements.days.textContent = result.days ? duration(result.days) : 'Уточним';
    elements.running.textContent = result.running;
    elements.reason.textContent = result.reason ?? 'Предварительная стоимость · разовый платёж';
    elements.intro.textContent = result.reason ? result.item.intro :
      [result.pack.description, result.pack.scope, result.pack.limit, model.terms].join(' ');
    elements.fields.querySelectorAll('small').forEach((note, i) => { note.textContent = result.fieldNotes[i]; });
    elements.list.replaceChildren(...breakdown(result).map(text => {
      const row = document.createElement('li');
      row.textContent = text;
      return row;
    }));
    elements.announce.textContent = elements.amount.textContent + '. Срок — ' + elements.days.textContent;
    for (const input of elements.extras.querySelectorAll('input')) {
      const reason = result.excluded.get(Number(input.value));
      input.disabled = Boolean(reason);
      if (reason) input.checked = false;
      input.closest('label').querySelector('small').textContent = reason ?? (result.reason ? 'Уточним вместе с проектом' : surcharge(result.item.extras[Number(input.value)]));
    }
  }
  let renderedKey;
  function render() {
    renderedKey = draftKey();
    const item = catalog[type];
    const saved = state();
    for (const button of root.querySelectorAll('[data-type]')) {
      button.setAttribute('aria-pressed', String(button.dataset.type === type));
    }
    elements.intro.textContent = item.intro;
    elements.fields.replaceChildren(...item.fields.map(({ label, options }, index) => {
      const field = document.createElement('label');
      field.className = 'lab-field';
      const text = document.createElement('span');
      text.textContent = label;
      const select = document.createElement('select');
      select.dataset.field = index;
      for (const [n, option] of options.entries()) select.add(new Option(option.label, n));
      select.add(new Option('Нужна помощь с выбором', 'help'));
      select.value = saved.choices?.[index] === null ? 'help' : String(saved.choices?.[index] ?? 0);
      field.append(text, select, document.createElement('small'));
      return field;
    }));
    elements.extras.replaceChildren(...item.extras.map(({ label }, index) => {
      const row = document.createElement('label');
      row.className = 'estimate-check';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.value = index;
      input.checked = saved.extras?.includes(index) ?? false;
      const text = document.createElement('span');
      text.append(label, document.createElement('small'));
      row.append(input, text);
      return row;
    }));
    if (!item.extras.length) elements.extras.textContent = 'Дополнительные возможности обсудим после знакомства с задачей.';
    update();
  }
  for (const button of root.querySelectorAll('[data-type]')) {
    button.addEventListener('click', () => {
      if (button.dataset.type === type) return;
      type = button.dataset.type;
      const url = new URL(location.href);
      url.search = type === 'unknown' ? '' : new URLSearchParams({ type }).toString();
      history.pushState(null, '', url);
      render();
    });
  }
  window.addEventListener('popstate', () => {
    const next = selectionFromURL(catalog, location.href);
    type = next;
    // Jumping to #contact also fires popstate. Preserve the composed Telegram draft.
    if (renderedKey !== draftKey()) render();
  });
  root.addEventListener('change', event => {
    if (!event.target.matches('[data-field], [data-estimate-extras] input')) return;
    const choices = [...elements.fields.querySelectorAll('select')].map(select => select.value === 'help' ? null : Number(select.value));
    const valid = estimateProject(model, type, { choices }).excluded;
    const extras = [...elements.extras.querySelectorAll('input:checked')].map(input => Number(input.value)).filter(value => !valid.has(value));
    states.set(draftKey(), { choices, extras });
    save();
    update();
  });
  get('[data-estimate-reset]').addEventListener('click', () => {
    states.delete(draftKey());
    save();
    render();
  });
  get('[data-estimate-copy]').addEventListener('click', async () => {
    const fallback = get('[data-estimate-backup]');
    const status = get('[data-estimate-copy-status]');
    fallback.hidden = true;
    status.textContent = '';
    const text = estimateText(result);
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = 'Расчёт скопирован';
    } catch {
      fallback.hidden = false;
      const textarea = fallback.querySelector('textarea');
      textarea.value = text;
      textarea.focus();
      textarea.select();
      status.textContent = 'Выделенный текст можно скопировать вручную';
    }
  });
  get('[data-estimate-discuss]').addEventListener('click', () => {
    if (!telegram) return;
    const url = new URL(standardTelegram);
    url.searchParams.set('text', estimateText(result));
    url.search = url.search.replaceAll('+', '%20');
    telegram.href = url.href;
  });
  render();
}

if (typeof document !== 'undefined') {
  const root = document.querySelector('[data-estimate]');
  if (root) mount(root);
}
