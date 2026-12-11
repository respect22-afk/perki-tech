const { contactErrors } = await import('./lead-shared.mjs' + new URL(import.meta.url).search);
const fieldsToSend = ['name', 'company', 'phone', 'email', 'product', 'message', 'website'];
const fieldsToValidate = ['name', 'phone', 'email', 'message', 'consent'];

export function initLeadForm(form) {
  const fields = form.querySelector('fieldset');
  const note = form.querySelector('#form-note');
  const submit = form.querySelector('button[type="submit"]');
  const { endpoint, consentVersion } = form.dataset;
  const { product } = form.elements;
  const requestedProduct = new URLSearchParams(location.search).get('product');
  if (!product.value && requestedProduct) {
    const selected = [...product.options].find(option => option.value === requestedProduct || option.text === requestedProduct);
    if (selected) product.value = selected.value;
  }
  const initialProduct = product.value;
  form.addEventListener('submit', event => event.preventDefault());
  if (!endpoint || !consentVersion) return;
  if (window.isSecureContext === false || !globalThis.crypto?.randomUUID) {
    note.textContent = 'Для отправки заявки откройте сайт через HTTPS.';
    return;
  }

  let pending;
  let busy = false;
  let showErrors = false;
  let startTracked = false;
  let openTracked = false;

  function track(event) {
    document.dispatchEvent(new CustomEvent('perki:lead', { detail: { event, product: product.value } }));
  }
  function opened() {
    if (openTracked) return;
    openTracked = true;
    track('form_open');
  }
  function readFields() {
    const formData = new FormData(form);
    const data = Object.fromEntries(fieldsToSend.map(key => [key, String(formData.get(key) ?? '').trim()]));
    return { ...data, consent: formData.has('consent') };
  }
  function validate({ name, phone, email, message, consent }) {
    const errors = contactErrors(phone, email);
    if (!name) errors.name = 'Укажите имя.';
    if (!message) errors.message = 'Опишите задачу.';
    if (!consent) errors.consent = 'Подтвердите согласие на обработку данных.';
    return errors;
  }
  function renderErrors(errors = {}) {
    for (const key of fieldsToValidate) {
      const input = form.elements[key];
      const hint = form.querySelector(`#lead-${key}-error`);
      const error = errors[key] || '';
      hint.textContent = error;
      hint.hidden = !error;
      if (error) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    }
  }
  function setBusy(value) {
    busy = value;
    fields.disabled = value;
    submit.disabled = value;
    form.setAttribute('aria-busy', String(value));
  }

  form.addEventListener('focusin', opened, { once: true });
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        opened();
        observer.disconnect();
      }
    });
    observer.observe(form);
  }
  form.addEventListener('input', () => {
    if (busy) return;
    if (!startTracked) {
      startTracked = true;
      track('form_start');
    }
    if (showErrors) renderErrors(validate(readFields()));
    note.textContent = '';
    submit.textContent = 'Отправить заявку';
  });
  form.addEventListener('submit', async () => {
    if (busy) return;
    const data = readFields();
    const errors = validate(data);
    const firstError = fieldsToValidate.find(key => errors[key]);
    showErrors = Boolean(firstError);
    renderErrors(errors);
    if (firstError) {
      note.textContent = '';
      form.elements[firstError].focus();
      return;
    }
    const payload = JSON.stringify({ ...data, consentVersion, page: location.origin + location.pathname });
    if (!pending || pending.payload !== payload) pending = { id: crypto.randomUUID(), payload };
    setBusy(true);
    submit.textContent = 'Отправляем…';
    note.textContent = 'Отправляем заявку.';
    let completed = false;
    try {
      const response = await fetch(endpoint, { method: 'POST', credentials: 'omit', redirect: 'error',
        headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(20000),
        body: JSON.stringify({ ...JSON.parse(payload), id: pending.id }) });
      const result = await response.json();
      if (!response.ok || result?.ok !== true || result.id !== pending.id || typeof result.message !== 'string') {
        note.textContent = typeof result?.message === 'string' && !response.ok
          ? result.message : 'Не удалось подтвердить отправку. Повторите попытку.';
        return;
      }
      completed = true;
      note.textContent = result.message;
      track('submit_success');
      pending = undefined;
      form.reset();
      product.value = initialProduct;
      startTracked = false;
    } catch {
      note.textContent = 'Сервер не подтвердил отправку. Поля сохранены. Повторите попытку.';
    } finally {
      setBusy(false);
      submit.textContent = completed ? 'Отправить заявку' : 'Повторить отправку';
      if (!completed) track('submit_error');
    }
  });
  note.textContent = '';
  setBusy(false);
}

if (typeof document !== 'undefined') {
  const form = document.getElementById('lead-form');
  if (form) initLeadForm(form);
}
