const directions = { service: 'Услуги', goods: 'Товары' };
const issueLabels = {
  duplicate: 'Возможные дубли',
  industry: 'Без отрасли',
  category: 'Без категории',
  city: 'Без города',
};

// Синтетическая выгрузка. Повтор кода клиента может быть дублем или второй сделкой.
const records = [
  ['S-101', 'КЛ-01', 'service', 'Производство', 'Техническое обслуживание', 'Новосибирск'],
  ['S-102', 'КЛ-02', 'service', 'Производство', 'Диагностика', 'Екатеринбург'],
  ['S-103', 'КЛ-03', 'service', 'Недвижимость', 'Высотные работы', 'Санкт-Петербург'],
  ['S-104', 'КЛ-04', 'service', 'Недвижимость', 'Высотные работы', 'Москва'],
  ['S-105', 'КЛ-05', 'goods', 'Логистика', 'Расходные материалы', 'Новосибирск'],
  ['S-106', 'КЛ-05', 'goods', 'Логистика', 'Расходные материалы', 'Новосибирск'],
  ['S-107', 'КЛ-06', 'goods', 'Логистика', 'Инструмент', 'Хабаровск'],
  ['S-108', 'КЛ-07', 'goods', 'Розница', 'Комплектующие', 'Красноярск'],
  ['S-109', 'КЛ-08', 'service', 'Производство', '', 'Казань'],
  ['S-110', 'КЛ-09', 'goods', '', 'Инструмент', 'Москва'],
  ['S-111', 'КЛ-10', 'service', 'Недвижимость', 'Сезонный сервис', ''],
  ['S-112', 'КЛ-11', 'goods', 'Розница', 'Комплектующие', 'Казань'],
  ['S-113', 'КЛ-12', 'service', 'Логистика', 'Техническое обслуживание', 'Иркутск'],
  ['S-114', 'КЛ-13', 'goods', 'Производство', 'Комплектующие', 'Красноярск'],
  ['S-115', 'КЛ-14', 'service', 'Розница', '', ''],
  ['S-116', 'КЛ-15', 'goods', 'Производство', 'Инструмент', 'Екатеринбург'],
].map(([id, client, direction, industry, category, city]) => ({ id, client, direction, industry, category, city }));

const clientCounts = new Map();
for (const { client } of records) clientCounts.set(client, (clientCounts.get(client) ?? 0) + 1);
const industries = [...new Set(records.map(({ industry }) => industry).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ru'));
const defaults = { direction: '', industry: '', groupBy: 'industry' };
const mounts = new WeakMap();

function issues(record) {
  const found = [];
  if (clientCounts.get(record.client) > 1) found.push('duplicate');
  for (const key of ['industry', 'category', 'city']) {
    if (!record[key]) found.push(key);
  }
  return found;
}

function rowsWithIssues(rows) {
  return rows.filter((record) => issues(record).length > 0);
}

function totals(rows) {
  return {
    service: rows.filter(({ direction }) => direction === 'service').length,
    goods: rows.filter(({ direction }) => direction === 'goods').length,
    flagged: rowsWithIssues(rows).length,
  };
}

function metrics(rows) {
  const { service, goods, flagged } = totals(rows);
  return `<div class="seg-metrics" aria-label="Итоги выборки">
    ${[
      [rows.length, 'Записей в выборке'],
      [service, 'Услуги'],
      [goods, 'Товары'],
      [flagged, 'Требуют проверки'],
    ].map(([value, name]) => `<div><strong>${value}</strong><span>${name}</span></div>`).join('')}
  </div>`;
}

function breakdown(rows, grouping) {
  const groups = new Map();
  for (const row of rows) {
    const label = grouping === 'industry'
      ? row.industry || 'Отрасль не указана'
      : row.category || 'Категория не указана';
    const group = groups.get(label) ?? { label, service: 0, goods: 0 };
    group[row.direction] += 1;
    groups.set(label, group);
  }
  return [...groups.values()].sort((a, b) =>
    (b.service + b.goods) - (a.service + a.goods) || a.label.localeCompare(b.label, 'ru')
  );
}

function segmentOverview(rows, grouping) {
  const grouped = breakdown(rows, grouping);
  if (!grouped.length) return '<p class="seg-empty">В этой выборке нет записей. Измените фильтры.</p>';
  const max = grouped[0].service + grouped[0].goods;
  return `<div class="seg-analysis">
    <div class="seg-analysis__heading">
      <h4>${grouping === 'industry' ? 'Клиенты по отраслям' : 'Виды работ и категории товаров'}</h4>
      <div class="seg-legend"><span>Услуги</span><span>Товары</span></div>
    </div>
    <ul class="seg-bars">
      ${grouped.map(({ label, service, goods }) => `<li>
        <div class="seg-bars__label"><span>${label}</span><strong>${service + goods}</strong></div>
        <div class="seg-bars__track" role="img" aria-label="${label}: услуги ${service}, товары ${goods}">
          <span style="width:${100 * service / max}%"></span><span style="width:${100 * goods / max}%"></span>
        </div>
      </li>`).join('')}
    </ul>
  </div>`;
}

function qualityOverview(rows) {
  const reviewed = rows.map((row) => [row, issues(row)]).filter(([, found]) => found.length);
  const types = Object.entries(issueLabels).map(([key, label]) => [label, reviewed.filter(([, found]) => found.includes(key)).length]);
  return `<div class="seg-analysis">
    <div class="seg-analysis__heading"><h4>Проверка качества</h4></div>
    <div class="seg-issues" aria-label="Типы замечаний">
      ${types.map(([label, count]) => `<div><span>${label}</span><strong>${count}</strong></div>`).join('')}
    </div>
    <p class="lab-note">У записи может быть несколько замечаний. Если код клиента повторяется, сверьте сделки в CRM.</p>
    ${reviewed.length ? `<div class="lab-scroll seg-scroll" tabindex="0" role="region" aria-label="Записи с замечаниями"><table class="lab-table">
      <caption>Записи с замечаниями</caption><thead><tr><th scope="col">Запись</th><th scope="col">Код клиента</th><th scope="col">Замечания</th></tr></thead>
      <tbody>${reviewed.map(([row, found]) => `<tr><th scope="row">${row.id}</th><td>${row.client}</td><td>${found.map((key) => issueLabels[key]).join(', ')}</td></tr>`).join('')}</tbody>
    </table></div>` : '<p class="seg-empty">В выбранных записях замечаний нет.</p>'}
  </div>`;
}

function recommendations(rows) {
  if (!rows.length) return '';
  const { flagged } = totals(rows);
  const next = breakdown(rows, 'industry').find(({ label }) => label !== 'Отрасль не указана');
  return `<aside class="seg-next">
    <span>Следующий шаг</span>
    <p>${flagged
      ? 'Перед передачей списка менеджерам проверьте записи с замечаниями.'
      : 'Проверьте, что одинаковые отрасли и услуги названы одинаково.'}</p>
    ${next ? `<p>Один из крупнейших сегментов: «${next.label}». Записей в нём: ${next.service + next.goods}.</p>` : ''}
  </aside>`;
}

function dropdown(name, label, values, active) {
  return `<label class="lab-field"><span>${label}</span><select name="${name}" data-seg-filter>${values.map(([value, text]) =>
    `<option value="${value}"${active === value ? ' selected' : ''}>${text}</option>`).join('')}</select></label>`;
}

function csvText(rows) {
  const values = [['Запись', 'Код клиента', 'Тип бизнеса', 'Отрасль', 'Вид работ / категория товара', 'Город', 'Замечания'],
    ...rows.map((row) => [row.id, row.client, directions[row.direction], row.industry, row.category, row.city,
      issues(row).map((key) => issueLabels[key]).join(', ')])];
  return values.map((fields) => fields.map((value) => '"' + value.replaceAll('"', '""') + '"').join(';')).join('\r\n');
}

function exportRows(rows, flaggedOnly) {
  const url = URL.createObjectURL(new Blob(['\uFEFF', csvText(rows)], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = flaggedOnly ? 'perki-segments-issues-demo.csv' : 'perki-segments-demo.csv';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function mount(root, { preview = false, variant = 'segments' } = {}) {
  mounts.get(root)?.abort();
  root.classList.add('lab-segmentation');
  if (preview) {
    root.innerHTML = `<div class="seg-preview">
      <div class="seg-preview__top"><strong>${variant === 'quality' ? 'Качество данных' : 'Сегменты клиентской базы'}</strong></div>
      ${metrics(records)}
      ${variant === 'quality' ? qualityOverview(records) : segmentOverview(records, 'industry')}
    </div>`;
    return;
  }

  const events = new AbortController();
  mounts.set(root, events);
  const eventOptions = { signal: events.signal };
  const initialView = variant === 'quality' ? 'quality' : 'segments';
  let state = { ...defaults, view: initialView };
  const filtered = () => records.filter((row) =>
    (!state.direction || row.direction === state.direction) &&
    (!state.industry || row.industry === state.industry || (state.industry === 'unknown' && !row.industry))
  );

  function render(focus, message) {
    const visible = filtered();
    const flagged = rowsWithIssues(visible);
    const segments = state.view === 'segments';
    root.innerHTML = `<div class="lab-toolbar">
      <div class="lab-tabs" aria-label="Раздел отчёта" role="group">
        <button class="lab-button" type="button" data-seg-view="segments" aria-pressed="${segments}">Сегменты</button>
        <button class="lab-button" type="button" data-seg-view="quality" aria-pressed="${!segments}">Качество данных</button>
      </div>
    </div>
    <div class="lab-fields seg-filters">
      ${dropdown('direction', 'Тип бизнеса', [['', 'Все направления'], ...Object.entries(directions)], state.direction)}
      ${dropdown('industry', 'Отрасль', [['', 'Все отрасли'], ...industries.map((name) => [name, name]), ['unknown', 'Без отрасли']], state.industry)}
      ${segments ? dropdown('groupBy', 'Группировка', [['industry', 'По отраслям'], ['category', 'По видам работ и товарам']], state.groupBy) : ''}
    </div>
    ${metrics(visible)}
    ${segments ? segmentOverview(visible, state.groupBy) : qualityOverview(visible)}
    ${recommendations(visible)}
    <div class="seg-actions">
      <div class="seg-exports" role="group" aria-label="Экспорт CSV">
        <button class="lab-button lab-button--action" type="button" data-seg-export="all"${visible.length ? '' : ' disabled'}>Выгрузить всю текущую выборку (${visible.length})</button>
        <button class="lab-button lab-button--action" type="button" data-seg-export="flagged"${flagged.length ? '' : ' disabled'}>Выгрузить только записи с замечаниями (${flagged.length})</button>
      </div>
      <button class="lab-button lab-button--action" type="button" data-seg-reset>Сбросить демо</button>
    </div>
    <p class="lab-note" data-seg-message role="status">${message ?? 'Для проверки сегментов используется учебная база.'}</p>`;
    if (focus) root.querySelector(focus)?.focus({ preventScroll: true });
  }

  root.addEventListener('change', (event) => {
    const field = event.target;
    if (!field.matches('select[data-seg-filter]')) return;
    state[field.name] = field.value;
    render(`select[name="${field.name}"]`, `Записей после фильтрации: ${filtered().length}.`);
  }, eventOptions);

  root.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button || !root.contains(button)) return;
    if (button.hasAttribute('data-seg-export')) {
      const flaggedOnly = button.dataset.segExport === 'flagged';
      const rows = flaggedOnly ? rowsWithIssues(filtered()) : filtered();
      if (rows.length) {
        exportRows(rows, flaggedOnly);
        root.querySelector('[data-seg-message]').textContent = `Подготовлен CSV. Записей в файле: ${rows.length}.`;
      }
      return;
    }
    if (button.hasAttribute('data-seg-reset')) {
      state = { ...defaults, view: initialView };
      render('[data-seg-reset]', 'Исходная выборка восстановлена.');
      return;
    }
    if (button.dataset.segView) {
      state.view = button.dataset.segView;
      render(`[data-seg-view="${state.view}"]`);
    }
  }, eventOptions);

  render();
  return () => events.abort();
}
