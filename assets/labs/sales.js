const modules = [
  ['navigator', 'Навигатор продаж'],
  ['call', 'Первичный звонок'],
  ['brief', 'Оценка ТЗ'],
  ['estimate', 'Калькуляция'],
  ['order', 'Заказ-наряд'],
];

const segments = [
  { kind: 'service', industry: 'Логистика', type: 'Обслуживание площадок', seasons: ['Осень', 'Зима'], signal: 'Подготовка склада к пиковому сезону', contact: 'Руководитель эксплуатации' },
  { kind: 'service', industry: 'Производство', type: 'Обслуживание вентиляции', seasons: ['Весна', 'Осень'], signal: 'Плановая остановка линии', contact: 'Главный инженер' },
  { kind: 'trade', industry: 'Розница', type: 'Упаковка', seasons: ['Осень', 'Зима'], signal: 'Рост объёма отгрузок перед праздниками', contact: 'Руководитель закупок' },
  { kind: 'service', industry: 'Недвижимость', type: 'Сезонная подготовка зданий', seasons: ['Весна', 'Лето'], signal: 'Подготовка здания к сезону', contact: 'Управляющий объектом' },
  { kind: 'trade', industry: 'Производство', type: 'Измерительное оборудование', seasons: ['Весна', 'Лето', 'Осень', 'Зима'], signal: 'Запуск нового участка', contact: 'Руководитель технической службы' },
  { kind: 'trade', industry: 'Логистика', type: 'Расходные материалы', seasons: ['Лето', 'Осень'], signal: 'Пополнение запасов перед ростом отгрузок', contact: 'Менеджер снабжения' },
];

const callList = [
  ['Задача и повод', 'Что нужно изменить и почему вопрос возник сейчас?'],
  ['Объект и объём', 'Где выполняются работы, какие зоны и объёмы известны?'],
  ['Срок и режим доступа', 'Есть ли окна работ, пропуска и ограничения по времени?'],
  ['Критерии результата', 'Что заказчик будет проверять при приёмке?'],
  ['Порядок согласования', 'Кто согласовывает условия и как принимается решение?'],
  ['Следующий контакт', 'О чём договорились, когда вернуться к разговору?'],
];

const tradeCallList = [
  ['Повод и потребность', 'Какой товар нужен и для какого процесса?'],
  ['Номенклатура и объём', 'Какие позиции, характеристики и объёмы требуются?'],
  ['График поставки', 'Когда нужна первая партия и ожидаются ли повторные заказы?'],
  ['Условия приёмки', 'Нужны ли образцы, документы или дополнительные проверки?'],
  ['Порядок согласования', 'Кто выбирает товар и согласовывает условия закупки?'],
  ['Следующий контакт', 'О чём договорились, когда вернуться к разговору?'],
];

const briefList = [
  ['Объём подтверждён', 'Есть замеры или согласованный перечень работ.'],
  ['Условия доступа ясны', 'Учтены пропуска, высота, остановка оборудования и график.'],
  ['Состав работ зафиксирован', 'Понятны включённые и дополнительные операции.'],
  ['Ресурсы согласованы', 'Зафиксировано, кто предоставляет материалы, технику и персонал.'],
  ['Приёмка определена', 'Известны критерии результата и способ проверки.'],
  ['Сроки и риски описаны', 'Определены этапы и условия, при которых меняется расчёт.'],
];

const tradeBriefList = [
  ['Позиции согласованы', 'Зафиксированы артикулы, характеристики и допустимые аналоги.'],
  ['Объём подтверждён', 'Указаны партии, кратность упаковки и регулярность поставок.'],
  ['Срок и адрес известны', 'Есть график поставки, адрес и условия разгрузки.'],
  ['Документы определены', 'Понятны требования к сертификатам, маркировке и упаковке.'],
  ['Приёмка согласована', 'Описаны проверяемые показатели и порядок возврата.'],
  ['Условия оплаты понятны', 'Зафиксированы условия оплаты и срок действия предложения.'],
];

const estimateFields = [
  { name: 'area', label: 'Объём, м²', min: 0.1, max: 10000000, step: 0.1 },
  { name: 'norm', label: 'Норма, м² / чел.-ч', min: 0.1, max: 1000000, step: 0.1 },
  { name: 'crew', label: 'Численность, чел.', min: 1, max: 10000, step: 1 },
  { name: 'shift', label: 'Смена, ч', min: 0.5, max: 24, step: 0.5 },
  { name: 'rate', label: 'Ставка, ₽ / чел.-ч', min: 0, max: 1000000, step: 1 },
  { name: 'materials', label: 'Материалы, ₽', min: 0, max: 1000000000, step: 1 },
  { name: 'logistics', label: 'Логистика, ₽', min: 0, max: 1000000000, step: 1 },
  { name: 'price', label: 'Цена предложения, ₽', min: 0, max: 1000000000, step: 1 },
];

const orderFields = [
  { name: 'hours', label: 'Трудоёмкость, чел.-ч', min: 0.0000001, max: 100000000, step: 'any' },
  { name: 'crew', label: 'Численность, чел.', min: 1, max: 10000, step: 1 },
  { name: 'shift', label: 'Смена, ч', min: 0.5, max: 24, step: 0.5 },
  { name: 'rate', label: 'Ставка бригады, ₽ / чел.-ч', min: 0, max: 1000000, step: 1 },
  { name: 'materials', label: 'Материалы по плану, ₽', min: 0, max: 1000000000, step: 1 },
  { name: 'logistics', label: 'Логистика по плану, ₽', min: 0, max: 1000000000, step: 1 },
];

const number = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });
const hourNumber = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 7 });
const rubleNumber = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', minimumFractionDigits: 0, maximumFractionDigits: 2 });
const csvNumber = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2, useGrouping: false });
const csvHourNumber = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 7, useGrouping: false });
const calculationRules = 'Трудоёмкость передаётся без округления. На экране видно до 7 знаков после запятой. Оплата труда округляется до копейки перед суммированием расходов: половина копейки округляется вверх. Число смен округляется вверх для графика и не меняет расходы.';
const brigades = ['Бригада А', 'Бригада Б', 'Бригада В'];
const defaultBrigade = brigades[1];
let nextPanel = 0;

function escapeHTML(value) {
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value).replace(/[&<>"']/g, (char) => entities[char]);
}

function initialState(view) {
  const estimate = { area: 1800, norm: 30, crew: 3, shift: 8, rate: 620, materials: 14500, logistics: 7500, price: 86000 };
  const orderBasis = { hours: 66, crew: 3, shift: 8, rate: 660, materials: 17300, logistics: 9000 };
  return {
    view,
    filters: { kind: '', industry: '', season: '', type: '' },
    segment: null,
    drafts: Array.from({ length: segments.length + 1 }, () => ({ call: [], brief: [], notes: '' })),
    estimate,
    snapshot: prepareTransfer(estimate).snapshot,
    order: { ...orderBasis },
    orderBasis,
    hoursRatio: decimalRatio(orderBasis.hours),
    manualFields: new Set(),
    dirty: false,
    starts: '',
    brigade: defaultBrigade,
  };
}

function currentDraft(state) {
  return state.drafts[segments.indexOf(state.segment) + 1];
}

function checklistItems(state, kind) {
  const isTrade = state.segment?.kind === 'trade';
  return kind === 'call' ? (isTrade ? tradeCallList : callList) : (isTrade ? tradeBriefList : briefList);
}

function fieldError({ min, max, step }, raw) {
  const value = Number(raw);
  if (raw === '' || raw == null || !Number.isFinite(value)) return 'введите число';
  if (value < min || value > max) return `допустимо от ${hourNumber.format(min)} до ${hourNumber.format(max)}`;
  if (step === 'any') return '';
  if (step === 1) return Number.isInteger(value) ? '' : 'введите целое число';
  if (step === 0.5) return Number.isInteger(value * 2) ? '' : 'используйте шаг 0,5';
  const steps = (value - min) / step;
  return Math.abs(steps - Math.round(steps)) > Number.EPSILON * Math.max(steps, 1) * 4 ? 'используйте шаг 0,1' : '';
}

// Money is stored in integer kopecks. The ratio survives transfer even for repeating decimals.
function moneyText(cents) {
  const absolute = cents < 0n ? -cents : cents;
  const fraction = absolute % 100n;
  return `${cents < 0n ? '-' : ''}${absolute / 100n}${fraction ? '.' + String(fraction).padStart(2, '0') : ''}`;
}

const rubles = (cents) => rubleNumber.format(moneyText(cents));
const csvRubles = (cents) => moneyText(cents).replace('.', ',');

function decimalRatio(value) {
  const [whole, exponent = '0'] = String(Number(value)).split('e');
  const [integer, fraction = ''] = whole.split('.');
  const coefficient = BigInt(integer + fraction);
  const places = fraction.length - Number(exponent);
  return places < 0 ? [coefficient * 10n ** BigInt(-places), 1n] : [coefficient, 10n ** BigInt(places)];
}

function estimateHours({ area, norm }) {
  return [BigInt(Math.round(Number(area) * 10)), BigInt(Math.round(Number(norm) * 10))];
}

function totals(values, ratio, price) {
  const { crew, shift, rate, materials, logistics } = values;
  const [worked, units] = ratio;
  const labor = (worked * BigInt(Number(rate)) * 200n + units) / (units * 2n);
  const cost = labor + (BigInt(Number(materials)) + BigInt(Number(logistics))) * 100n;
  const profit = price - cost;
  const shiftCapacity = units * BigInt(Number(crew) * Number(shift) * 2);
  const shifts = Number((worked * 2n + shiftCapacity - 1n) / shiftCapacity);
  return {
    hours: Number(worked) / Number(units), shifts, labor, cost, profit,
    margin: price > 0n ? Number(profit) / Number(price) * 100 : null,
    profitability: cost > 0n ? Number(profit) / Number(cost) * 100 : null,
  };
}

function commercial(values) {
  if (estimateFields.some(field => fieldError(field, values[field.name]))) return null;
  return totals(values, estimateHours(values), BigInt(Number(values.price)) * 100n);
}

function servicePlan(state) {
  const { order, snapshot, hoursRatio, manualFields } = state;
  if (orderFields.some(field => fieldError(field, order[field.name]))) return null;
  const ratio = manualFields.has('hours') ? decimalRatio(order.hours) : hoursRatio;
  const plan = totals(order, ratio, snapshot.price);
  return { ...plan, gap: plan.cost - snapshot.cost };
}

function prepareTransfer(estimate) {
  const result = commercial(estimate);
  if (!result) return null;
  const price = BigInt(Number(estimate.price)) * 100n;
  const order = Object.fromEntries(orderFields.map(({ name }) => [name, Number(estimate[name])]));
  order.hours = result.hours;
  return {
    snapshot: { area: Number(estimate.area), hours: result.hours, price, cost: result.cost },
    order,
    hoursRatio: estimateHours(estimate),
  };
}

function validationMessage(fields, values) {
  return fields.flatMap((field) => {
    const message = fieldError(field, values[field.name]);
    return message ? [`${field.label}: ${message}.`] : [];
  }).join(' ');
}

function fieldList(fields, values) {
  return fields.map(({ name, label, min, max, step }) => `<label class="lab-field sales-field"><span>${label}</span>
    <input type="number" min="${min}" max="${max}" step="${step}" required value="${escapeHTML(values[name])}" data-sales-number="${name}">
  </label>`).join('');
}

function filterField(name, label, selected, options) {
  return `<label class="lab-field sales-field"><span>${label}</span>
    <select data-sales-filter="${name}">${options.map(([value, title]) =>
      `<option value="${escapeHTML(value)}"${selected === value ? ' selected' : ''}>${escapeHTML(title)}</option>`).join('')}</select>
  </label>`;
}

function matchingSegments(filters) {
  return segments.filter((item) =>
    (!filters.kind || item.kind === filters.kind) &&
    (!filters.industry || item.industry === filters.industry) &&
    (!filters.season || item.seasons.includes(filters.season)) &&
    (!filters.type || item.type === filters.type));
}

function unique(values) {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b, 'ru')).map((value) => [value, value]);
}

function navigator(state, preview) {
  const { filters } = state;
  const kindMatches = segments.filter((item) => !filters.kind || item.kind === filters.kind);
  const results = matchingSegments(filters);
  const fields = preview ? '' : `<div class="lab-fields sales-fields sales-fields--filters">
    ${filterField('kind', 'Направление', filters.kind, [['', 'Все направления'], ['service', 'Услуги'], ['trade', 'Товары']])}
    ${filterField('industry', 'Отрасль', filters.industry, [['', 'Все отрасли'], ...unique(kindMatches.map((item) => item.industry))])}
    ${filterField('type', filters.kind === 'service' ? 'Вид работ' : filters.kind === 'trade' ? 'Тип товара' : 'Работы или товары',
      filters.type, [['', 'Все категории'], ...unique(kindMatches.map((item) => item.type))])}
    ${filterField('season', 'Сезон', filters.season, [['', 'Весь год'], ...['Весна', 'Лето', 'Осень', 'Зима'].map((value) => [value, value])])}
  </div>`;
  const lines = preview ? results.slice(0, 3) : results;
  return `<div class="sales-section">
    <div class="sales-heading">
      <div><p class="sales-eyebrow">Сегментация</p><h3>Навигатор продаж</h3></div>
      <span class="sales-count">${results.length} из ${segments.length} сегментов</span>
    </div>
    ${preview ? '' : '<p class="sales-copy">Найдите сегмент и нажмите «К звонку», чтобы открыть список вопросов.</p>'}
    ${fields}
    ${lines.length ? `<div class="lab-scroll sales-scroll" tabindex="0" role="region" aria-label="Сегменты продаж">
      <table class="lab-table sales-table"><thead><tr><th scope="col">Отрасль / сегмент</th><th scope="col">Сезон</th><th scope="col">Повод для контакта</th>${preview ? '' : '<th scope="col">Следующий шаг</th>'}</tr></thead>
      <tbody>${lines.map((item) => `<tr>
        <td><small>${item.industry} / ${item.kind === 'service' ? 'услуги' : 'товары'}</small><strong>${item.type}</strong></td>
        <td data-sales-column="Сезон">${item.seasons.length === 4 ? 'Весь год' : item.seasons.join(', ')}</td>
        <td data-sales-column="Повод"><strong>${item.signal}</strong><small>${item.contact}</small></td>
        ${preview ? '' : `<td><button class="lab-button lab-button--action" type="button" data-sales-segment="${segments.indexOf(item)}" aria-label="К звонку: ${item.type}">К звонку</button></td>`}
      </tr>`).join('')}</tbody></table>
    </div>` : '<p class="lab-note sales-note">По этим фильтрам сегменты не найдены. Измените отрасль, сезон или другой фильтр.</p>'}
  </div>`;
}

function checklist(state, kind) {
  const isCall = kind === 'call';
  const items = checklistItems(state, kind);
  const draft = currentDraft(state);
  const checks = draft[kind];
  const done = checks.filter(Boolean).length;
  const segment = state.segment;
  const context = segment ? `<p class="lab-note sales-note"><strong>${segment.type} · ${segment.industry}</strong>${isCall ? `<br>${segment.signal}. Контакт: ${segment.contact.toLowerCase()}.` : ''}</p>` : '';
  return `<div class="sales-section">
    <div class="sales-heading">
      <div><p class="sales-eyebrow">${isCall ? 'Чек-лист разговора' : 'Чек-лист условий'}</p><h3>${isCall ? 'Первичный звонок' : 'Оценка ТЗ'}</h3></div>
      <output class="sales-count" data-sales-progress>${done} из ${items.length}</output>
    </div>
    <p class="sales-copy">${isCall ? 'Отмечайте вопросы, на которые клиент уже ответил.' : 'Отметьте условия, которые клиент подтвердил.'}</p>
    ${context}
    <div class="sales-checks" role="group" aria-label="${isCall ? 'Вопросы первого звонка' : 'Требования к ТЗ'}">
      ${items.map(([name, hint], index) => `<label class="sales-check"><input type="checkbox" data-sales-check="${index}"${checks[index] ? ' checked' : ''}>
        <span><strong>${name}</strong><small>${hint}</small></span></label>`).join('')}
    </div>
    ${isCall ? `<label class="lab-field sales-field sales-notes">Следующий шаг
      <textarea data-sales-notes maxlength="600" rows="2" placeholder="Например, согласовать время следующего звонка. Используйте вымышленные данные.">${escapeHTML(draft.notes)}</textarea>
    </label>` : `<p class="lab-note sales-note" data-sales-brief-note aria-live="polite">${done === items.length ? 'Все условия подтверждены.' : 'Перед отправкой предложения уточните оставшиеся условия.'}</p>`}
    ${!isCall && segment?.kind === 'trade' ? '<p class="lab-note sales-note">Калькуляция и заказ-наряд в демо используют пример из сферы услуг.</p>' : ''}
    <button class="lab-button lab-button--action" type="button" data-sales-view="${isCall ? 'brief' : 'estimate'}">${isCall ? 'К оценке ТЗ' : segment?.kind === 'trade' ? 'К примеру расчёта услуги' : 'К расчёту'}</button>
  </div>`;
}

function valuesFor(result, kind) {
  if (!result) return {};
  const resultValues = {
    hours: `${hourNumber.format(result.hours)} чел.-ч`,
    shifts: number.format(result.shifts),
    labor: rubles(result.labor),
    cost: rubles(result.cost),
    profit: rubles(result.profit),
    margin: result.margin == null ? '—' : `${number.format(result.margin)}%`,
  };
  if (kind === 'estimate') {
    resultValues.profitability = result.profitability == null ? '—' : `${number.format(result.profitability)}%`;
  } else {
    resultValues.gap = (result.gap > 0n ? '+' : '') + rubles(result.gap);
  }
  return resultValues;
}

function metrics(result, kind) {
  const values = valuesFor(result, kind);
  const rows = kind === 'estimate'
    ? [['profit', 'Валовая прибыль'], ['margin', 'Маржинальность'], ['profitability', 'Рентабельность затрат']]
    : [['gap', 'Отклонение от оценки'], ['margin', 'Маржа по плану'], ['profit', 'Прибыль по плану']];
  return `<div class="sales-results" role="region" aria-label="Результаты расчёта">
    <p class="sales-results-label">${kind === 'estimate' ? 'Прямая себестоимость' : 'Плановая себестоимость'}</p>
    <output class="sales-total" data-sales-output="cost">${values.cost ?? '—'}</output>
    <dl class="lab-metrics sales-result-list">${[
      ['hours', 'Трудоёмкость'], ['shifts', 'Смены'], ['labor', 'Оплата труда'], ...rows,
    ].map(([key, label]) => `<div><dt>${label}</dt><dd><output data-sales-output="${key}">${values[key] ?? '—'}</output></dd></div>`).join('')}</dl>
  </div>`;
}

function estimateMarkup(state, preview) {
  const result = commercial(state.estimate);
  const error = result ? '' : validationMessage(estimateFields, state.estimate);
  return `<div class="sales-section">
    <div class="sales-heading"><div><p class="sales-eyebrow">Коммерческий расчёт</p><h3>Стоимость и экономика работ</h3></div></div>
    ${preview ? `<div class="sales-preview-estimate">
      <dl class="sales-preview-inputs"><div><dt>Объём работ</dt><dd>${number.format(state.estimate.area)} м²</dd></div><div><dt>Цена предложения</dt><dd>${rubles(BigInt(state.estimate.price) * 100n)}</dd></div><div><dt>Маржинальность</dt><dd>${valuesFor(result, 'estimate').margin}</dd></div></dl>
      <div class="sales-results sales-results--preview"><p class="sales-results-label">Прямая себестоимость</p><span class="sales-total">${valuesFor(result, 'estimate').cost}</span></div>
    </div>` : `<p class="sales-copy">Укажите объём, цену и ресурсы, чтобы оценить прямые затраты и маржу. Суммы указаны без НДС.</p>
    <div class="sales-workspace">
      <div class="lab-fields sales-fields">${fieldList(estimateFields, state.estimate)}</div>
      ${metrics(result, 'estimate')}
    </div>
    <p class="lab-note sales-note">Маржинальность = прибыль / цена. Рентабельность затрат = прибыль / себестоимость. ${calculationRules}</p>
    <p class="lab-note sales-note sales-error" data-sales-error${result ? ' hidden' : ''} aria-live="polite">${error}</p>
    <div class="sales-actions">
      <button class="lab-button lab-button--action" type="button" data-sales-transfer${result ? '' : ' disabled'}>Передать в заказ-наряд</button>
      <button class="lab-button lab-button--action" type="button" data-sales-export="estimate"${result ? '' : ' disabled'}>Скачать расчёт в CSV</button>
    </div>`}
  </div>`;
}

function orderMarkup(state, panelId) {
  const result = servicePlan(state);
  const error = result ? '' : validationMessage(orderFields, state.order);
  const { area, price, cost, hours } = state.snapshot;
  return `<div class="sales-section">
    <div class="sales-heading"><div><p class="sales-eyebrow">Планирование сервиса</p><h3>Заказ-наряд</h3></div></div>
    <p class="sales-copy">Вверху — оценка отдела продаж. Ниже можно уточнить сроки, состав бригады и расходы на работы.</p>
    <section class="sales-commercial" aria-labelledby="${panelId}-commercial">
      <h4 id="${panelId}-commercial">Коммерческие показатели · оценка продаж</h4>
      <dl class="sales-snapshot"><div><dt>Объём по расчёту</dt><dd>${number.format(area)} м²</dd></div><div><dt>Трудоёмкость по расчёту</dt><dd>${hourNumber.format(hours)} чел.-ч</dd></div><div><dt>Цена предложения</dt><dd>${rubles(price)}</dd></div><div><dt>Оценка затрат от продаж</dt><dd>${rubles(cost)}</dd></div></dl>
    </section>
    <section class="sales-operational" aria-labelledby="${panelId}-operational">
    <h4 id="${panelId}-operational">Операционные расходы · план сервиса</h4>
    <div class="sales-workspace">
      <div class="lab-fields sales-fields">
        <label class="lab-field sales-field"><span>Плановая дата</span><input type="date" value="${escapeHTML(state.starts)}" data-sales-order="starts"></label>
        <label class="lab-field sales-field"><span>Бригада</span><select data-sales-order="brigade">
          ${brigades.map((name) => `<option${name === state.brigade ? ' selected' : ''}>${name}</option>`).join('')}
        </select></label>
        ${fieldList(orderFields, state.order)}
      </div>
      ${metrics(result, 'order')}
    </div>
    </section>
    <p class="lab-note sales-note">Правки сервиса влияют только на заказ-наряд. ${calculationRules}</p>
    <p class="lab-note sales-note sales-error" data-sales-error${result ? ' hidden' : ''} aria-live="polite">${error}</p>
    <button class="lab-button lab-button--action" type="button" data-sales-export="order"${result ? '' : ' disabled'}>Скачать заказ-наряд в CSV</button>
  </div>`;
}

function comparisonMarkup(state, transfer, panelId) {
  const currentPlan = servicePlan(state);
  const lines = [
    ['Цена предложения, ₽', csvRubles(state.snapshot.price), csvRubles(transfer.snapshot.price)],
    ['Оценка затрат продаж, ₽', csvRubles(state.snapshot.cost), csvRubles(transfer.snapshot.cost)],
    ['Плановые расходы сервиса, ₽', currentPlan ? csvRubles(currentPlan.cost) : 'Нет расчёта', csvRubles(transfer.snapshot.cost)],
    ...orderFields.map(({ name, label }) => {
      const format = name === 'hours' ? hourNumber : number;
      const display = (value) => value === '' ? 'Пусто' : format.format(Number(value));
      return [label, display(state.order[name]), display(transfer.order[name]), state.manualFields.has(name)];
    }),
  ];
  return `<div id="${panelId}-comparison" class="lab-scroll sales-comparison" role="region" aria-label="Сравнение текущего плана и нового расчёта" tabindex="0" hidden>
    <table class="lab-table">
      <thead><tr><th scope="col">Параметр</th><th scope="col">Сейчас</th><th scope="col">После замены</th></tr></thead>
      <tbody>${lines.map(([label, current, next, manual]) => `<tr${manual ? ' data-manual' : ''}><th scope="row">${label}${manual ? '<small>Ручная правка</small>' : ''}</th><td>${current}</td><td>${next}</td></tr>`).join('')}</tbody>
    </table>
  </div>`;
}

function dialogMarkup(state, decision, panelId) {
  if (!decision) return '';
  const { kind, transfer } = decision;
  const title = kind === 'reset' ? 'Сбросить демо?' : 'Обновить заказ‑наряд?';
  return `<dialog class="sales-dialog" data-sales-dialog aria-labelledby="${panelId}-decision" aria-describedby="${panelId}-decision-note">
    <h4 id="${panelId}-decision">${title}</h4>
    ${kind === 'reset'
      ? `<p id="${panelId}-decision-note">Введённые данные, расчёты и чек-листы будут сброшены.</p>
        <div class="sales-actions">
          <button type="button" class="lab-button sales-quiet" data-sales-cancel autofocus>Отмена</button>
          <button type="button" class="lab-button lab-button--action lab-button--danger" data-sales-reset-confirm>Сбросить данные</button>
        </div>`
      : `<p id="${panelId}-decision-note">В заказ-наряде есть ручные правки. Можно сохранить их или заменить все расчётные поля новыми данными. Оценка продаж обновится в обоих случаях. Дата и бригада сохранятся.</p>
        <div class="sales-actions">
          <button type="button" class="lab-button lab-button--action" data-sales-transfer-choice="keep" autofocus>Сохранить ручные изменения</button>
          <button type="button" class="lab-button lab-button--action lab-button--danger" data-sales-transfer-choice="replace">Обновить данные из коммерческого расчёта</button>
          <button type="button" class="lab-button sales-quiet" data-sales-compare aria-controls="${panelId}-comparison" aria-expanded="false">Сравнить текущие и новые значения</button>
          <button type="button" class="lab-button sales-quiet" data-sales-cancel>Отмена</button>
        </div>
        ${comparisonMarkup(state, transfer, panelId)}`}
  </dialog>`;
}

function downloadCSV(fileName, rows) {
  const csv = rows.map((row) => row.map((field) => `"${String(field).replaceAll('"', '""')}"`).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportCalculation(state, kind) {
  const estimate = kind === 'estimate';
  const values = estimate ? state.estimate : state.order;
  const result = estimate ? commercial(values) : servicePlan(state);
  if (!result) return;
  const rows = [
    ['PERKI', estimate ? 'Коммерческий расчёт' : 'Заказ-наряд'],
    ['Режим', 'Учебный пример. Суммы без НДС.'],
    ...(estimate ? [] : [['Плановая дата', state.starts || 'Не выбрана'], ['Бригада', state.brigade],
      ['Объём предложения, м²', csvNumber.format(state.snapshot.area)], ['Цена предложения, ₽', csvRubles(state.snapshot.price)],
      ['Оценка затрат продаж, ₽', csvRubles(state.snapshot.cost)]]),
    ...(estimate ? estimateFields : orderFields.filter(({ name }) => name !== 'hours')).map(({ name, label }) => [label, csvNumber.format(values[name])]),
    ['Трудоёмкость, чел.-ч', csvHourNumber.format(result.hours)],
    ['Смены', result.shifts],
    ['Себестоимость, ₽', csvRubles(result.cost)],
    ['Прибыль, ₽', csvRubles(result.profit)],
    ['Маржинальность, %', result.margin == null ? '—' : csvNumber.format(result.margin)],
    estimate
      ? ['Рентабельность затрат, %', result.profitability == null ? '—' : csvNumber.format(result.profitability)]
      : ['Отклонение от оценки продаж, ₽', csvRubles(result.gap)],
    ['Правило расчёта', calculationRules],
  ];
  downloadCSV(estimate ? 'perki-commercial-estimate.csv' : 'perki-service-order.csv', rows);
}

export function mount(root, { preview = false, variant = 'navigator' } = {}) {
  const initialView = modules.some(([id]) => id === variant) ? variant : 'navigator';
  let state = initialState(initialView);
  let decision = null;
  const panelId = `sales-module-${++nextPanel}`;
  root.classList.add('lab-sales');
  if (preview) {
    root.classList.add('sales-preview');
    root.innerHTML = variant === 'estimate' ? estimateMarkup(state, true) : navigator(state, true);
    return;
  }

  function render(focusSelector, focusOptions = { preventScroll: true }) {
    let panel;
    switch (state.view) {
      case 'navigator': panel = navigator(state, false); break;
      case 'call': panel = checklist(state, 'call'); break;
      case 'brief': panel = checklist(state, 'brief'); break;
      case 'estimate': panel = estimateMarkup(state, false); break;
      case 'order': panel = orderMarkup(state, panelId); break;
    }
    root.innerHTML = `<div class="sales-frame">
      <div class="lab-toolbar sales-toolbar">
        <div><p class="sales-eyebrow">Коммерческий кабинет</p><p class="sales-title">Рабочий инструмент менеджера</p></div>
        <button class="lab-button lab-button--action" type="button" data-sales-reset>Сбросить демо</button>
      </div>
      <div class="lab-tabs sales-tabs" role="group" aria-label="Модули кабинета">
        ${modules.map(([id, name]) => `<button type="button" data-sales-tab="${id}" aria-pressed="${id === state.view}" aria-controls="${panelId}">${name}</button>`).join('')}
      </div>
      <div id="${panelId}">${panel}</div>
      <p class="sales-footer">Демонстрационные сценарии и расчёты · вымышленные данные</p>
      ${dialogMarkup(state, decision, panelId)}
    </div>`;
    if (focusSelector) root.querySelector(focusSelector)?.focus(focusOptions);
  }

  function setView(view) {
    state.view = view;
    render(`[data-sales-tab="${view}"]`, { preventScroll: false });
  }

  function updateFigures() {
    const estimating = state.view === 'estimate';
    const result = estimating ? commercial(state.estimate) : servicePlan(state);
    const values = valuesFor(result, state.view);
    for (const value of root.querySelectorAll('[data-sales-output]')) {
      value.value = values[value.dataset.salesOutput] ?? '—';
    }
    const error = root.querySelector('[data-sales-error]');
    error.hidden = Boolean(result);
    error.textContent = result ? '' : validationMessage(estimating ? estimateFields : orderFields, estimating ? state.estimate : state.order);
    for (const button of root.querySelectorAll('[data-sales-transfer], [data-sales-export]')) button.disabled = !result;
  }

  function finishDialog() {
    const returnFocus = decision.kind === 'reset' ? '[data-sales-reset]' : '[data-sales-transfer]';
    decision = null;
    render(returnFocus);
  }

  function openDialog(nextDecision) {
    decision = nextDecision;
    render();
    const dialog = root.querySelector('[data-sales-dialog]');
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      finishDialog();
    });
    dialog.showModal();
  }

  function reset() {
    decision = null;
    state = initialState(initialView);
    render('[data-sales-reset]');
  }

  function applyTransfer(transfer, preserveEdits) {
    const manual = preserveEdits ? state.manualFields : new Set();
    const updated = { ...transfer.order };
    for (const name of manual) updated[name] = state.order[name];
    state.snapshot = transfer.snapshot;
    state.order = updated;
    state.orderBasis = transfer.order;
    state.hoursRatio = transfer.hoursRatio;
    state.manualFields = manual;
    state.dirty = true;
    decision = null;
    setView('order');
  }

  root.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button || !root.contains(button)) return;
    const action = button.dataset;
    if (decision) {
      if ('salesCancel' in action) finishDialog();
      else if (decision.kind === 'reset' && 'salesResetConfirm' in action) reset();
      else if (decision.kind === 'transfer' && (action.salesTransferChoice === 'keep' || action.salesTransferChoice === 'replace')) {
        applyTransfer(decision.transfer, action.salesTransferChoice === 'keep');
      } else if (decision.kind === 'transfer' && 'salesCompare' in action) {
        const panel = root.querySelector('.sales-comparison');
        panel.hidden = !panel.hidden;
        button.setAttribute('aria-expanded', String(!panel.hidden));
      }
      return;
    }

    if ('salesReset' in action) {
      if (state.dirty) openDialog({ kind: 'reset' });
      else reset();
    } else if (action.salesTab || action.salesView) {
      setView(action.salesTab || action.salesView);
    } else if ('salesSegment' in action) {
      state.segment = segments[Number(action.salesSegment)];
      setView('call');
    } else if ('salesTransfer' in action) {
      const transfer = prepareTransfer(state.estimate);
      if (!transfer) return;
      if (state.manualFields.size || state.starts || state.brigade !== defaultBrigade) openDialog({ kind: 'transfer', transfer });
      else applyTransfer(transfer, false);
    } else if (action.salesExport) {
      exportCalculation(state, action.salesExport);
    }
  });

  root.addEventListener('input', (event) => {
    const { target } = event;
    if (target.dataset.salesNumber) {
      const name = target.dataset.salesNumber;
      state[state.view][name] = target.value;
      if (state.view === 'order') {
        if (target.value !== '' && Number(target.value) === state.orderBasis[name]) state.manualFields.delete(name);
        else state.manualFields.add(name);
      }
      state.dirty = true;
      updateFigures();
    } else if ('salesNotes' in target.dataset) {
      currentDraft(state).notes = target.value;
      state.dirty = true;
    } else if (target.dataset.salesOrder) {
      state[target.dataset.salesOrder] = target.value;
      state.dirty = true;
    }
  });

  root.addEventListener('change', (event) => {
    const { target } = event;
    const filter = target.dataset.salesFilter;
    const check = target.dataset.salesCheck;
    const order = target.dataset.salesOrder;
    if (filter) {
      state.filters[filter] = target.value;
      if (filter === 'kind') {
        state.filters.industry = '';
        state.filters.type = '';
      }
      render(`[data-sales-filter="${filter}"]`);
    } else if (check !== undefined) {
      const checks = currentDraft(state)[state.view];
      checks[Number(check)] = target.checked;
      state.dirty = true;
      const done = checks.filter(Boolean).length;
      const total = checklistItems(state, state.view).length;
      root.querySelector('[data-sales-progress]').value = `${done} из ${total}`;
      const note = root.querySelector('[data-sales-brief-note]');
      if (note) note.textContent = done === total ? 'Все условия подтверждены.' : 'Перед отправкой предложения уточните оставшиеся условия.';
    } else if (order) {
      state[order] = target.value;
      state.dirty = true;
    }
  });

  render();
}
