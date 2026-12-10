import assert from 'node:assert/strict';
import test from 'node:test';
import { mount } from '../assets/labs/crm.js';

function decode(text) {
  const entities = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" };
  return text.replace(/&(amp|lt|gt|quot|#39);/g, (_, key) => entities[key]);
}

function getOption(html, name) {
  const options = html.match(new RegExp(`<select name="${name}">(.+?)</select>`))?.[1];
  if (!options) return undefined;
  const option = options.match(/<option value="([^"]*)" selected>/) ?? options.match(/<option value="([^"]*)">/);
  return option ? decode(option[1]) : '';
}

function createHarness(t, { confirm = () => true } = {}) {
  const events = {};
  const pageEvents = new Map();
  const oldWindow = globalThis.window;
  globalThis.window = {
    addEventListener: (name, handler) => pageEvents.set(name, handler),
    removeEventListener: (name) => pageEvents.delete(name),
    confirm,
  };
  t.after(() => {
    if (oldWindow === undefined) delete globalThis.window;
    else globalThis.window = oldWindow;
  });
  t.mock.method(globalThis, 'FormData', function (form) {
    return { get: (name) => form.elements[name]?.value ?? null };
  });

  const root = {
    html: '',
    focused: undefined,
    edit: undefined,
    classList: { add() {} },
    contains: () => true,
    addEventListener(name, handler) { events[name] = handler; },
    set innerHTML(html) {
      this.html = html;
      this.openPanels = new Map();
      this.list = { scrollTop: 0 };
      this.edit = undefined;
      const match = html.match(/<form[^>]*data-crm-edit="([^"]+)"[^>]*>([\s\S]+?)<\/form>/);
      if (!match) return;
      const [, id, formHtml] = match;
      const next = formHtml.match(/<input type="date" name="next" value="([^"]*)"([^>]*)>/);
      const note = formHtml.match(/<textarea[^>]*name="note"[^>]*>([\s\S]*?)<\/textarea>/);
      const notice = { hidden: formHtml.includes('data-crm-draft hidden') };
      const error = { id: `crm-edit-error-${id}`, textContent: '' };
      const form = {
        dataset: { crmEdit: id },
        elements: {},
        matches: (selector) => selector === '[data-crm-filters], [data-crm-edit]',
        querySelector: (selector) => selector === '[data-crm-draft]' ? notice : error,
        querySelectorAll: () => Object.values(form.elements).filter(field => field.attrs['aria-invalid']),
      };
      const values = {
        status: getOption(formHtml, 'status'),
        next: decode(next[1]),
        note: decode(note[1]),
        assigned: getOption(formHtml, 'assigned'),
      };
      for (const [name, value] of Object.entries(values)) {
        if (value === undefined) continue;
        form.elements[name] = {
          name, value, form, attrs: {}, validity: { badInput: false },
          required: name === 'next' ? next[2].includes('required') : name === 'note' && formHtml.includes('name="note" maxlength="240" placeholder="Зафиксируйте договорённость" required'),
          closest: (selector) => selector === '[data-crm-edit]' ? form : null,
          focus: () => { root.focused = name; },
          setAttribute(key, value) { this.attrs[key] = value; },
          removeAttribute(key) { delete this.attrs[key]; },
        };
      }
      this.edit = form;
    },
    querySelector(selector) {
      if (selector === '[data-crm-edit]') return this.edit;
      if (selector === '.crm-results__list') return this.list;
      if (['.crm-extra', '.crm-rules', '.crm-team'].includes(selector)) {
        if (!this.openPanels.has(selector)) this.openPanels.set(selector, { open: false });
        return this.openPanels.get(selector);
      }
      return { focus: () => { this.focused = selector; } };
    },
  };
  mount(root);

  function click(action, value, area = '.lab-map__cities') {
    const obj = { crmRecord: 'data-crm-record', crmRole: 'data-crm-role', city: 'data-city', reset: 'data-crm-reset' };
    const button = {
      dataset: { [action]: value },
      matches: (selector) => selector.includes(`[${obj[action]}]`),
      hasAttribute: (attribute) => attribute === obj[action],
      closest: (selector) => selector === 'button' || selector === area ? button : null,
    };
    events.click({ target: button });
  }

  function setField(name, value) {
    const field = root.edit.elements[name];
    field.value = value;
    events.input({ target: field });
  }

  function filter(name, value) {
    const form = { elements: { q: { value: '' } } };
    events.change({ target: { name, value, form, closest: (selector) => selector === '[data-crm-filters]' ? form : null } });
  }

  function submit() {
    events.submit({ target: root.edit, preventDefault() {} });
  }

  return { root, click, setField, filter, submit, pageEvents };
}

test('CRM: черновик переживает смену фильтра, города и карточки', (t) => {
  const { root, click, setField, filter } = createHarness(t);
  click('crmRecord', 'D-051');
  setField('note', 'Аудит <черновик>');
  setField('next', '2028-02-29');
  filter('industry', 'Логистика');
  assert.equal(root.edit, undefined);
  filter('industry', '');
  click('city', 'spb');
  assert.equal(root.focused, '.lab-map__cities [data-city="spb"]');
  click('crmRecord', 'D-072');
  assert.notEqual(root.edit.elements.note.value, 'Аудит <черновик>');
  click('city', 'moscow');
  click('crmRecord', 'D-051');
  assert.equal(root.edit.elements.note.value, 'Аудит <черновик>');
  assert.equal(root.edit.elements.next.value, '2028-02-29');
  assert.match(root.html, /Аудит &lt;черновик&gt;/);
  assert.equal(root.edit.querySelector('[data-crm-draft]').hidden, false);
});

test('CRM: черновики владельца и менеджера независимы', (t) => {
  const { root, click, setField } = createHarness(t);
  click('crmRecord', 'D-051');
  setField('note', 'Черновик владельца');
  click('crmRole', 'manager');
  assert.doesNotMatch(root.html, /data-crm-record="D-064"/);
  click('crmRecord', 'D-051');
  assert.notEqual(root.edit.elements.note.value, 'Черновик владельца');
  setField('note', 'Черновик менеджера');
  click('crmRole', 'owner');
  click('crmRecord', 'D-051');
  assert.equal(root.edit.elements.note.value, 'Черновик владельца');
  click('crmRole', 'manager');
  click('crmRecord', 'D-051');
  assert.equal(root.edit.elements.note.value, 'Черновик менеджера');
});

test('CRM: закрытие сделки требует непустого результата разговора', (t) => {
  const { root, click, setField, submit } = createHarness(t);
  click('crmRecord', 'D-051');
  setField('status', 'closed');
  assert.equal(root.edit.elements.note.required, true);
  setField('note', '   ');
  submit();
  assert.equal(root.focused, 'note');
  assert.equal(root.edit.elements.note.attrs['aria-invalid'], 'true');
  assert.match(root.edit.querySelector('[data-crm-error]').textContent, /заполните результат разговора/);
  assert.doesNotMatch(root.html, /Отработка D-051 сохранена/);
  setField('note', '  Повторный контакт согласован.  ');
  submit();
  assert.match(root.html, /Отработка D-051 сохранена/);
  assert.equal(root.edit.elements.note.value, 'Повторный контакт согласован.');
  assert.equal(root.edit.elements.status.value, 'closed');
  assert.equal(root.edit.querySelector('[data-crm-draft]').hidden, true);
});

test('CRM: сезонный статус принимает только существующую дату', (t) => {
  const { root, click, setField, submit } = createHarness(t);
  click('crmRecord', 'D-051');
  setField('status', 'season');
  assert.equal(root.edit.elements.next.required, true);
  for (const invalid of ['', '2027-02-29', '0000-02-29']) {
    setField('next', invalid);
    submit();
    assert.equal(root.edit.elements.next.attrs['aria-invalid'], 'true');
    assert.match(root.edit.querySelector('[data-crm-error]').textContent, /укажите корректную дату/);
  }
  setField('next', '2028-02-29');
  submit();
  assert.match(root.html, /Отработка D-051 сохранена/);
  assert.equal(root.edit.elements.next.value, '2028-02-29');
});

test('CRM: сброс и выход предупреждают о потере изменений', (t) => {
  let confirmed = false;
  let prompts = 0;
  const { root, click, setField, pageEvents } = createHarness(t, {
    confirm() { prompts += 1; return confirmed; },
  });
  click('reset');
  assert.equal(prompts, 0);
  click('crmRecord', 'D-051');
  setField('note', 'Несохранённая заметка');
  let blocked = false;
  pageEvents.get('beforeunload')({ preventDefault() { blocked = true; } });
  assert.equal(blocked, true);
  click('reset');
  assert.equal(prompts, 1);
  assert.equal(root.edit.elements.note.value, 'Несохранённая заметка');
  confirmed = true;
  click('reset');
  assert.equal(prompts, 2);
  assert.equal(pageEvents.has('beforeunload'), false);
  click('crmRecord', 'D-051');
  assert.equal(root.edit.elements.note.value, 'Проверить срок следующего обслуживания.');
});
