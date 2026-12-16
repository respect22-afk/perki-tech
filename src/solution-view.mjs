import { details, expanded, services, needs, paths } from './catalog.mjs';
import { serviceSlug } from './customer-first.mjs';
import { estimateTypes } from './customer-first.mjs';
import { products } from './site.mjs';
export const taskCards = needs
  .map(([name, desc]) => `<article class="card need"><h3>${name}</h3><p>${desc}</p></article>`)
  .join('');
export const cards = services
  .map(
    ([id, title, desc]) =>
      `<article class="card solution" id="solution-${id}"><div class="solution-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[id]}</svg></div><h3>${title}</h3><p>${desc}</p><a class="btn solution-cta" href="products/${serviceSlug(id)}/" aria-label="Как это работает — ${title}">Как это работает <span class="turn-arrow" aria-hidden="true">↗</span></a></article>`,
  )
  .join('');
export function view(product) {
  const row = services.find(([type]) => serviceSlug(type) === product.slug);
  const [id, title, desc] = row || [estimateTypes[product.slug], product.title, product.summary];
  const [audience, , , features] = row ? details[id] : [product.audience, null, null, product.features];
  const [tasksText, howText, outputText] = row
    ? expanded[id]
    : [product.task, product.scenario, product.outcome];
  const preset =
    id === 'crm'
      ? '&amp;package=' +
        (product.slug === 'manager-desk' || product.slug === 'crm-reactivation' ? 'custom' : 'segments')
      : '';
  const related = products
    .filter((p) => estimateTypes[p.slug] === id && p.slug !== product.slug)
    .map((p) => `<div class="wrap related"><a href="../${p.slug}/">${p.title}</a></div>`)
    .join('');
  return `<main id="main"><section class="hero has-ribbon" id="top"><div class="ribbon ribbon-hero" aria-hidden="true"><svg viewBox="0 0 960 600"><use href="#metalRibbon"/></svg></div><div class="wrap"><nav class="crumb" aria-label="Хлебные крошки"><a href="../../#top">Главная</a><span>/</span><a href="../../#solutions">Решения</a><span>/</span><span>${title}</span></nav><p class="kicker">Цифровые решения PERKI</p><h1>${title}</h1><div class="solution-lead"><p>${desc}</p><div class="actions"><a class="btn" href="../../#about">Обсудить задачу <span class="turn-arrow" aria-hidden="true">↗</span></a><a class="btn secondary" href="../../estimate/?type=${id}${preset}">Оценить стоимость</a></div></div><div class="solution-facts"><div><h2 class="fact">Кому подойдёт</h2><p>${audience}</p></div><div><h2 class="fact">Результат для бизнеса</h2><p>${outputText}</p></div></div></div></section><section class="section alt" id="how"><div class="wrap solution-detail"><div><h2>Какие задачи решает</h2><p>${tasksText}</p><h2 class="detail-subhead">Как это работает</h2><p>${howText}</p></div><div><h3>Возможности</h3><ul class="feature-list">${features.map((f) => '<li>' + f + '</li>').join('')}</ul></div></div></section><section class="section" id="other"><div class="wrap solution-bottom"><div><h2>Другие решения</h2></div><a class="btn secondary" href="../../#solutions">К списку решений <span class="turn-arrow" aria-hidden="true">↗</span></a></div>${related}</section></main>`;
}
