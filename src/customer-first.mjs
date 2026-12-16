import { packages } from './estimate-catalog.mjs';
import { escapeHTML } from './html.mjs';

export const needs = [
  ['Хочу сократить ручную работу', 'Таблицы, обновляемые отчёты и обмен данными.', 'excel'],
  ['Хочу повысить прибыльность бизнеса', 'Расчёт себестоимости и понимание, где меняется маржа.', 'analytics'],
  ['Хочу лучше контролировать клиентов и сделки', 'Сегментация базы, статусы и план следующих контактов.', 'crm'],
  ['Хочу упростить расчёты', 'Единые правила расчёта цены, затрат и результатов.', 'calc'],
  ['Хочу повысить эффективность команды', 'Показатели, мотивация и общий график работ.', 'kpi'],
  ['Нужен сайт или свой цифровой инструмент', 'Лендинг, внутренний сервис или автоматизация одной операции.', 'site'],
];

export const services = [
  ['excel','Excel и Google Sheets','Собираем расчёты и отчёты в привычной среде. Можно начать с одной таблицы.'],
  ['calc','Бизнес-калькуляторы','Считайте цену, себестоимость и прибыль по согласованным правилам.'],
  ['analytics','Аналитика и отчётность','Сводите показатели из файлов и таблиц в отчёт, по которому удобно принимать решения.'],
  ['crm','CRM и управление продажами','Распределяйте сделки, фиксируйте договорённости и планируйте следующие контакты.'],
  ['kpi','KPI и мотивация','Сравнивайте модели оплаты и смотрите, как показатели влияют на выплаты.'],
  ['web','Веб-приложения','Объединяйте участников, сроки и данные одного процесса в рабочем инструменте.'],
  ['site','Сайты и лендинги','Помогаем посетителю понять предложение, посмотреть примеры и связаться с вами.'],
  ['bot','Боты и интеграции','Настраиваем уведомления и передачу данных по согласованным правилам.'],
];

export const estimateTypes = { 'crm-reactivation':'crm', 'crm-segmentation':'crm', 'manager-desk':'crm', 'service-map':'web', motivation:'kpi', calculators:'calc' };

const offers = {
  'crm-segmentation': 'segments', calculators: 'browser', motivation: 'kpi',
  excel: 'excel', analytics: 'dashboard', site: 'landing', bot: 'bot',
};

export function kworkLink(key) {
  const pkg = packages[offers[key]];
  return pkg ? `<p class="kwork-alternative"><a class="text-link" href="${pkg.links.kwork}" rel="noopener noreferrer">Предпочитаете оформить заказ через Kwork?</a> Сверьте состав и цену пакета в карточке.</p>` : '';
}

export function estimateLink(prefix, type = '', label = 'Оценить стоимость проекта', product = '') {
  const params = new URLSearchParams();
  if (type) params.set('type', type);
  if (type === 'crm' && product) params.set('package', product === 'crm-segmentation' ? 'segments' : 'custom');
  return `<a class="text-link" href="${prefix}estimate/${type ? '?' + escapeHTML(params.toString()) : ''}">${escapeHTML(label)}</a>`;
}

export function needsList() {
  return needs.map(([need, explanation, type]) =>
    `<a class="cf-need" href="#solution-${type}"><h3>${escapeHTML(need)}</h3><p>${escapeHTML(explanation)}</p><span aria-hidden="true">↗</span></a>`).join('\n');
}

export const serviceSlug = type => ({ calc: 'calculators', kpi: 'motivation' })[type] ?? type;

export function serviceList() {
  return services.map(([type, name, summary]) => `<article class="cf-service" id="solution-${type}">
    <h3>${escapeHTML(name)}</h3><p>${escapeHTML(summary)}</p>
    <div class="cf-service__links"><a class="btn" href="products/${serviceSlug(type)}/" aria-label="Как это работает — ${escapeHTML(name)}">Как это работает</a></div>
  </article>`).join('\n');
}
