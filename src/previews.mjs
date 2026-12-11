import { cities } from '../assets/labs/map.js';

const screens = {
  crm: 'Карта CRM',
  segmentation: 'Анализ CRM',
  service: 'План-график',
  sales: 'Коммерческий кабинет',
  kpi: 'Мотивация и KPI',
  calculators: 'Экономика заказа',
};

function metrics(values) {
  return `<div class="interface-preview__metrics">${values.map(([value, name]) =>
    `<div><strong>${value}</strong><span>${name}</span></div>`).join('')}</div>`;
}

function rows(entries) {
  return `<dl class="interface-preview__rows">${entries.map(([name, value]) =>
    `<div><dt>${name}</dt><dd>${value}</dd></div>`).join('')}</dl>`;
}

function mapMarkers() {
  const locations = [
    ['spb', 1], ['moscow', 2, 'selected'], ['kazan', 1], ['ekb', 1],
    ['novosibirsk', 2], ['barnaul', 1], ['krasnoyarsk', 1],
    ['irkutsk', 1], ['khabarovsk', 1], ['vladivostok', 1],
  ];
  return locations.map(([id, count, selected]) => {
    const { x, y } = cities[id];
    return `<span class="interface-preview__pin${selected ? ' interface-preview__pin--selected' : ''}" style="--pv-x:${x.toFixed(2)}%;--pv-y:${y.toFixed(2)}%">${count}</span>`;
  }).join('');
}

function crmScreen() {
  return `<div class="interface-preview__body interface-preview__crm">
    ${metrics([['13', 'сделок'], ['10', 'городов'], ['6', 'к звонку']])}
    <div class="interface-preview__geo">
      <div class="interface-preview__map">
        <span class="interface-preview__map-label">Повторные продажи</span>
        ${mapMarkers()}
        <span class="interface-preview__map-source">Natural Earth</span>
      </div>
      <div class="interface-preview__deals">
        <strong>Москва</strong>
        <span>2 сделки</span>
        <div><small>D-051</small><span>Линия А</span><em>К контакту</em></div>
        <div><small>D-064</small><span>Линия Б</span><em>В работе</em></div>
      </div>
    </div>
  </div>`;
}

function segmentationScreen() {
  return `<div class="interface-preview__body interface-preview__segmentation">
    <div class="interface-preview__deck">
      <strong>Клиенты по отраслям</strong><span>Все направления</span>
    </div>
    <div class="interface-preview__segments">
      <div class="interface-preview__chart">
        ${[['Производство', 3, 2], ['Логистика', 1, 3], ['Недвижимость', 3, 0], ['Розница', 1, 2], ['Без отрасли', 0, 1]].map(([name, service, trade]) =>
          `<div><span>${name}</span><span class="interface-preview__bar"><i style="--pv-fill:${service * 20}%"></i><i style="--pv-fill:${trade * 20}%"></i></span><b>${service + trade}</b></div>`).join('')}
      </div>
      <div class="interface-preview__summary">
        <strong>16</strong><span>записей в выборке</span>
        ${rows([['Услуги', '8'], ['Товары', '8']])}
      </div>
    </div>
  </div>`;
}

function serviceScreen() {
  const columns = [
    ['Январь', [['Складской блок Б', 'Бригада № 3', '12–19 января', 'finished']]],
    ['Февраль', [['Деловой центр', 'Бригада № 2', '8–20 февраля', 'active'], ['Распредцентр', 'Бригада № 1', '24 февраля — 5 марта', 'scheduled']]],
    ['Март', [['Сервисная зона', 'Бригада № 4', '11–15 марта', 'scheduled']]],
  ];
  return `<div class="interface-preview__body interface-preview__service">
    <div class="interface-preview__deck"><strong>Доска объектов</strong><span>План на 2027 год</span></div>
    <div class="interface-preview__calendar">
      ${columns.map(([month, cards]) => `<div>
        <div class="interface-preview__month"><strong>${month}</strong><span>${cards.length}</span></div>
        ${cards.map(([name, crew, date, status]) => `<div class="interface-preview__job interface-preview__job--${status}">
          <strong>${name}</strong><span>${crew}</span><small>${date}</small>
        </div>`).join('')}
      </div>`).join('')}
    </div>
  </div>`;
}

function salesScreen() {
  return `<div class="interface-preview__body interface-preview__sales">
    <div class="interface-preview__pipeline">
      <span>Навигатор</span><span>Звонок</span><span>Оценка ТЗ</span><span>Калькуляция</span>
    </div>
    <div class="interface-preview__sales-grid">
      <div class="interface-preview__sales-list">
        <div class="interface-preview__selected"><span>Логистика</span><strong>Обслуживание площадок</strong></div>
        <div><span>Производство</span><strong>Сервис вентиляции</strong></div>
        <div><span>Недвижимость</span><strong>Подготовка зданий</strong></div>
      </div>
      <div class="interface-preview__brief">
        <strong>Карточка сегмента</strong>
        ${rows([['Сезон', 'Осень и зима'], ['Контакт', 'Эксплуатация']])}
        <p>Подготовка склада к пиковому сезону</p>
      </div>
    </div>
  </div>`;
}

function kpiScreen() {
  return `<div class="interface-preview__body interface-preview__kpi">
    <div class="interface-preview__deck"><strong>Результаты за месяц</strong><span>Сотрудник</span></div>
    <div class="interface-preview__kpi-grid">
      <div class="interface-preview__performance">
        <span>Выполнение плана</span>
        <strong>90%</strong>
        <span class="interface-preview__bar"><i style="--pv-fill:90%"></i></span>
        ${rows([['План', '500 000 ₽'], ['Факт', '450 000 ₽']])}
      </div>
      <div class="interface-preview__receipt">
        <span>Прогноз начислений</span>
        <strong>91 000 ₽</strong>
        ${rows([['Оклад', '60 000 ₽'], ['Комиссия', '13 500 ₽'], ['KPI и премия', '17 500 ₽']])}
      </div>
    </div>
  </div>`;
}

function calculatorScreen() {
  return `<div class="interface-preview__body interface-preview__calculator">
    <div class="interface-preview__deck"><strong>Расчёт цены и маржи</strong><span>Услуги</span></div>
    <div class="interface-preview__calc-grid">
      <div class="interface-preview__costs">
        <strong>Себестоимость</strong>
        ${rows([['Работы', '37 200 ₽'], ['Материалы', '14 500 ₽'], ['Логистика', '7 500 ₽']])}
        <b>59 200 ₽</b>
      </div>
      <div class="interface-preview__margin">
        <span>Маржинальность</span>
        <strong>31,2%</strong>
        ${rows([['Цена предложения', '86 000 ₽'], ['Валовая прибыль', '26 800 ₽']])}
      </div>
    </div>
  </div>`;
}

const renderers = {
  crm: crmScreen,
  segmentation: segmentationScreen,
  service: serviceScreen,
  sales: salesScreen,
  kpi: kpiScreen,
  calculators: calculatorScreen,
};

export function interfacePreview(key) {
  if (!Object.hasOwn(renderers, key)) throw new Error(`Неизвестный интерфейс: ${key}`);
  return `<div class="interface-preview interface-preview--${key}" aria-hidden="true">
    <div class="interface-preview__barhead">
      <strong class="interface-preview__brand">perki<span>.</span></strong>
      <span>${screens[key]}</span>
      <small>Демо</small>
    </div>
    ${renderers[key]()}
  </div>`;
}
