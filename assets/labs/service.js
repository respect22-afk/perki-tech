import { cities, mapMarkup } from './map.js';

const MONTHS = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
];
const STATUSES = {
  scheduled: 'В плане',
  active: 'В работе',
  finished: 'Выполнено',
};
const DEFAULT_YEAR = 2027;
const FILE_LIMIT = 256_000;
const MAX_PROJECTS = 120;
const money = new Intl.NumberFormat('ru-RU', {
  style: 'currency', currency: 'RUB', maximumFractionDigits: 0,
});
const shortDate = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric', month: 'short', timeZone: 'UTC',
});
const datedYear = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
});

const SAMPLE_PROJECTS = [
  { id: 'SRV-01', company: 'Группа «Горизонт»', title: 'Складской блок Б', city: 'novosibirsk', address: 'Складской сектор Б', work: 'Клининг после ремонта', sales: 'Менеджер 01', service: 'Куратор 01', lead: 'Бригадир 03', crew: 'Бригада № 3 · 4 человека', start: '2027-01-12', end: '2027-01-19', status: 'finished', amount: 248000, cost: 162000 },
  { id: 'SRV-02', company: 'Студия «Контур»', title: 'Деловой центр «Секция»', city: 'barnaul', address: 'Корпус 2', work: 'Мойка остекления', sales: 'Менеджер 02', service: 'Куратор 01', lead: 'Бригадир 02', crew: 'Бригада № 2 · 3 человека', start: '2027-02-08', end: '2027-02-20', status: 'active', amount: 184000, cost: 105000 },
  { id: 'SRV-03', company: 'Группа «Горизонт»', title: 'Распределительный центр', city: 'novosibirsk', address: 'Складской сектор Г', work: 'Обеспыливание конструкций', sales: 'Менеджер 01', service: 'Куратор 02', lead: 'Бригадир 01', crew: 'Бригада № 1 · 5 человек', start: '2027-02-24', end: '2027-03-05', status: 'scheduled', amount: 460000, cost: 305000 },
  { id: 'SRV-04', company: 'Мастерская «Узел»', title: 'Сервисная зона', city: 'tomsk', address: 'Производственный корпус', work: 'Глубокая чистка пола', sales: 'Менеджер 03', service: 'Куратор 02', lead: 'Бригадир 04', crew: 'Бригада № 4 · 2 человека', start: '2027-03-11', end: '2027-03-15', status: 'scheduled', amount: 116000, cost: 72000 },
  { id: 'SRV-05', company: 'Проект «Каскад»', title: 'Входная группа павильона', city: 'krasnoyarsk', address: 'Павильон 4', work: 'Мойка остекления', sales: 'Менеджер 01', service: 'Куратор 01', lead: 'Бригадир 02', crew: 'Бригада № 2 · 3 человека', start: '2027-04-04', end: '2027-04-14', status: 'scheduled', amount: 198000, cost: 126000 },
  { id: 'SRV-06', company: 'Студия «Контур»', title: 'Комплекс «Секция», фасад', city: 'barnaul', address: 'Главный вход', work: 'Мойка фасада', sales: 'Менеджер 02', service: 'Куратор 01', lead: 'Бригадир 03', crew: 'Бригада № 3 · 4 человека', start: '2027-06-07', end: '2027-06-16', status: 'scheduled', amount: 325000, cost: 205000 },
  { id: 'SRV-07', company: 'Проект «Модуль»', title: 'Площадка отгрузки', city: 'ekb', address: 'Зона погрузки', work: 'Уборка производственной зоны', sales: 'Менеджер 03', service: 'Куратор 03', lead: 'Бригадир 01', crew: 'Бригада № 1 · 5 человек', start: '2027-09-06', end: '2027-09-23', status: 'scheduled', amount: 310000, cost: 210000 },
  { id: 'SRV-08', company: 'Проект «Каскад»', title: 'Выставочный павильон', city: 'krasnoyarsk', address: 'Выставочный зал', work: 'Уборка после мероприятия', sales: 'Менеджер 01', service: 'Куратор 03', lead: 'Бригадир 04', crew: 'Бригада № 4 · 2 человека', start: '2027-12-30', end: '2028-01-03', status: 'scheduled', amount: 95000, cost: 58000 },
];

const TEXT_FIELDS = {
  company: 80, title: 100, address: 120, work: 100,
  sales: 55, service: 55, lead: 55, crew: 120,
};
const REQUIRED_TEXT = ['company', 'title', 'work'];

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}

function option(value, label, selected) {
  return `<option value="${escapeHTML(value)}"${String(value) === String(selected) ? ' selected' : ''}>${escapeHTML(label)}</option>`;
}

function formatPeriod(project, includeYear = false) {
  const start = new Date(project.start);
  const end = new Date(project.end);
  const formatter = includeYear || start.getUTCFullYear() !== end.getUTCFullYear() ? datedYear : shortDate;
  return `${formatter.format(start)} — ${formatter.format(end)}`;
}

function matchingYear(project, year) {
  return project.start <= `${year}-12-31` && project.end >= `${year}-01-01`;
}

function matchingMonth(project, year, month) {
  const first = `${year}-${String(month + 1).padStart(2, '0')}-01`;
  const last = new Date(Date.UTC(year, month + 1, 0)).toISOString().slice(0, 10);
  return project.start <= last && project.end >= first;
}

function cleanDate(value) {
  if (typeof value !== 'string' || !/^20\d{2}-\d{2}-\d{2}$/.test(value)) {
    throw new Error('Укажите даты в диапазоне 2000–2099.');
  }
  const stamp = new Date(value);
  if (!Number.isFinite(stamp.getTime()) || stamp.toISOString().slice(0, 10) !== value) {
    throw new Error('Проверьте даты начала и окончания.');
  }
  return value;
}

function cleanProject(input, id) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Не удалось прочитать один из объектов.');
  const project = { id };
  for (const [field, max] of Object.entries(TEXT_FIELDS)) {
    const raw = input[field] ?? '';
    if (typeof raw !== 'string' || raw.length > max) throw new Error('Проверьте длину текстовых полей.');
    project[field] = raw.trim();
  }
  if (REQUIRED_TEXT.some((field) => !project[field])) throw new Error('Заполните компанию, название объекта и вид работ.');
  if (typeof input.city !== 'string' || !Object.hasOwn(cities, input.city)) throw new Error('Выберите город из списка.');
  if (typeof input.status !== 'string' || !Object.hasOwn(STATUSES, input.status)) throw new Error('Выберите статус объекта.');
  project.city = input.city;
  project.status = input.status;
  project.start = cleanDate(input.start);
  project.end = cleanDate(input.end);
  if (project.start > project.end) throw new Error('Окончание работ должно быть в день начала или позже.');
  for (const field of ['amount', 'cost']) {
    const raw = input[field];
    const value = typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : raw;
    if (!Number.isSafeInteger(value) || value < 0 || value > 1e9) {
      throw new Error('Укажите целые суммы от 0 до 1 000 000 000 ₽.');
    }
    project[field] = value;
  }
  return project;
}

function movePeriod(project, year, month) {
  if (!Number.isInteger(year) || year < 2000 || year > 2099 ||
      !Number.isInteger(month) || month < 0 || month >= MONTHS.length) {
    throw new Error('Выберите месяц и год от 2000 до 2099.');
  }
  const start = new Date(project.start);
  const duration = Date.parse(project.end) - start.getTime();
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const nextStart = new Date(Date.UTC(year, month, Math.min(start.getUTCDate(), lastDay)));
  const nextEnd = new Date(nextStart.getTime() + duration);
  return cleanProject({
    ...project,
    start: nextStart.toISOString().slice(0, 10),
    end: nextEnd.toISOString().slice(0, 10),
  }, project.id);
}

function readImport(text) {
  const data = JSON.parse(text);
  if (data?.format !== 'perki-service-demo' || data?.version !== 1 || !Array.isArray(data.projects)) {
    throw new Error('Выберите JSON, созданный кнопкой «Выгрузить JSON».');
  }
  if (data.projects.length > MAX_PROJECTS) throw new Error('В демо можно загрузить до 120 объектов.');
  const ids = new Set();
  return data.projects.map((item) => {
    if (typeof item?.id !== 'string' || !/^SRV-\d{2,6}$/.test(item.id) || ids.has(item.id)) {
      throw new Error('Проверьте уникальные номера объектов в JSON.');
    }
    if (typeof item.amount !== 'number' || typeof item.cost !== 'number') {
      throw new Error('Договор и прямые расходы в JSON должны быть числами.');
    }
    ids.add(item.id);
    return cleanProject(item, item.id);
  });
}

function nextProjectId(projects) {
  let number = projects.length + 1;
  const ids = new Set(projects.map(({ id }) => id));
  while (ids.has(`SRV-${String(number).padStart(2, '0')}`)) number += 1;
  return `SRV-${String(number).padStart(2, '0')}`;
}

// Equal-width columns have distinct focus points throughout the full scroll
// range, including the months visible together at the right edge.
function boardOffset(month, limit) {
  return month / (MONTHS.length - 1) * limit;
}

function boardMonth(offset, limit) {
  if (limit <= 0) return 0;
  return Math.round(Math.max(0, Math.min(1, offset / limit)) * (MONTHS.length - 1));
}

function matchesFilters(project, { year, view, query, status, month, city }) {
  if (!matchingYear(project, year)) return false;
  if (status && project.status !== status) return false;
  if (view === 'map') {
    if (city && project.city !== city) return false;
    if (month !== '' && !matchingMonth(project, year, Number(month))) return false;
  }
  const searchable = [project.id, cities[project.city].label, ...Object.keys(TEXT_FIELDS).map((field) => project[field])];
  return !query || searchable.join(' ').toLocaleLowerCase('ru').includes(query);
}

function card(project, { board = false, preview = false } = {}) {
  const crew = project.crew || project.lead || project.service;
  return `<article class="service-card" data-service-card="${escapeHTML(project.id)}"${board && !preview ? ' draggable="true"' : ''}>
    <div class="service-card__meta">
      <span class="service-status service-status--${project.status}">${STATUSES[project.status]}</span>
      <span>${escapeHTML(project.id)}</span>
    </div>
    <h4>${escapeHTML(project.title)}</h4>
    <p class="service-card__company">${escapeHTML(project.company)} · ${escapeHTML(cities[project.city].label)}</p>
    <p class="service-card__work">${escapeHTML(project.work)}</p>
    <dl class="service-card__facts">
      <div><dt>Сроки</dt><dd>${formatPeriod(project)}</dd></div>
      <div><dt>Договор</dt><dd>${money.format(project.amount)}</dd></div>
      ${crew ? `<div><dt>Команда</dt><dd>${escapeHTML(crew)}</dd></div>` : ''}
    </dl>
    ${preview ? '' : `<div class="service-card__actions">
      <button type="button" class="lab-button" data-service-action="edit" data-id="${escapeHTML(project.id)}" aria-label="Открыть объект: ${escapeHTML(project.title)}">Открыть</button>
      <button type="button" class="lab-button lab-button--action" data-service-action="move" data-id="${escapeHTML(project.id)}" aria-label="Перенести объект: ${escapeHTML(project.title)}">Перенести</button>
    </div>`}
  </article>`;
}

function metricsMarkup(projects, year) {
  const starting = projects.filter(({ start }) => start.startsWith(String(year)));
  const sum = (field) => money.format(starting.reduce((total, project) => total + project[field], 0));
  const active = projects.filter(({ status }) => status === 'active').length;
  return `<div><span>Объекты в году</span><strong>${projects.length}</strong></div>
    <div><span>В работе по статусу</span><strong>${active}</strong></div>
    <div><span>Сумма новых договоров</span><strong>${sum('amount')}</strong></div>
    <div><span>Плановые расходы по работам со стартом в году</span><strong>${sum('cost')}</strong></div>`;
}

function emptyMessage(text) {
  return `<p class="service-empty">${text}</p>`;
}

function mapView(projects, { selectedCity, preview }) {
  const counts = new Map();
  const statuses = new Map();
  for (const { city, status } of projects) {
    counts.set(city, (counts.get(city) ?? 0) + 1);
    // Highlight a city when any of its visible projects is currently in progress.
    if (status === 'active') statuses.set(city, 2);
  }
  const selection = selectedCity ? projects.filter(({ city }) => city === selectedCity) : projects;
  const title = selectedCity ? cities[selectedCity].label : 'Все города';
  return `<div class="service-map-view">
    <div class="service-map-view__map">
      ${mapMarkup({ counts, selected: selectedCity, statuses, legend: 'Число на метке показывает, сколько объектов в городе' })}
    </div>
    <aside class="service-map-view__list" aria-label="Объекты на карте">
      <div class="service-view-heading">
        <div><h4>${escapeHTML(title)}</h4><p>Объектов в выборке: ${selection.length}</p></div>
        ${selectedCity && !preview ? '<button type="button" class="lab-button" data-service-action="all-cities">Все города</button>' : ''}
      </div>
      <div class="service-map-view__cards">${selection.map((project) => card(project, { preview })).join('') || emptyMessage('По заданным условиям объектов нет.')}</div>
    </aside>
  </div>`;
}

function boardView(projects, { year, preview, focusMonth }) {
  const phases = MONTHS.map((month, index) => {
    const starts = projects.filter(({ start }) => start.startsWith(`${year}-${String(index + 1).padStart(2, '0')}`));
    const carry = projects.filter((project) => matchingMonth(project, year, index) && !starts.includes(project));
    return `<section class="service-month" data-month="${index}" aria-label="${month}">
      <header class="service-month__head">
        <div><h4>${month}</h4><p>Стартуют: ${starts.length}${carry.length ? ` · Продолжаются: ${carry.length}` : ''}</p></div>
        ${preview ? '' : `<button type="button" class="lab-button lab-button--action" data-service-action="create" data-month="${index}" aria-label="Добавить объект: ${month}">+</button>`}
      </header>
      <div class="service-month__cards">
        ${starts.map((project) => card(project, { board: true, preview })).join('')}
        ${carry.map(({ id, title }) => `<p class="service-carry">${preview ? escapeHTML(title) : `<button type="button" data-service-action="edit" data-id="${escapeHTML(id)}">${escapeHTML(title)}</button>`}</p>`).join('')}
        ${starts.length || carry.length ? '' : emptyMessage('Без объектов')}
      </div>
    </section>`;
  });
  return `<div class="service-board">
    <div class="service-view-heading">
      <div><h4>План-график на 12 месяцев</h4>
        <p>Карточка находится в месяце начала работ. Если работы продолжаются, они отмечены и в следующих месяцах.</p></div>
      ${preview ? '' : `<div class="service-board__navigation">
        <label class="lab-field">Перейти к месяцу <select data-service-field="jump-month">
          ${MONTHS.map((month, index) => option(index, month, focusMonth)).join('')}
        </select></label>
      </div>`}
    </div>
    <div class="service-board__track lab-scroll" tabindex="0" role="region" aria-label="Горизонтальная доска по месяцам">${phases.join('')}</div>
  </div>`;
}

function textControl(item, name, label, required = false) {
  return `<label class="lab-field"><span>${label}</span><input name="${name}" maxlength="${TEXT_FIELDS[name]}" value="${escapeHTML(item[name])}"${required ? ' required' : ''}></label>`;
}

function editorMarkup(item) {
  const title = item.id ? 'Карточка объекта' : 'Добавить объект';
  return `<form class="service-edit" data-service-form="edit">
    <div class="service-dialog__head"><strong id="service-dialog-title">${title}</strong><button type="button" class="lab-button" data-service-action="close">Закрыть</button></div>
    <div class="service-dialog__body">
      <p class="lab-note">Используйте вымышленные данные. При перезагрузке изменения сбросятся.</p>
      <fieldset><legend>Объект и работы</legend><div class="service-form-grid">
        ${textControl(item, 'company', 'Заказчик', true)}
        ${textControl(item, 'title', 'Название объекта', true)}
        <label class="lab-field"><span>Город</span><select name="city" required>${Object.entries(cities).map(([id, entry]) => option(id, entry.label, item.city)).join('')}</select></label>
        ${textControl(item, 'address', 'Адрес или ориентир')}
        ${textControl(item, 'work', 'Вид работ', true)}
        <label class="lab-field"><span>Статус</span><select name="status">${Object.entries(STATUSES).map(([id, label]) => option(id, label, item.status)).join('')}</select></label>
      </div></fieldset>
      <fieldset><legend>Ответственные и бригада</legend><div class="service-form-grid">
        ${textControl(item, 'sales', 'Менеджер продаж')}
        ${textControl(item, 'service', 'Менеджер сервиса')}
        ${textControl(item, 'lead', 'Бригадир')}
        ${textControl(item, 'crew', 'Бригада или исполнители')}
      </div></fieldset>
      <fieldset><legend>Даты и расходы</legend><div class="service-form-grid">
        <label class="lab-field"><span>Начало работ</span><input name="start" type="date" min="2000-01-01" max="2099-12-31" required value="${item.start}"></label>
        <label class="lab-field"><span>Окончание работ</span><input name="end" type="date" min="2000-01-01" max="2099-12-31" required value="${item.end}"></label>
        <label class="lab-field"><span>Сумма договора, ₽</span><input name="amount" type="number" min="0" max="1000000000" step="1" required value="${item.amount ?? 0}"></label>
        <label class="lab-field"><span>Плановые прямые расходы, ₽</span><input name="cost" type="number" min="0" max="1000000000" step="1" required value="${item.cost ?? 0}"></label>
      </div></fieldset>
    </div>
    <div class="service-dialog__foot">
      <p class="service-form-error" role="alert"></p>
      <button type="submit" class="lab-button lab-button--action">Сохранить объект</button>
    </div>
  </form>`;
}

function moveMarkup(item, year) {
  const start = new Date(item.start);
  return `<form class="service-edit" data-service-form="move">
    <div class="service-dialog__head"><strong id="service-dialog-title">Перенести объект</strong><button type="button" class="lab-button" data-service-action="close">Закрыть</button></div>
    <div class="service-dialog__body">
      <p><strong>${escapeHTML(item.title)}</strong></p>
      <p class="lab-note">Длительность работ сохранится. Если в выбранном месяце нет нужного числа, работы начнутся в его последний день.</p>
      <div class="service-form-grid">
        <label class="lab-field"><span>Месяц начала</span><select name="month">${MONTHS.map((month, index) => option(index, month, start.getUTCMonth())).join('')}</select></label>
        <label class="lab-field"><span>Год</span><input name="year" type="number" value="${year}" min="2000" max="2099" required></label>
      </div>
    </div>
    <div class="service-dialog__foot">
      <p class="service-form-error" role="alert"></p>
      <button type="submit" class="lab-button lab-button--action">Перенести</button>
    </div>
  </form>`;
}

function confirmMarkup({ title, message, label }) {
  return `<form class="service-edit" method="dialog">
    <div class="service-dialog__head"><strong>${escapeHTML(title)}</strong></div>
    <div class="service-dialog__body"><p>${escapeHTML(message)}</p></div>
    <div class="service-dialog__foot">
      <button type="submit" class="lab-button" value="cancel" autofocus>Отмена</button>
      <button type="submit" class="lab-button lab-button--action lab-button--danger" value="confirm">${escapeHTML(label)}</button>
    </div>
  </form>`;
}

function freshProjects() {
  return SAMPLE_PROJECTS.map((project) => ({ ...project }));
}

function initialView(variant, preview) {
  return variant === 'board' || (!variant && preview) ? 'board' : 'map';
}

function updateProject(projects, project, editingId) {
  return editingId
    ? projects.map((item) => item.id === editingId ? project : item)
    : [...projects, project];
}

export function mount(root, { preview = false, variant } = {}) {
  root.classList.add('lab-service');
  root.classList.toggle('lab-service--preview', preview);
  root.toggleAttribute('inert', preview);

  let projects = freshProjects();
  let year = DEFAULT_YEAR;
  let view = initialView(variant, preview);
  let selectedCity = '';
  let editingId = '';
  let editorOrigin;
  let editorBaseline;
  let draggedId = '';
  let boardScroll = 0;
  let mapScroll = 0;
  let focusMonth = 0;
  let importing = false;

  root.innerHTML = `<div class="service-app">
    <header class="service-app__head">
      <div><p>PERKI / СЕРВИС</p><strong>Карта объектов и график сервиса</strong></div>
      <div class="service-app__head-actions">
        <span>Демо</span>
        ${preview ? '' : '<button type="button" class="lab-button lab-button--action" data-service-action="create">Добавить объект</button>'}
      </div>
    </header>
    <div class="service-app__body">
      <div class="lab-toolbar service-toolbar">
        <div class="lab-tabs service-tabs" aria-label="Вид объектов">
          <button type="button" data-service-action="view" data-view="map">Карта</button>
          <button type="button" data-service-action="view" data-view="board">Доска объектов</button>
        </div>
        <div class="service-year" aria-label="Год планирования">
          ${preview ? '' : '<button type="button" class="lab-button" data-service-action="year" data-direction="-1" aria-label="Предыдущий год">−</button>'}
          <output class="service-year__value"></output>
          ${preview ? '' : '<button type="button" class="lab-button" data-service-action="year" data-direction="1" aria-label="Следующий год">+</button>'}
        </div>
      </div>
      ${preview ? '' : `<div class="lab-fields service-filters">
        <label class="lab-field"><span>Поиск по объектам</span><input type="search" data-service-field="search" placeholder="Компания, город или ответственный"></label>
        <label class="lab-field service-month-filter"><span>Месяц на карте</span><select data-service-field="month">
          ${option('', 'Все месяцы', '')}${MONTHS.map((month, index) => option(index, month, '')).join('')}
        </select></label>
        <label class="lab-field"><span>Статус</span><select data-service-field="status">
          ${option('', 'Все статусы', '')}${Object.entries(STATUSES).map(([id, label]) => option(id, label, '')).join('')}
        </select></label>
      </div>`}
      <div class="lab-metrics service-metrics" aria-label="Показатели за год"></div>
      ${preview ? '' : '<p class="service-announcement" role="status"></p>'}
      <div class="service-view"></div>
      ${preview ? '' : `<div class="service-footer">
        <div class="service-footer__actions">
          <button type="button" class="lab-button lab-button--action" data-service-action="export">Выгрузить JSON</button>
          <button type="button" class="lab-button lab-button--action" data-service-action="import">Загрузить демо-JSON</button>
          <button type="button" class="lab-button lab-button--action" data-service-action="reset">Сбросить демо</button>
          <input type="file" accept=".json,application/json" data-service-field="import" aria-label="Файл демо-объектов" hidden>
        </div>
        <p class="lab-note">Выгрузите JSON, чтобы сохранить набор объектов. При загрузке другого файла текущий набор заменится. Перезагрузка страницы вернёт исходные данные.</p>
      </div>`}
    </div>
    ${preview ? '' : `<dialog class="service-dialog" aria-labelledby="service-dialog-title"></dialog>
      <dialog class="service-dialog service-confirmation" aria-label="Подтверждение действий"></dialog>`}
  </div>`;

  const app = root.querySelector('.service-app');
  const metrics = app.querySelector('.service-metrics');
  const content = app.querySelector('.service-view');
  const yearValue = app.querySelector('.service-year__value');
  const dialog = app.querySelector('.service-dialog');
  const confirmation = app.querySelector('.service-confirmation');
  const search = app.querySelector('[data-service-field="search"]');
  const monthFilter = app.querySelector('[data-service-field="month"]');
  const statusFilter = app.querySelector('[data-service-field="status"]');
  const importField = app.querySelector('[data-service-field="import"]');
  const boardResize = !preview && typeof ResizeObserver === 'function' ? new ResizeObserver((entries) => {
    const track = content.querySelector('.service-board__track');
    if (track && entries.some(({ target }) => target === track)) syncBoard(track);
  }) : null;

  function announce(message) {
    app.querySelector('.service-announcement').textContent = message;
  }

  function filters(city = '') {
    return {
      year, view, city, status: statusFilter?.value,
      month: monthFilter?.value ?? '',
      query: search?.value.trim().toLocaleLowerCase('ru') ?? '',
    };
  }

  function syncBoard(track) {
    boardScroll = track.scrollLeft;
    focusMonth = boardMonth(boardScroll, track.scrollWidth - track.clientWidth);
    const jump = content.querySelector('[data-service-field="jump-month"]');
    if (jump) jump.value = String(focusMonth);
  }

  function render() {
    const previousTrack = content.querySelector('.service-board__track');
    if (previousTrack) {
      syncBoard(previousTrack);
      boardResize?.unobserve(previousTrack);
    }
    const previousMapList = content.querySelector('.service-map-view__cards');
    if (previousMapList) mapScroll = previousMapList.scrollTop;
    const annual = projects.filter((project) => matchingYear(project, year));
    const currentFilters = filters();
    const visible = annual.filter((project) => matchesFilters(project, currentFilters));
    yearValue.value = year;
    for (const control of app.querySelectorAll('[data-service-action="view"]')) {
      control.setAttribute('aria-pressed', String(control.dataset.view === view));
    }
    for (const control of app.querySelectorAll('[data-service-action="year"]')) {
      control.disabled = year + Number(control.dataset.direction) < 2000 || year + Number(control.dataset.direction) > 2099;
    }
    if (monthFilter) monthFilter.closest('label').hidden = view !== 'map';
    metrics.innerHTML = metricsMarkup(annual, year);
    content.innerHTML = view === 'map'
      ? mapView(visible, { selectedCity, preview })
      : boardView(visible, { year, preview, focusMonth });
    const track = content.querySelector('.service-board__track');
    if (track) {
      track.scrollLeft = boardScroll;
      syncBoard(track);
      boardResize?.observe(track);
    }
    const mapList = content.querySelector('.service-map-view__cards');
    if (mapList) mapList.scrollTop = mapScroll;
  }

  function showMonth(month) {
    const track = content.querySelector('.service-board__track');
    if (!track || !Number.isInteger(month) || month < 0 || month >= MONTHS.length) return;
    track.scrollLeft = boardOffset(month, track.scrollWidth - track.clientWidth);
    syncBoard(track);
  }

  function openDialog(markup, button) {
    editorOrigin = { button, month: button.closest('.service-month')?.dataset.month };
    dialog.innerHTML = markup;
    editorBaseline = JSON.stringify([...new FormData(dialog.querySelector('form'))]);
    dialog.showModal();
  }

  function openEditor(project, month, button) {
    editingId = project?.id ?? '';
    const day = `${year}-${String(month + 1).padStart(2, '0')}-01`;
    openDialog(editorMarkup(project ?? {
      city: view === 'map' && selectedCity ? selectedCity : 'novosibirsk',
      status: statusFilter.value || 'scheduled', start: day, end: day,
    }), button);
  }

  function restoreEditorFocus() {
    const { button, month } = editorOrigin;
    if (button.isConnected) {
      button.focus({ preventScroll: true });
      return;
    }
    const track = content.querySelector('.service-board__track');
    const scope = month === undefined ? content : content.querySelector(`.service-month[data-month="${month}"]`);
    const { serviceAction, id } = button.dataset;
    const selector = `[data-service-action="${serviceAction}"]${id ? `[data-id="${id}"]` : ''}`;
    const fallback = track ?? app.querySelector(`[data-service-action="view"][data-view="${view}"]`);
    (scope?.querySelector(selector) ?? fallback)?.focus({ preventScroll: true });
  }

  function confirmAction(options) {
    if (confirmation.open) return Promise.resolve(false);
    return new Promise((resolve) => {
      confirmation.innerHTML = confirmMarkup(options);
      confirmation.returnValue = 'cancel';
      confirmation.addEventListener('close', () => resolve(confirmation.returnValue === 'confirm'), { once: true });
      confirmation.showModal();
    });
  }

  async function closeEditor() {
    const currentDraft = JSON.stringify([...new FormData(dialog.querySelector('form'))]);
    if (currentDraft !== editorBaseline && !(await confirmAction({
      title: 'Отбросить изменения?',
      message: 'Правки этой карточки ещё не сохранены.',
      label: 'Отбросить изменения',
    }))) return;
    dialog.close();
    restoreEditorFocus();
  }

  function projectVisibility(project) {
    if (!matchingYear(project, year)) return ` Объект вне выбранного ${year} года.`;
    if (!matchesFilters(project, filters(selectedCity))) return ' Объект скрыт текущими фильтрами.';
    return '';
  }

  function applyMove(project, targetYear, month) {
    const updated = movePeriod(project, targetYear, month);
    projects = updateProject(projects, updated, project.id);
    render();
    announce(`Объект «${updated.title}» перенесён. Новые даты: ${formatPeriod(updated, true)}.${projectVisibility(updated)}`);
  }

  function exportFile() {
    const blob = new Blob([JSON.stringify({ format: 'perki-service-demo', version: 1, projects }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'perki-service-demo.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    announce('Демо-объекты подготовлены к выгрузке.');
  }

  async function importFile(file) {
    if (!file || importing) return;
    importing = true;
    try {
      if (file.size > FILE_LIMIT) throw new Error('Размер файла превышает 250 КБ.');
      const imported = readImport(await file.text());
      const confirmed = await confirmAction({
        title: 'Заменить текущий набор объектов?',
        message: `В файл входит объектов: ${imported.length}. Текущий набор и внесённые изменения будут заменены. Выбранный год и фильтры сохранятся.`,
        label: 'Заменить объекты',
      });
      if (!confirmed) return;
      projects = imported;
      render();
      announce(`Импорт завершён. Количество объектов: ${projects.length}. Год и фильтры сохранены.`);
    } catch (error) {
      const reason = error instanceof SyntaxError ? 'Файл не является корректным JSON.' : error.message;
      announce(`Импорт не выполнен. ${reason}`);
    } finally {
      importing = false;
      importField.value = '';
      app.querySelector('[data-service-action="import"]').focus({ preventScroll: true });
    }
  }

  render();
  if (preview) return;

  app.addEventListener('click', async (event) => {
    const mapButton = event.target.closest('button[data-city]');
    if (mapButton && content.contains(mapButton) && Object.hasOwn(cities, mapButton.dataset.city)) {
      const city = mapButton.dataset.city;
      const cityList = mapButton.closest('.lab-map__cities') ? '.lab-map__cities ' : '';
      selectedCity = selectedCity === city ? '' : city;
      render();
      content.querySelector(`${cityList}button[data-city="${city}"]`)?.focus({ preventScroll: true });
      return;
    }
    const button = event.target.closest('[data-service-action]');
    if (!button) return;
    const project = projects.find(({ id }) => id === button.dataset.id);
    switch (button.dataset.serviceAction) {
      case 'view':
        view = button.dataset.view;
        render();
        break;
      case 'year':
        year += Number(button.dataset.direction);
        render();
        break;
      case 'all-cities':
        selectedCity = '';
        render();
        content.querySelector('.lab-map__cities button')?.focus({ preventScroll: true });
        break;
      case 'create':
        if (projects.length >= MAX_PROJECTS) {
          announce('Достигнут лимит демо: 120 объектов.');
          break;
        }
        openEditor(null, Number(button.dataset.month ?? (view === 'board' ? focusMonth : monthFilter.value || 0)), button);
        break;
      case 'edit':
        if (project) openEditor(project, focusMonth, button);
        break;
      case 'move':
        if (!project) break;
        editingId = project.id;
        openDialog(moveMarkup(project, Number(project.start.slice(0, 4))), button);
        break;
      case 'close':
        await closeEditor();
        break;
      case 'export':
        exportFile();
        break;
      case 'import':
        if (!importing) importField.click();
        break;
      case 'reset':
        if (await confirmAction({
          title: 'Сбросить демонстрационные объекты?',
          message: 'Ваши изменения в объектах будут потеряны. Текущий вид, год и фильтры сохранятся.',
          label: 'Сбросить данные',
        })) {
          projects = freshProjects();
          render();
          announce('Исходные демо-объекты восстановлены. Вид, год и фильтры сохранены.');
        }
        break;
    }
  });

  search.addEventListener('input', render);
  monthFilter.addEventListener('change', render);
  statusFilter.addEventListener('change', render);
  importField.addEventListener('change', () => importFile(importField.files[0]));
  content.addEventListener('change', (event) => {
    if (event.target.dataset.serviceField === 'jump-month') showMonth(Number(event.target.value));
  });
  content.addEventListener('scroll', (event) => {
    if (event.target.matches('.service-board__track')) syncBoard(event.target);
  }, true);
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    void closeEditor();
  });
  dialog.addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.target;
    const data = Object.fromEntries(new FormData(form));
    try {
      if (form.dataset.serviceForm === 'move') {
        const project = projects.find(({ id }) => id === editingId);
        if (!project) throw new Error('Этот объект отсутствует в текущем наборе.');
        applyMove(project, Number(data.year), Number(data.month));
      } else {
        const id = editingId || nextProjectId(projects);
        const project = cleanProject(data, id);
        projects = updateProject(projects, project, editingId);
        render();
        announce(`Объект «${project.title}» сохранён.${projectVisibility(project)}`);
      }
      dialog.close();
      restoreEditorFocus();
    } catch (error) {
      form.querySelector('.service-form-error').textContent = error.message;
    }
  });

  content.addEventListener('dragstart', (event) => {
    const item = event.target.closest('[data-service-card][draggable]');
    if (!item || !event.dataTransfer) return;
    draggedId = item.dataset.serviceCard;
    event.dataTransfer.setData('text/plain', draggedId);
    event.dataTransfer.effectAllowed = 'move';
  });
  content.addEventListener('dragover', (event) => {
    if (draggedId && event.target.closest('.service-month') && event.dataTransfer) {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
    }
  });
  content.addEventListener('dragend', () => { draggedId = ''; });
  content.addEventListener('drop', (event) => {
    const column = event.target.closest('.service-month');
    const project = projects.find(({ id }) => id === draggedId);
    if (!column || !project) return;
    event.preventDefault();
    draggedId = '';
    try {
      applyMove(project, year, Number(column.dataset.month));
    } catch (error) {
      announce(error.message);
    }
  });
}

export { boardMonth, boardOffset, cleanProject, initialView, matchingMonth, matchingYear, movePeriod, readImport };
