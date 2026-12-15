import { escapeHTML } from './html.mjs';
import { estimateCatalog, model } from './estimate-catalog.mjs';

export const estimateTitle = 'Калькулятор стоимости проекта';
export const estimateDescription = 'Выберите задачу и функции, чтобы подготовить предварительную оценку разработки и обсудить её с PERKI.';

const step = (number, title) => `<header class="estimate-step"><span>Шаг ${number}</span><h2>${title}</h2></header>`;

export function estimateBody(crumbs, contact) {
  const serialized = JSON.stringify(model, (key, value) => ['hours', 'links'].includes(key) ? undefined : value).replaceAll('<', '\\u003c');
  return `<main id="main" data-estimate>
    <div class="wrap estimate-intro">
      ${crumbs}
      <p class="kicker">Предварительная оценка проекта</p>
      <h1>Сколько может стоить ваше решение?</h1>
      <p class="intro">Выберите задачу и нужные возможности. Если пока есть только идея, поможем определить первый шаг.</p>
      <div class="actions"><a class="text-link" href="#estimate-result">Перейти к оценке ↓</a><a class="text-link" href="#contact">Обсудить задачу</a></div>
      <p class="estimate-warning">Закрытое превью · базовые цены утверждены, дополнения на согласовании</p>
    </div>
    <div class="wrap estimate-layout">
      <section class="estimate-config" aria-label="Конфигурация проекта">
        ${step(1, 'Что хотели бы создать?')}
        <div class="estimate-types">
          ${Object.entries(estimateCatalog).map(([id,{name}]) => `<button type="button" class="lab-button" data-type="${id}" aria-pressed="${id === 'unknown'}">${escapeHTML(name)}</button>`).join('')}
        </div>
        ${step(2, 'Уточним задачу')}
        <p data-estimate-intro></p><div class="lab-fields" data-estimate-fields></div>
        ${step(3, 'Дополнительные возможности')}
        <div class="estimate-extras" data-estimate-extras></div>
        <button class="lab-button estimate-reset" type="button" data-estimate-reset>Сбросить параметры направления</button>
        <noscript><p>Для локального расчёта нужен JavaScript. Вы можете сразу <a href="#contact">обсудить задачу</a>.</p></noscript>
      </section>
      <aside class="estimate-result" id="estimate-result" aria-labelledby="estimate-result-title">
        <p class="kicker">Ваш проект</p>
        <h2 id="estimate-result-title" data-estimate-type>Предварительная оценка</h2>
        <p class="estimate-amount" data-estimate-amount>После обсуждения</p>
        <p data-estimate-reason></p>
        <dl><div><dt>Срок реализации</dt><dd data-estimate-days>Уточним</dd></div><div><dt>Регулярные расходы</dt><dd data-estimate-running>Уточним</dd></div></dl>
        <h3>Состав решения</h3><ul data-estimate-list></ul>
        <p class="lab-note">Предварительная оценка. Итоговые стоимость, объём и сроки согласуем до начала работ.</p>
        <div class="estimate-result__actions"><a class="btn" href="#contact" data-estimate-discuss>Обсудить рассчитанный проект</a>
        <button type="button" class="lab-button" data-estimate-copy>Скопировать расчёт</button></div>
        <p class="lab-note">Расчёт выполняется в браузере. В MAX скопированный текст можно вставить вручную.</p>
        <p class="lab-note" role="status" data-estimate-copy-status></p>
        <label class="lab-field" hidden data-estimate-backup><span>Текст расчёта</span><textarea rows="7"></textarea></label>
        <p class="skip-link" role="status" data-estimate-announce></p>
      </aside>
    </div>
    ${contact}
    <script type="application/json" data-estimate-data>${serialized}</script>
  </main>`;
}
