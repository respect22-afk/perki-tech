import { createEstimator } from './quote.mjs';
const model = JSON.parse(document.querySelector('[data-estimate-data]').textContent);
const { catalog, packages, packageCopy, commonIncluded } = model;
const { estimateProject, quoteText, money, range, surcharge, duration, own } = createEstimator(
  model,
  model.previewPercent,
);
const $ = (s) => document.querySelector(s),
  el = (tag, cls, txt) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt) e.textContent = txt;
    return e;
  };
const params = new URLSearchParams(location.search),
  order = ['excel', 'calc', 'analytics', 'crm', 'kpi', 'web', 'site', 'bot', 'unknown'];
let type =
  params.getAll('type').length === 1 && own(catalog, params.get('type')) ? params.get('type') : 'calc';
const remembered = {},
  states = {};
const defaultScenario = (id) => Object.keys(catalog[id].scenarios)[0];
if (type === 'crm' && params.get('package') === 'custom') remembered.crm = 'tools';
if (type === 'excel' && params.get('package') === 'excel') remembered.excel = 'calculation';
let result;
const scenario = () => remembered[type] || defaultScenario(type),
  key = () => type + ':' + scenario(),
  state = () => states[key()] || {};
const types = $('#types'),
  fields = $('#fields'),
  extras = $('#extras'),
  scenarioSelect = $('#scenario');
for (const id of order) {
  const b = el('button', 'type-choice', catalog[id].name);
  b.type = 'button';
  b.dataset.type = id;
  b.addEventListener('click', () => {
    if (type !== id) {
      type = id;
      render();
    }
  });
  types.append(b);
}
// Native select remains focusable and handles touch. Its closed label can span lines.
function wrapChoice(select) {
  const box = el('span', 'choice-box');
  const label = el('span', 'choice-value');
  label.setAttribute('aria-hidden', 'true');
  select.replaceWith(box);
  box.append(select, label);
  const sync = () => {
    label.textContent = select.selectedOptions[0]?.textContent || '';
  };
  select.addEventListener('change', sync);
  sync();
  return sync;
}
const syncScenario = wrapChoice(scenarioSelect);
function render() {
  const item = catalog[type],
    sc = item.scenarios[scenario()],
    saved = state();
  for (const b of types.children) b.setAttribute('aria-pressed', String(b.dataset.type === type));
  scenarioSelect.replaceChildren(
    ...Object.entries(item.scenarios).map(
      ([id, s]) =>
        new Option(s.name + (s.pack ? ' — от ' + money(packages[s.pack].price) : ' — по запросу'), id),
    ),
  );
  scenarioSelect.value = scenario();
  syncScenario();
  for (const fold of document.querySelectorAll('.mobile-fold')) fold.open = !narrow.matches;
  $('#intro').textContent = sc.intro;
  fields.replaceChildren();
  extras.replaceChildren();
  sc.fields.forEach((f, i) => {
    const l = el('label', 'field');
    l.append(el('span', '', f.label));
    const s = el('select');
    s.dataset.field = i;
    f.options.forEach((o, k) =>
      s.add(new Option(o.label + (o.custom ? ' — уточним' : o.price ? ' · +' + money(o.price) : ''), k)),
    );
    s.add(new Option('Пока не знаю', 'help'));
    s.value = saved.choices?.[i] === null ? 'help' : String(saved.choices?.[i] ?? 0);
    l.append(s, el('small'));
    wrapChoice(s);
    fields.append(l);
  });
  sc.extras.forEach((o, i) => {
    const l = el('label', 'extra');
    const c = el('input');
    c.type = 'checkbox';
    c.value = i;
    c.checked = saved.extras?.includes(i) || false;
    const t = el('span', '', o.label);
    t.append(el('small'));
    l.append(c, t);
    extras.append(l);
  });
  $('#description-wrap').hidden = !(sc.describe || !sc.pack);
  $('#fields').hidden = !sc.fields.length;
  $('#description').value = saved.description || '';
  update();
}
function update() {
  result = estimateProject(type, scenario(), state());
  const r = result,
    p = r.pack,
    c = p ? packageCopy[p.id] : null;
  $('#result-type').textContent = r.sc.name;
  $('#amount').textContent = r.complete ? range(r.price) : 'Цена по запросу';
  mobileAmount.textContent = $('#amount').textContent;
  $('#amount').classList.toggle('individual', !r.complete);
  $('#reason').textContent = r.reason;
  $('#description-wrap').hidden = !(r.sc.describe || !r.complete || state().description);
  $('#known').hidden = r.complete || !p;
  $('#known-value').textContent = p ? money(r.known) : '';
  $('#days').textContent = r.days ? duration(r.days) : 'Уточним';
  $('#running').textContent = r.running;
  $('#scope-heading').textContent = p ? 'Что входит в ваш проект' : 'Что обсудим';
  const baseLines = p
    ? [...c.included, commonIncluded]
    : [r.sc.name, ...r.detail, ...(r.description ? ['Описание: ' + r.description] : [])];
  $('.breakdown').hidden = !p;
  $('#scope').replaceChildren(...baseLines.map((t) => el('li', '', t)));
  $('#included-extras').hidden = !p || !r.additions.length;
  $('#included-list').replaceChildren(
    ...r.additions.map((o) => el('li', '', o.label + ' — ' + surcharge(o))),
  );
  $('#limit-block').hidden = !p;
  $('#limit').textContent = c ? c.excluded : '';
  const pending = r.pending.length ? r.pending : [];
  $('#pending-block').hidden = !pending.length;
  $('#pending').replaceChildren(...pending.map((t) => el('li', '', t)));
  const lines = [...r.detail, ...(r.description ? ['Описание: ' + r.description] : [])];
  $('#breakdown').replaceChildren(...lines.map((t) => el('li', '', t)));
  fields.querySelectorAll('small').forEach((n, i) => (n.textContent = r.fieldNotes[i] || ''));
  for (const input of extras.querySelectorAll('input')) {
    const i = +input.value,
      o = r.sc.extras[i],
      excluded = r.excluded.has(i),
      label = input.closest('label');
    label.hidden = excluded;
    input.disabled = excluded;
    if (excluded) input.checked = false;
    label.querySelector('small').textContent = p ? surcharge(o) : 'Уточним в составе проекта';
  }
  $('#extra-section').hidden = !r.sc.extras.length || [...extras.children].every((e) => e.hidden);
  $('#copy').textContent = r.complete ? 'Скопировать расчёт' : 'Скопировать параметры проекта';
  $('#discuss-label').textContent = r.complete ? 'Обсудить рассчитанный проект' : 'Обсудить проект';
  $('#copy-status').textContent = '';
  $('#fallback').hidden = true;
  $('#send-options').hidden = true;
  $('#send-telegram').href = telegram;
  $('#discuss').setAttribute('aria-expanded', 'false');
  requestAnimationFrame(adjustSticky);
}
function adjustSticky() {
  const card = $('#result');
  card.classList.toggle('too-tall', card.offsetHeight + 92 > innerHeight);
}
scenarioSelect.addEventListener('change', () => {
  remembered[type] = scenarioSelect.value;
  render();
});
$('#config').addEventListener('change', (e) => {
  if (!e.target.matches('[data-field],#extras input')) return;
  const choices = [...fields.querySelectorAll('select')].map((s) => (s.value === 'help' ? null : +s.value)),
    valid = estimateProject(type, scenario(), { choices }).excluded,
    chosen = [...extras.querySelectorAll('input:checked')].map((c) => +c.value).filter((i) => !valid.has(i));
  states[key()] = { ...state(), choices, extras: chosen };
  update();
});
$('#description').addEventListener('input', () => {
  states[key()] = { ...state(), description: $('#description').value };
  result = estimateProject(type, scenario(), state());
  $('#fallback').hidden = true;
  $('#copy-status').textContent = '';
  const lines = [...result.detail, ...(result.description ? ['Описание: ' + result.description] : [])];
  $('#breakdown').replaceChildren(...lines.map((t) => el('li', '', t)));
  if (!result.pack) $('#scope').replaceChildren(...[result.sc.name, ...lines].map((t) => el('li', '', t)));
  if (!$('#send-options').hidden) updateTelegram();
});
$('#reset').addEventListener('click', () => {
  if (
    (state().description || state().extras?.length || state().choices?.some((v) => v !== 0)) &&
    !confirm('Сбросить параметры и описание текущей задачи?')
  )
    return;
  delete states[key()];
  render();
});
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {}
  const t = el('textarea');
  t.value = text;
  t.style.cssText = 'position:fixed;left:-9999px;top:0';
  document.body.append(t);
  t.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch (e) {}
  t.remove();
  return ok;
}
$('#copy').addEventListener('click', async () => {
  const text = quoteText(result);
  if (await copyText(text)) $('#copy-status').textContent = 'Скопировано';
  else {
    $('#fallback').hidden = false;
    $('#fallback textarea').value = text;
    $('#fallback textarea').focus();
    $('#fallback textarea').select();
    $('#copy-status').textContent = 'Скопируйте выделенный текст вручную.';
  }
});
const telegram = $('#send-telegram').href;
function updateTelegram() {
  const url = new URL(telegram);
  url.searchParams.set('text', quoteText(result));
  $('#send-telegram').href = url.href;
}
$('#discuss').addEventListener('click', () => {
  const p = $('#send-options');
  p.hidden = !p.hidden;
  $('#discuss').setAttribute('aria-expanded', String(!p.hidden));
  updateTelegram();
  if (!p.hidden) p.querySelector('a').focus();
  adjustSticky();
});
const mobileSummary = $('#mobile-estimate'),
  mobileAmount = $('#mobile-amount');
const reduced = matchMedia('(prefers-reduced-motion: reduce)'),
  narrow = matchMedia('(max-width: 900px)'),
  floatMedia = matchMedia(
    '(min-width: 901px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)',
  );
let motionFrame = 0;
function refreshPresentation() {
  motionFrame = 0;
  const r = $('#result').getBoundingClientRect();
  mobileSummary.hidden = !(narrow.matches && r.top > innerHeight * 0.72);
}
function schedulePresentation() {
  if (!motionFrame) motionFrame = requestAnimationFrame(refreshPresentation);
}
addEventListener('scroll', schedulePresentation, { passive: true });
addEventListener('resize', schedulePresentation);
reduced.addEventListener('change', schedulePresentation);
narrow.addEventListener('change', schedulePresentation);
new MutationObserver(schedulePresentation).observe($('#amount'), {
  childList: true,
  characterData: true,
  subtree: true,
});
if (typeof ResizeObserver === 'function') new ResizeObserver(schedulePresentation).observe($('#config'));
const resultCard = $('#result'),
  floatingHead = $('.result-head');
let bounds = null;
function resetFloat() {
  bounds = null;
  resultCard.classList.remove('is-floating');
  for (const name of ['--rx', '--ry', '--shine-x', '--shine-y']) resultCard.style.removeProperty(name);
}
floatingHead.addEventListener('pointerenter', (e) => {
  if (!floatMedia.matches || e.pointerType === 'touch' || resultCard.contains(document.activeElement)) return;
  bounds = floatingHead.getBoundingClientRect();
  resultCard.classList.add('is-floating');
});
floatingHead.addEventListener('pointermove', (e) => {
  if (!bounds || !floatMedia.matches) return;
  const x = Math.max(0, Math.min(1, (e.clientX - bounds.left) / bounds.width)),
    y = Math.max(0, Math.min(1, (e.clientY - bounds.top) / bounds.height));
  resultCard.style.setProperty('--rx', ((0.5 - y) * 3).toFixed(2) + 'deg');
  resultCard.style.setProperty('--ry', ((x - 0.5) * 4).toFixed(2) + 'deg');
  resultCard.style.setProperty('--shine-x', x * 100 + '%');
  resultCard.style.setProperty('--shine-y', y * 100 + '%');
});
floatingHead.addEventListener('pointerleave', resetFloat);
floatingHead.addEventListener('pointercancel', resetFloat);
resultCard.addEventListener('focusin', resetFloat);
floatMedia.addEventListener('change', resetFloat);
refreshPresentation();

narrow.addEventListener('change', () => {
  for (const fold of document.querySelectorAll('.mobile-fold')) fold.open = !narrow.matches;
});
new ResizeObserver(adjustSticky).observe($('#result'));
addEventListener('resize', adjustSticky);
$('#header-discuss').addEventListener('click', (e) => {
  e.preventDefault();
  if ($('#send-options').hidden) $('#discuss').click();
  $('#send-options').scrollIntoView({ block: 'center' });
});
render();
refreshPresentation();
