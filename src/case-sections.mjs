import { caseCatalog, caseStudies } from './cases.mjs';
import { escapeHTML, heading } from './html.mjs';
import { cities } from '../assets/labs/map.js';

const months = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];

export const casePath = ({ slug }) => `/cases/${slug}/`;
const caseURL = (prefix, study) => prefix + casePath(study).slice(1);
const caseNumber = study => String(caseStudies.indexOf(study) + 1).padStart(2, '0');

function flow(steps) {
  return `<ol class="case-flow">${steps.map(step => `<li>${heading(step)}</li>`).join('')}</ol>`;
}

function yearTicks(labelled) {
  return `<ol class="case-year"${labelled ? ' aria-label="Месяцы года"' : ' aria-hidden="true"'}>${months.map(month =>
    `<li>${labelled ? month : ''}</li>`).join('')}</ol>`;
}

function cardVisual(study) {
  const { kind, shortSteps } = study.visual;
  const [value, label] = study.metrics[0];
  if (kind === 'sales') return flow(shortSteps);
  if (kind === 'roles') return `<div class="case-card__roles"><span>Сотрудник</span><span>Руководитель</span></div>`;
  return `<div class="case-card__metric"><strong>${escapeHTML(value)}</strong><span>${escapeHTML(label)}</span></div>
    ${kind === 'schedule' ? yearTicks(false) : ''}`;
}

function caseCard(study, prefix, tag) {
  const id = 'case-card-' + study.slug;
  return `<article class="case-card case-card--${study.visual.kind}" data-case-card="${study.slug}">
    <a class="case-card__link" href="${caseURL(prefix, study)}">
      <p class="case-card__category"><b>${caseNumber(study)}</b> <span>${escapeHTML(study.segment)}</span></p>
      <div class="case-card__visual">${cardVisual(study)}</div>
      <div class="case-card__heading">
        <${tag} class="case-card__title" id="${id}">${heading(study.cardTitle)}</${tag}>
        <span aria-hidden="true">↗</span>
      </div>
      <p class="case-card__result">${escapeHTML(study.cardResult)}</p>
    </a>
  </article>`;
}

export function caseListing(prefix = '', { catalog = false, crumbs = '' } = {}) {
  const tag = catalog ? 'h1' : 'h2';
  return `<section class="section ${catalog ? 'inner-hero' : 'section--line'} case-listing" id="cases" data-block="cases" aria-labelledby="cases-title">
    <div class="wrap">
      ${crumbs}
      <div class="case-listing__header">
        <${tag} class="case-listing__title" id="cases-title">${catalog ? `${heading(caseCatalog.heading[0])} <span>${heading(caseCatalog.heading[1])}</span>` : 'Как решаем реальные задачи бизнеса'}</${tag}>
        <div class="case-listing__intro">
          ${(catalog ? caseCatalog.intro : [caseCatalog.summary]).map(text => `<p>${escapeHTML(text)}</p>`).join('')}
          <p class="case-source">${escapeHTML(caseCatalog.source)}</p>
        </div>
      </div>
      <div class="case-grid">${caseStudies.map(study => caseCard(study, prefix, catalog ? 'h2' : 'h3')).join('')}</div>
      ${catalog ? '' : `<div class="case-listing__end"><a class="btn" href="${prefix}cases/">Все кейсы</a></div>`}
    </div>
  </section>`;
}

function scheduleVisual(prefix) {
  const pins = ['moscow', 'ekb', 'novosibirsk', 'irkutsk'].map(id => {
    const { x, y } = cities[id];
    return `<i style="--pin-x:${x.toFixed(2)}%;--pin-y:${y.toFixed(2)}%"></i>`;
  });
  return `<figure class="case-visual case-visual--schedule">
    <figcaption>Карта объектов и годовой график · тестовые данные</figcaption>
    <div class="case-map">
      <img src="${prefix}assets/labs/land.svg" width="1000" height="440" alt="Карта России с условными точками объектов на западе и в Сибири">
      <span class="case-map__pins" aria-hidden="true">${pins.join('')}</span>
      <small>Natural Earth</small>
    </div>
    ${yearTicks(true)}
  </figure>`;
}

function rolesVisual() {
  return `<figure class="case-visual case-visual--roles">
    <figcaption>Два режима · тестовые данные</figcaption>
    <div class="case-roles">
      <div>
        <span>Сотрудник</span>
        <strong>90%</strong>
        <p>Выполнение плана</p>
      </div>
      <div>
        <span>Руководитель</span>
        <strong>2</strong>
        <p>Модели оплаты для сравнения</p>
      </div>
    </div>
  </figure>`;
}

function storyVisual(study, prefix) {
  if (study.visual.kind === 'schedule') return scheduleVisual(prefix);
  if (study.visual.kind === 'roles') return rolesVisual();
  const caption = study.visual.kind === 'flow' ? 'Порядок работы с базой' : 'Этапы подготовки сделки';
  return `<figure class="case-visual"><figcaption>${caption}</figcaption>${flow(study.visual.steps)}</figure>`;
}

export function caseStory(study, prefix, crumbs) {
  return `<section class="section inner-hero case-hero" data-block="case-intro">
    <div class="wrap">
      ${crumbs}
      <p class="kicker">Кейс ${caseNumber(study)} · ${escapeHTML(study.segment)}</p>
      <div class="case-overview">
        <h1>${heading(study.title)}</h1>
        <dl class="case-brief">
          <div><dt>Задача</dt><dd>${escapeHTML(study.summary.problem)}</dd></div>
          <div><dt>Решение</dt><dd>${escapeHTML(study.summary.solution)}</dd></div>
          <div><dt>Результат</dt><dd>${escapeHTML(study.summary.result)}</dd></div>
        </dl>
      </div>
      <div class="case-hero__actions actions">
        <a class="btn" href="#demo">Попробовать демо</a>
        <a class="text-link" href="#contact">Обсудить похожую задачу</a>
      </div>
      <dl class="case-metrics" aria-label="Главное о кейсе">${study.metrics.map(([value, label]) => `<div>
        <dt>${escapeHTML(label)}</dt><dd>${escapeHTML(value)}</dd>
      </div>`).join('')}</dl>
      <p class="case-source">${escapeHTML(caseCatalog.source)}</p>
    </div>
  </section>
  <section class="section section--line case-narrative" data-block="case-context">
    <div class="wrap section-grid">
      <div><h2>Исходная ситуация</h2><p class="intro">${escapeHTML(study.situation)}</p></div>
      <div><h2>Бизнес-проблема</h2><p class="intro">${escapeHTML(study.problem)}</p></div>
    </div>
  </section>
  <section class="section section--dark case-narrative" data-block="case-solution">
    <div class="wrap section-grid">
      <div>
        <h2>Решение</h2>
        <p class="intro">${escapeHTML(study.solution)}</p>
        ${storyVisual(study, prefix)}
      </div>
      <div class="case-features">
        <h2>Возможности</h2>
        ${study.featureGroups.map(({ title, items, description }) => `<div>
          <h3>${heading(title)}</h3>
          ${description ? `<p>${escapeHTML(description)}</p>` : `<ul class="feature-list">${items.map(item => `<li>${escapeHTML(item)}</li>`).join('')}</ul>`}
        </div>`).join('')}
      </div>
    </div>
  </section>
  <section class="section case-narrative" data-block="case-result">
    <div class="wrap section-grid">
      <h2>Результат</h2>
      <div class="case-result__copy">${study.result.map(text => `<p>${escapeHTML(text)}</p>`).join('')}</div>
    </div>
  </section>`;
}

export function caseDemo(study, product, prefix, shell) {
  return `<section class="section section--blue case-demo" id="demo" data-block="case-demo" aria-labelledby="demo-title">
    <div class="wrap">
      <div class="section-heading section-grid">
        <h2 id="demo-title">Попробуйте демо</h2>
        <div class="case-demo__guide">
          <h3>Связанный продукт</h3>
          <a class="text-link" href="${prefix}products/${product.slug}/">${heading(product.title)}</a>
          <p>${escapeHTML(study.demoGuide)}</p>
        </div>
      </div>
      <details class="case-demo__details" data-case-demo>
        <summary><span class="case-demo__open">Открыть демо</span><span class="case-demo__close">Свернуть демо</span></summary>
        ${shell}
      </details>
    </div>
  </section>`;
}

export function otherCases(current, prefix) {
  return `<section class="section section--dark" data-block="other-cases">
    <div class="wrap section-grid">
      <div><h2>Другие кейсы</h2><a class="text-link" href="${prefix}cases/">Каталог кейсов</a></div>
      <ul class="feature-list">${caseStudies.filter(study => study !== current).map(study =>
        `<li><a class="text-link" href="${caseURL(prefix, study)}">${heading(study.cardTitle)}</a></li>`).join('')}</ul>
    </div>
  </section>`;
}

export function productCaseLinks(product, prefix) {
  const related = caseStudies.filter(study =>
    study.product === product.slug || study.relatedProducts?.includes(product.slug));
  if (!related.length) return '';
  return `<aside class="product-notes product-case-links" data-related-cases>
    <h3>Из практики</h3>
    <ul>${related.map(study => `<li><a class="text-link" href="${caseURL(prefix, study)}">${heading(study.cardTitle)}</a></li>`).join('')}</ul>
  </aside>`;
}
