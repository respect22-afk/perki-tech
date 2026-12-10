import { cities, mapMarkup } from './map.js';

const directions = { service: 'Услуги и сервис', goods: 'Продажа товаров' };
const work = {
  service: ['Техническое обслуживание', 'Диагностика', 'Высотные работы', 'Сезонный сервис'],
  goods: ['Инструмент', 'Расходные материалы', 'Комплектующие'],
};
const stages = ['Запрос', 'Предложение', 'Завершена', 'Приостановлена'];
const pipelines = ['Новые продажи', 'Повторные продажи'];
const statuses = {
  open: 'К контакту',
  active: 'В работе',
  season: 'На следующий сезон',
  closed: 'Отработано',
};
const managers = { m1: 'Менеджер 01', m2: 'Менеджер 02' };
const mounts = new WeakMap();
const initial = [
  { id: 'D-051', name: 'Учебный объект «Линия А»', industry: 'Производство', city: 'moscow', direction: 'service', type: work.service[0], pipeline: pipelines[1], stage: stages[2], manager: 'm1', status: 'open', next: '', note: 'Проверить срок следующего обслуживания.' },
  { id: 'D-064', name: 'Учебный объект «Линия Б»', industry: 'Логистика', city: 'moscow', direction: 'goods', type: work.goods[1], pipeline: pipelines[1], stage: stages[2], manager: 'm2', status: 'active', next: '2027-01-19', note: 'Уточнить объём следующей поставки.' },
  { id: 'D-072', name: 'Учебный объект «Контур 02»', industry: 'Недвижимость', city: 'spb', direction: 'service', type: work.service[2], pipeline: pipelines[1], stage: stages[1], manager: 'm1', status: 'season', next: '2027-04-15', note: 'Согласовать окно работ после окончания холодного сезона.' },
  { id: 'D-080', name: 'Учебный объект «Модуль 05»', industry: 'Производство', city: 'kazan', direction: 'goods', type: work.goods[2], pipeline: pipelines[0], stage: stages[0], manager: '', status: 'open', next: '', note: '' },
  { id: 'D-086', name: 'Учебный объект «Узел 03»', industry: 'Розница', city: 'ekb', direction: 'service', type: work.service[1], pipeline: pipelines[0], stage: stages[1], manager: 'm2', status: 'active', next: '2027-02-02', note: 'Получить паспорт оборудования.' },
  { id: 'D-103', name: 'Учебный объект «Секция 06»', industry: 'Производство', city: 'novosibirsk', direction: 'service', type: work.service[3], pipeline: pipelines[1], stage: stages[3], manager: 'm1', status: 'open', next: '2027-03-10', note: '' },
  { id: 'D-109', name: 'Учебный объект «Секция 07»', industry: 'Логистика', city: 'novosibirsk', direction: 'goods', type: work.goods[0], pipeline: pipelines[1], stage: stages[2], manager: 'm2', status: 'closed', next: '', note: 'Потребность подтверждена, согласован график поставки.' },
  { id: 'D-128', name: 'Учебный объект «Площадка 08»', industry: 'Недвижимость', city: 'barnaul', direction: 'service', type: work.service[0], pipeline: pipelines[1], stage: stages[2], manager: 'm1', status: 'active', next: '2027-01-27', note: 'Запросить плановый объём работ.' },
  { id: 'D-134', name: 'Учебный объект «Блок 09»', industry: 'Розница', city: 'krasnoyarsk', direction: 'goods', type: work.goods[1], pipeline: pipelines[0], stage: stages[0], manager: 'm2', status: 'open', next: '', note: '' },
  { id: 'D-142', name: 'Учебный объект «Узел 10»', industry: 'Производство', city: 'irkutsk', direction: 'service', type: work.service[1], pipeline: pipelines[1], stage: stages[2], manager: 'm1', status: 'closed', next: '', note: 'Ответственный подтвердил выполнение.' },
  { id: 'D-154', name: 'Учебный объект «Линия 11»', industry: 'Логистика', city: 'khabarovsk', direction: 'goods', type: work.goods[2], pipeline: pipelines[1], stage: stages[1], manager: '', status: 'open', next: '', note: '' },
  { id: 'D-160', name: 'Учебный объект «Модуль 12»', industry: 'Недвижимость', city: 'vladivostok', direction: 'service', type: work.service[3], pipeline: pipelines[1], stage: stages[3], manager: 'm2', status: 'season', next: '2027-05-04', note: 'Уточнить дату весеннего запуска.' },
  { id: 'D-178', name: 'Учебный объект «Блок 13»', industry: 'Розница', city: '', direction: 'goods', type: work.goods[0], pipeline: pipelines[0], stage: stages[0], manager: 'm1', status: 'open', next: '', note: 'При первом контакте подтвердить город.' },
];

const industries = [...new Set(initial.map(({ industry }) => industry))].sort((a, b) => a.localeCompare(b, 'ru'));
const emptyFilters = { q: '', direction: '', industry: '', type: '', pipeline: '', stage: '', manager: '', status: '', seasonal: false, needsCity: false };
const editingFields = { status: 'status', next: 'next', assigned: 'manager', note: 'note' };
const cityName = (id) => cities[id]?.label ?? 'Город не указан';
const shortDate = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'short', timeZone: 'UTC' });

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}

function options(values, selected) {
  return values.map(([value, name]) =>
    `<option value="${escapeHTML(value)}"${selected === value ? ' selected' : ''}>${escapeHTML(name)}</option>`
  ).join('');
}

function select(name, label, entries, value) {
  return `<label class="lab-field"><span>${label}</span><select name="${name}">${options(entries, value)}</select></label>`;
}

function withAll(label, entries) {
  return [['', label], ...entries];
}

function labelValues(values) {
  return values.map((value) => [value, value]);
}

function recordStatus(record) {
  return `<span class="crm-status" data-status="${record.status}">${statuses[record.status]}</span>`;
}

function matches(record, filters) {
  const search = filters.q.trim().toLocaleLowerCase('ru');
  if (search && ![record.name, record.id, cityName(record.city)].join(' ').toLocaleLowerCase('ru').includes(search)) return false;
  for (const key of ['direction', 'industry', 'type', 'pipeline', 'stage', 'status']) {
    if (filters[key] && record[key] !== filters[key]) return false;
  }
  if (filters.manager && (record.manager || 'unassigned') !== filters.manager) return false;
  if (filters.seasonal && record.status !== 'season') return false;
  return !filters.needsCity || !record.city;
}

function mapData(records) {
  const groups = new Map();
  for (const record of records) {
    if (!record.city) continue;
    if (!groups.has(record.city)) groups.set(record.city, []);
    groups.get(record.city).push(record);
  }
  const counts = new Map([...groups].map(([city, group]) => [city, group.length]));
  const statuses = new Map([...groups].map(([city, group]) => [city,
    group.some(({ status }) => status === 'active' || status === 'season') ? 1 :
      group.every(({ status }) => status === 'closed') ? 2 : 3,
  ]));
  return { counts, statuses };
}

function metrics(records) {
  const items = [
    [records.length, 'Сделок в выборке'],
    [new Set(records.map(({ city }) => city).filter(Boolean)).size, 'Городов'],
    [records.filter(({ status }) => status === 'open').length, 'К контакту'],
    [records.filter(({ next }) => next).length, 'С датой контакта'],
  ];
  return `<dl class="crm-metrics">${items.map(([count, label]) => `<div><dt>${label}</dt><dd>${count}</dd></div>`).join('')}</dl>`;
}

function filtersMarkup(filters, owner) {
  const direction = filters.direction;
  const allTypes = direction ? work[direction] : [...work.service, ...work.goods];
  const typeLabel = direction === 'service' ? 'Вид работ' : direction === 'goods' ? 'Категория товара' : 'Вид работ или товар';
  return `<form class="crm-filters" data-crm-filters novalidate>
    <div class="crm-search">
      <label class="lab-field"><span>Поиск по названию, городу или ID</span><input type="search" name="q" value="${escapeHTML(filters.q)}" placeholder="Например, Новосибирск" maxlength="100"></label>
      <button class="lab-button lab-button--primary" type="submit">Найти</button>
    </div>
    <div class="crm-filter-grid">
      ${select('direction', 'Тип бизнеса', withAll('Все направления', Object.entries(directions)), direction)}
      ${select('industry', 'Отрасль', withAll('Все отрасли', labelValues(industries)), filters.industry)}
      ${select('type', typeLabel, withAll('Все категории', labelValues(allTypes)), filters.type)}
      ${select('status', 'Отработка', withAll('Все статусы', Object.entries(statuses)), filters.status)}
    </div>
    <details class="crm-extra">
      <summary>Параметры CRM и сезонность</summary>
      <div class="crm-filter-grid">
        ${select('pipeline', 'Воронка CRM', withAll('Все воронки', labelValues(pipelines)), filters.pipeline)}
        ${select('stage', 'Этап CRM', withAll('Все этапы', labelValues(stages)), filters.stage)}
        ${owner ? select('manager', 'Ответственный', withAll('Вся команда', [...Object.entries(managers), ['unassigned', 'Без ответственного']]), filters.manager) : ''}
      </div>
      <div class="crm-options">
        <label><input type="checkbox" name="seasonal"${filters.seasonal ? ' checked' : ''}> Только на следующий сезон</label>
        <label><input type="checkbox" name="needsCity"${filters.needsCity ? ' checked' : ''}> Только без города</label>
      </div>
    </details>
  </form>`;
}

function resultsList(records, city, selected, drafts) {
  return `<section class="crm-results" aria-label="Список сделок">
    <div class="crm-results__heading">
      <h3>${city ? escapeHTML(cityName(city)) : 'Все города'}</h3>
      ${city ? '<button class="crm-text-button" type="button" data-crm-city-reset>Все города</button>' : ''}
    </div>
    <p class="crm-result-count" aria-live="polite">Сделок в списке: ${records.length}</p>
    <div class="crm-results__list">
      ${records.map((record) => `<button class="crm-record" type="button" data-crm-record="${record.id}" aria-pressed="${selected === record.id}">
        <span class="crm-record__meta">${record.id} · ${escapeHTML(cityName(record.city))}</span>
        <strong>${escapeHTML(record.name)}</strong>
        <span>${escapeHTML(record.type)}</span>
        ${recordStatus(record)}
        ${drafts.has(record.id) ? '<span class="crm-record__meta">Есть черновик</span>' : ''}
        ${record.next ? `<span class="crm-record__meta">Контакт <time datetime="${escapeHTML(record.next)}">${shortDate.format(new Date(record.next))}</time></span>` : ''}
      </button>`).join('') || '<p class="lab-note crm-empty">В этой выборке нет сделок. Измените фильтры или выберите другой город.</p>'}
    </div>
  </section>`;
}

function recordPanel(record, owner, draft) {
  if (!record) return `<section class="crm-detail crm-detail--empty" aria-label="Карточка сделки">
    <h3>Карточка сделки</h3><p class="lab-note">Выберите сделку в списке, чтобы увидеть исходные сведения и запланировать следующий контакт.</p>
  </section>`;

  const edited = { ...record, ...draft };
  return `<section class="crm-detail" aria-label="Карточка сделки">
    <div class="crm-detail__header">
      <div><p class="crm-record__meta">${record.id} · ${escapeHTML(cityName(record.city))}</p><h3 tabindex="-1">${escapeHTML(record.name)}</h3></div>
      ${recordStatus(record)}
    </div>
    <p class="crm-detail__summary">${escapeHTML(record.industry)} · ${escapeHTML(record.type)} · ${escapeHTML(managers[record.manager] ?? 'Без ответственного')}</p>
    <form class="crm-record-form" data-crm-edit="${record.id}" novalidate>
      <div class="crm-filter-grid">
        ${select('status', 'Статус отработки', Object.entries(statuses), edited.status)}
        <label class="lab-field"><span>Следующий контакт</span><input type="date" name="next" value="${escapeHTML(edited.next)}"${edited.status === 'season' ? ' required' : ''}></label>
        ${owner ? select('assigned', 'Назначить менеджера', [['', 'Без ответственного'], ...Object.entries(managers)], edited.manager) : ''}
      </div>
      <label class="lab-field"><span>Результат разговора</span><textarea rows="3" name="note" maxlength="240" placeholder="Зафиксируйте договорённость"${edited.status === 'closed' ? ' required' : ''}>${escapeHTML(edited.note)}</textarea></label>
      <p class="lab-note" data-crm-draft${draft ? '' : ' hidden'}>Черновик сохраняется при переходах внутри демо. Нажмите «Сохранить отработку», чтобы применить изменения.</p>
      <p class="crm-edit-error" id="crm-edit-error-${record.id}" data-crm-error role="alert"></p>
      <button class="lab-button lab-button--primary" type="submit">Сохранить отработку</button>
    </form>
    <details class="crm-source">
      <summary>Показать исходную сделку CRM</summary>
      <p class="lab-note">Демонстрационная карточка ${record.id} · ${escapeHTML(record.pipeline)} · ${escapeHTML(record.stage)}. При интеграции здесь будет ссылка на сделку в CRM заказчика.</p>
    </details>
  </section>`;
}

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-')) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function teamPanel(records) {
  return `<details class="crm-team">
    <summary>Распределение по команде</summary>
    <ul>${[...Object.entries(managers), ['', 'Без ответственного']].map(([id, name]) =>
      `<li><span>${name}</span><strong>${records.filter(({ manager }) => manager === id).length}</strong></li>`
    ).join('')}</ul>
    <p class="lab-note">Для назначения сотрудника откройте нужную сделку.</p>
  </details>`;
}

function csvCell(value) {
  const text = String(value ?? '');
  const cell = /^[\s]*[=+\-@]|^[\t\r\n]/.test(text) ? "'" + text : text;
  return '"' + cell.replaceAll('"', '""') + '"';
}

function downloadCSV(records) {
  const rows = [['ID', 'Клиент', 'Город', 'Отрасль', 'Направление', 'Вид работ / товар', 'Воронка', 'Этап', 'Ответственный', 'Отработка', 'Следующий контакт', 'Заметка'],
    ...records.map((record) => [record.id, record.name, cityName(record.city), record.industry, directions[record.direction], record.type,
      record.pipeline, record.stage, managers[record.manager] ?? '', statuses[record.status], record.next, record.note])];
  const csv = rows.map((row) => row.map(csvCell).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  const download = document.createElement('a');
  download.href = url;
  download.download = 'perki-crm-demo.csv';
  document.body.append(download);
  download.click();
  download.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function previewMarkup(variant) {
  if (variant === 'segments') {
    const records = initial.filter(({ direction }) => direction === 'goods').slice(0, 4);
    return `<div class="crm-gallery-frame">
      <div class="crm-gallery-heading"><span>Продажа товаров</span><strong>Сегментация выборки</strong></div>
      <div class="lab-scroll"><table class="lab-table crm-preview-table">
        <thead><tr><th>Отрасль</th><th>Категория товара</th><th>Отработка</th></tr></thead>
        <tbody>${records.map((record) => `<tr><td>${record.industry}</td><td>${record.type}</td><td>${recordStatus(record)}</td></tr>`).join('')}</tbody>
      </table></div>
    </div>`;
  }
  return `<div class="crm-gallery-frame">
    <div class="crm-gallery-heading"><span>Повторные продажи</span><strong>География клиентской базы</strong></div>
    <div class="crm-preview-map" inert>${mapMarkup({ ...mapData(initial), selected: 'novosibirsk' })}</div>
  </div>`;
}

export function mount(root, options = {}) {
  mounts.get(root)?.abort();
  root.classList.add('lab-crm');
  if (options.preview) {
    root.innerHTML = previewMarkup(options.variant);
    return;
  }

  const events = new AbortController();
  mounts.set(root, events);
  const eventOptions = { signal: events.signal };
  let records = initial.map((record) => ({ ...record }));
  const drafts = { owner: new Map(), manager: new Map() };
  const changedRecords = new Set();
  const state = { role: 'owner', filters: { ...emptyFilters }, city: '', selected: '', extra: false, team: false, rules: false, message: '' };
  const roleRecords = () => records.filter((record) => state.role === 'owner' || record.manager === 'm1');
  const filtered = () => roleRecords().filter((record) => matches(record, state.filters));
  const visible = () => filtered().filter((record) => !state.city || record.city === state.city);
  const currentDrafts = () => drafts[state.role];
  const hasChanges = () => changedRecords.size > 0 || drafts.owner.size > 0 || drafts.manager.size > 0;

  function warnBeforeLeaving(event) {
    event.preventDefault();
    event.returnValue = '';
  }

  function syncLeaveWarning() {
    if (hasChanges()) window.addEventListener('beforeunload', warnBeforeLeaving, eventOptions);
    else window.removeEventListener('beforeunload', warnBeforeLeaving);
  }

  function captureDraft(form) {
    const record = roleRecords().find(({ id }) => id === form?.dataset.crmEdit);
    if (!record) return;
    const draft = {};
    for (const [name, key] of Object.entries(editingFields)) {
      const field = form.elements[name];
      if (field && field.value !== record[key]) draft[key] = field.value;
    }
    const changed = Object.keys(draft).length > 0;
    if (changed) currentDrafts().set(record.id, draft);
    else currentDrafts().delete(record.id);
    const notice = form.querySelector('[data-crm-draft]');
    if (notice) notice.hidden = !changed;
    syncLeaveWarning();
  }

  function updateEditFeedback(form) {
    form.elements.next.required = form.elements.status.value === 'season';
    form.elements.note.required = form.elements.status.value === 'closed';
    const error = form.querySelector('[data-crm-error]');
    if (error) error.textContent = '';
    for (const field of form.querySelectorAll('[aria-invalid]')) {
      field.removeAttribute('aria-invalid');
      field.removeAttribute('aria-errormessage');
    }
  }

  function showEditError(form, fieldName, message) {
    const field = form.elements[fieldName];
    const error = form.querySelector('[data-crm-error]');
    error.textContent = message;
    field.setAttribute('aria-invalid', 'true');
    field.setAttribute('aria-errormessage', error.id);
    field.focus();
  }

  function render(focus) {
    const scrollTop = root.querySelector('.crm-results__list')?.scrollTop ?? 0;
    const rows = visible();
    const selected = rows.find(({ id }) => id === state.selected);
    if (!selected) state.selected = '';
    const owner = state.role === 'owner';
    const allMatching = filtered();
    root.innerHTML = `<div class="crm-bar">
      <div><p class="crm-bar__meta">CRM / ДЕМО</p><h3>Карта повторных продаж</h3></div>
      <div class="crm-role" role="group" aria-label="Роль в демонстрации">
        <button class="lab-button" type="button" data-crm-role="owner" aria-pressed="${owner}">Владелец карты</button>
        <button class="lab-button" type="button" data-crm-role="manager" aria-pressed="${!owner}">Менеджер</button>
      </div>
    </div>
    <div class="crm-body">
      <p class="lab-note crm-role-note">${owner ? 'Владелец видит всю учебную базу и назначает ответственных.' : 'Менеджер 01 видит и обновляет только назначенные ему сделки.'} Роли переключают представление в демоверсии.</p>
      ${metrics(rows)}
      ${filtersMarkup(state.filters, owner)}
      <div class="crm-workspace">
        <section class="crm-map" aria-label="География сделок">
          ${mapMarkup({ ...mapData(allMatching), selected: state.city })}
          <div class="crm-legend" aria-label="Обозначения кластеров">
            <span data-tone="open">К контакту</span><span data-tone="active">В работе или на сезон</span><span data-tone="closed">Все отработаны</span>
          </div>
        </section>
        ${resultsList(rows, state.city, state.selected, currentDrafts())}
      </div>
      ${recordPanel(selected, owner, selected && currentDrafts().get(selected.id))}
      <div class="crm-lower">
        <details class="crm-rules">
          <summary>Правила работы с базой</summary>
          <ol>
            <li>Выберите отрасль и вид работ или категорию товара. Проверьте город и историю сделки перед звонком.</li>
            <li>Назначьте ответственного и зафиксируйте результат разговора. Для сезонного запроса укажите следующую дату.</li>
            <li>Переводите запись в «Отработано», когда результат контакта внесён в карточку.</li>
          </ol>
        </details>
        ${owner ? teamPanel(records) : ''}
      </div>
      <div class="crm-actions">
        <button class="lab-button" type="button" data-crm-export${rows.length ? '' : ' disabled'}>Выгрузить выборку CSV</button>
        <button class="lab-button" type="button" data-crm-clear>Очистить фильтры</button>
        <button class="lab-button" type="button" data-crm-reset>Сбросить демо</button>
      </div>
      <p class="lab-note crm-message" role="status">${escapeHTML(state.message || 'Учебные данные. Изменения действуют до сброса или перезагрузки страницы.')}</p>
    </div>`;
    root.querySelector('.crm-extra').open = state.extra;
    root.querySelector('.crm-rules').open = state.rules;
    const team = root.querySelector('.crm-team');
    if (team) team.open = state.team;
    root.querySelector('.crm-results__list').scrollTop = scrollTop;
    if (focus) root.querySelector(focus)?.focus({ preventScroll: true });
  }

  function captureOpenedPanels() {
    state.extra = root.querySelector('.crm-extra').open;
    state.rules = root.querySelector('.crm-rules').open;
    state.team = root.querySelector('.crm-team')?.open ?? false;
  }

  root.addEventListener('input', (event) => {
    const form = event.target.closest('[data-crm-edit]');
    if (!form) return;
    captureDraft(form);
    updateEditFeedback(form);
  }, eventOptions);

  root.addEventListener('change', (event) => {
    const field = event.target;
    if (field.closest('[data-crm-edit]')) {
      captureDraft(field.form);
      updateEditFeedback(field.form);
      return;
    }
    if (!field.closest('[data-crm-filters]') || field.name === 'q') return;
    const filters = state.filters;
    captureDraft(root.querySelector('[data-crm-edit]'));
    captureOpenedPanels();
    filters.q = field.form.elements.q.value;
    filters[field.name] = field.type === 'checkbox' ? field.checked : field.value;
    if (field.name === 'direction') filters.type = '';
    state.city = '';
    state.message = '';
    render(`[data-crm-filters] [name="${field.name}"]`);
  }, eventOptions);

  root.addEventListener('submit', (event) => {
    const form = event.target;
    if (!form.matches('[data-crm-filters], [data-crm-edit]')) return;
    event.preventDefault();
    captureOpenedPanels();
    const data = new FormData(form);
    if (form.matches('[data-crm-filters]')) {
      captureDraft(root.querySelector('[data-crm-edit]'));
      state.filters.q = String(data.get('q') ?? '').slice(0, 100);
      state.city = '';
      state.message = '';
      render('[data-crm-filters] [name="q"]');
      return;
    }

    const record = visible().find(({ id }) => id === form.dataset.crmEdit);
    if (!record) return;
    captureDraft(form);
    const status = data.get('status');
    const assigned = data.get('assigned');
    const next = String(data.get('next') ?? '');
    const note = String(data.get('note') ?? '').trim().slice(0, 240);
    if (!Object.hasOwn(statuses, status)) {
      showEditError(form, 'status', 'Выберите статус отработки.');
      return;
    }
    if (status === 'closed' && !note) {
      showEditError(form, 'note', 'Чтобы отметить сделку как «Отработано», заполните результат разговора.');
      return;
    }
    if ((status === 'season' || next || form.elements.next.validity.badInput) && !validDate(next)) {
      showEditError(form, 'next', status === 'season'
        ? 'Для статуса «На следующий сезон» укажите корректную дату следующего контакта.'
        : 'Введите корректную дату следующего контакта.');
      return;
    }
    record.status = status;
    if (state.role === 'owner' && (assigned === '' || Object.hasOwn(managers, assigned))) record.manager = assigned;
    record.next = next;
    record.note = note;
    currentDrafts().delete(record.id);
    const original = initial.find(({ id }) => id === record.id);
    const changed = Object.values(editingFields).some((key) => original[key] !== record[key]);
    if (changed) changedRecords.add(record.id);
    else changedRecords.delete(record.id);
    syncLeaveWarning();
    state.message = `Отработка ${record.id} сохранена в демонстрации.`;
    render(`[data-crm-record="${record.id}"]`);
  }, eventOptions);

  root.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button || !root.contains(button)) return;
    const { crmRole, city, crmRecord } = button.dataset;
    if (button.hasAttribute('data-crm-export')) {
      const rows = visible();
      if (rows.length) downloadCSV(rows);
      return;
    }
    if (!button.matches('[data-crm-role], [data-city], [data-crm-record], [data-crm-city-reset], [data-crm-clear], [data-crm-reset]')) return;
    captureDraft(root.querySelector('[data-crm-edit]'));
    if (button.hasAttribute('data-crm-reset') && hasChanges() &&
        !window.confirm('Сбросить демо? Сохранённые изменения и черновики в этой вкладке будут удалены.')) return;
    captureOpenedPanels();
    let focus;
    state.message = '';
    if (crmRole) {
      if (crmRole === state.role) return;
      state.role = crmRole;
      state.filters.manager = '';
      state.city = '';
      state.selected = '';
      focus = `[data-crm-role="${crmRole}"]`;
    } else if (city && Object.hasOwn(cities, city)) {
      state.city = city === state.city ? '' : city;
      const area = button.closest('.lab-map__cities') ? '.lab-map__cities' : '.lab-map';
      focus = `${area} [data-city="${city}"]`;
    } else if (crmRecord) {
      state.selected = crmRecord;
    } else if (button.hasAttribute('data-crm-city-reset')) {
      focus = `.lab-map__cities [data-city="${state.city}"]`;
      state.city = '';
    } else if (button.hasAttribute('data-crm-clear')) {
      state.filters = { ...emptyFilters };
      state.city = '';
      focus = '[data-crm-clear]';
    } else if (button.hasAttribute('data-crm-reset')) {
      records = initial.map((record) => ({ ...record }));
      drafts.owner.clear();
      drafts.manager.clear();
      changedRecords.clear();
      syncLeaveWarning();
      Object.assign(state, { role: 'owner', filters: { ...emptyFilters }, city: '', selected: '', extra: false, team: false, rules: false, message: 'Исходные демонстрационные данные восстановлены.' });
      focus = '[data-crm-reset]';
    }
    render(focus);
    if (crmRecord) root.querySelector('.crm-detail__header h3')?.focus();
  }, eventOptions);

  render();
  return () => events.abort();
}
