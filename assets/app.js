function initMenu() {
  const button = document.querySelector('.menu');
  const navigation = document.getElementById('primary-nav');
  if (!button || !navigation) return;
  button.closest('.topbar')?.setAttribute('data-menu-ready', '');

  function setExpanded(expanded) {
    button.setAttribute('aria-expanded', String(expanded));
    navigation.classList.toggle('is-open', expanded);
  }

  button.addEventListener('click', () => setExpanded(button.getAttribute('aria-expanded') === 'false'));
  navigation.addEventListener('click', (event) => {
    if (event.target.closest('a')) setExpanded(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && button.getAttribute('aria-expanded') === 'true') {
      setExpanded(false);
      button.focus();
    }
  });
}

function initCalculator() {
  const calculator = document.querySelector('[data-calculator]');
  if (!calculator) return;

  const operations = calculator.querySelector('#ops');
  const minutes = calculator.querySelector('#mins');
  const operationsValue = calculator.querySelector('#opsOut');
  const minutesValue = calculator.querySelector('#minsOut');
  const hours = calculator.querySelector('#hours');

  function update() {
    operationsValue.value = operations.value;
    minutesValue.value = minutes.value;
    hours.value = Math.round(operations.valueAsNumber * minutes.valueAsNumber * 4 / 60);
  }

  calculator.addEventListener('input', update);
  update();
}

function validContact(raw) {
  const value = raw.trim();
  if (value.includes('@')) {
    const parts = value.split('@');
    if (parts.length !== 2 || value.length > 254) return false;
    const [local, domain] = parts;
    const atom = /^[\p{L}\p{M}\p{N}!#$%&'*+/=?^_`{|}~-]+$/u;
    if (local.length > 64 || !local.split('.').every(part => atom.test(part))) return false;
    const labels = domain.split('.');
    if (labels.length < 2 || !/^([\p{L}\p{M}]{2,}|xn--[a-z0-9-]+)$/iu.test(labels.at(-1))) return false;
    return labels.every(label => label.length <= 63 && /^[\p{L}\p{N}](?:[\p{L}\p{M}\p{N}-]*[\p{L}\p{M}\p{N}])?$/u.test(label));
  }

  if (!/^\+?[\d\s().-]+$/u.test(value) || /[\r\n\t]/.test(value)) return false;
  const parentheses = value.match(/[()]/g)?.length || 0;
  if (parentheses && (parentheses !== 2 || !/\(\d{2,5}\)/.test(value))) return false;
  const digits = value.replace(/\D/g, '');
  if (value.startsWith('+')) {
    if (digits.startsWith('7')) return /^7[346789]\d{9}$/.test(digits);
    if (digits.startsWith('1')) return /^1[2-9]\d{9}$/.test(digits);
    return /^[2-9]\d{7,14}$/.test(digits);
  }
  return /^(?:[78])?[3489]\d{9}$/.test(digits);
}

function initLeadForm() {
  const form = document.getElementById('lead-form');
  if (!form) return;

  const note = form.querySelector('#form-note');
  const contact = form.querySelector('#lead-contact');
  const errorNote = form.querySelector('#lead-contact-error');
  if (!note || !contact || !errorNote) return;
  const idleNote = note.textContent;
  const product = new URLSearchParams(location.search).get('product')?.trim().slice(0, 100);
  const message = form.querySelector('#lead-message');
  if (product && message && !message.value) message.value = `Хочу обсудить адаптацию: ${product}.\n`;

  function validateContact(showError) {
    const value = contact.value.trim();
    const error = !value ? 'Укажите телефон или email.'
      : validContact(value) ? '' : 'Введите телефон с кодом или email вида name@example.com.';
    contact.setCustomValidity(error);
    errorNote.hidden = !showError || !error;
    errorNote.textContent = errorNote.hidden ? '' : error;
    if (errorNote.hidden) contact.removeAttribute('aria-invalid');
    else contact.setAttribute('aria-invalid', 'true');
    return !error;
  }

  contact.addEventListener('input', () => validateContact(!errorNote.hidden));
  contact.addEventListener('change', () => validateContact(!errorNote.hidden));
  contact.addEventListener('blur', () => {
    if (contact.value.trim() || !errorNote.hidden) validateContact(true);
  });
  contact.addEventListener('invalid', () => validateContact(true));
  form.addEventListener('input', () => { note.textContent = idleNote; });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!validateContact(true)) {
      contact.focus();
      return;
    }
    note.textContent = 'Поля заполнены корректно. Данные оставлены в форме, отправка отключена.';
  });
  form.querySelector('button[type="submit"]').disabled = false;
}

initMenu();
initCalculator();
initLeadForm();
