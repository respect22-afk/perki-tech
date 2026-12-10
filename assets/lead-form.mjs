const { leadLimits, utmKeys, validContact } = await import('./lead-shared.mjs' + new URL(import.meta.url).search);

function attribution(page, referrer, storage) {
  const parsed = new URL(page);
  const utm = Object.fromEntries(utmKeys.flatMap(key => {
    const value = parsed.searchParams.get(key)?.trim().slice(0, leadLimits.utm);
    return value ? [[key, value]] : [];
  }));
  let source = '';
  try {
    const ref = new URL(referrer);
    if (['https:', 'http:'].includes(ref.protocol) && ref.origin !== parsed.origin) source = ref.origin;
  } catch { /* Direct visit. */ }
  const current = { source, utm };
  try {
    const key = 'perki:lead-source';
    const saved = storage.getItem(key);
    if (saved && !source && !Object.keys(utm).length) return JSON.parse(saved);
    storage.setItem(key, JSON.stringify(current));
  } catch { /* Submission also works without storage. */ }
  return current;
}

export function initLeadForm(form) {
  const fields = form.querySelector('fieldset');
  const note = form.querySelector('#form-note');
  const contactError = form.querySelector('#lead-contact-error');
  const contactLabel = form.querySelector('#lead-contact-label');
  const submit = form.querySelector('button[type="submit"]');
  const { endpoint, consentVersion } = form.dataset;
  const { method, contact, product } = form.elements;
  const requestedProduct = new URLSearchParams(location.search).get('product');
  if (!product.value && requestedProduct) {
    const selected = [...product.options].find(option => option.value === requestedProduct || option.text === requestedProduct);
    if (selected) product.value = selected.value;
  }
  const initialProduct = product.value;
  form.addEventListener('submit', event => event.preventDefault());
  if (!endpoint || !consentVersion) return;

  let storage;
  try { storage = window.sessionStorage; } catch { /* Disabled by the browser. */ }
  const { source, utm } = attribution(location.href, document.referrer, storage);
  let pending;
  let busy = false;
  let startTracked = false;
  let openTracked = false;

  function track(event) {
    document.dispatchEvent(new CustomEvent('perki:lead', { detail: { event, product: product.value, source } }));
  }
  function opened() {
    if (openTracked) return;
    openTracked = true;
    track('form_open');
  }
  function validateContact(showError) {
    const valid = validContact(method.value, contact.value);
    const error = valid ? '' : method.value === 'email' ? 'Введите адрес электронной почты.' : 'Введите телефон с кодом.';
    contact.setCustomValidity(error);
    contactError.hidden = !showError || valid;
    contactError.textContent = contactError.hidden ? '' : error;
    if (contactError.hidden) contact.removeAttribute('aria-invalid');
    else contact.setAttribute('aria-invalid', 'true');
    return valid;
  }
  function setContactMode() {
    const email = method.value === 'email';
    contactLabel.textContent = email ? 'Электронная почта' : 'Номер телефона';
    contact.inputMode = email ? 'email' : 'tel';
    contact.autocomplete = contact.inputMode;
    contact.placeholder = email ? 'name@example.com' : '+7 (___) ___-__-__';
    validateContact(!contactError.hidden);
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
  method.addEventListener('change', setContactMode);
  contact.addEventListener('input', () => validateContact(!contactError.hidden));
  contact.addEventListener('invalid', () => validateContact(true));
  form.addEventListener('input', () => {
    if (!startTracked) {
      startTracked = true;
      track('form_start');
    }
    if (!busy) { note.textContent = ''; submit.textContent = 'Отправить заявку'; }
  });
  form.addEventListener('submit', async () => {
    if (busy) return;
    if (!validateContact(true)) { contact.focus(); return; }
    const formData = new FormData(form);
    const data = Object.fromEntries(['name', 'company', 'city', 'method', 'contact', 'product', 'message', 'website']
      .map(key => [key, String(formData.get(key) ?? '').trim()]));
    const payload = JSON.stringify({ ...data, consent: formData.has('consent'), consentVersion,
      page: location.origin + location.pathname, source, utm });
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
      setContactMode();
      startTracked = false;
    } catch {
      note.textContent = 'Сервер не подтвердил отправку. Поля сохранены. Повторите попытку.';
    } finally {
      setBusy(false);
      submit.textContent = completed ? 'Отправить заявку' : 'Повторить отправку';
      if (!completed) track('submit_error');
    }
  });
  setContactMode();
  note.textContent = '';
  setBusy(false);
}

if (typeof document !== 'undefined') {
  const form = document.getElementById('lead-form');
  if (form) initLeadForm(form);
}
