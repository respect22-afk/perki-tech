const formatMoney = new Intl.NumberFormat('ru-RU', {
  style: 'currency', currency: 'RUB', minimumFractionDigits: 0, maximumFractionDigits: 2,
});
const formatFractionalMoney = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB' });
const formatNumber = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const rubles = (kopecks) => (kopecks % 100 ? formatFractionalMoney : formatMoney).format(kopecks / 100);
const MAX_AMOUNT = 100000000;
const MODEL_NAMES = { modelA: 'А', modelB: 'Б' };
const MODEL_FIELDS = {
  salary: { label: 'Оклад, ₽' },
  rate: { label: 'Ставка комиссии, %', max: 100, step: 0.1 },
  kpi: { label: 'Премия за 100% плана, ₽' },
  bonus: { label: 'Дополнительная премия, ₽' },
};

const fields = {
  plan: { label: 'План, ₽', min: 1 },
  actual: { label: 'Фактический результат, ₽' },
  count: { label: 'Сотрудников в команде', max: 10000 },
};
for (const model of Object.keys(MODEL_NAMES)) {
  for (const [key, spec] of Object.entries(MODEL_FIELDS)) fields[model + '.' + key] = spec;
}

export const initialKpiInput = Object.freeze({
  plan: '500000', actual: '450000', count: '6',
  'modelA.salary': '60000', 'modelA.rate': '3', 'modelA.kpi': '15000', 'modelA.bonus': '4000',
  'modelB.salary': '72000', 'modelB.rate': '2', 'modelB.kpi': '12000', 'modelB.bonus': '3000',
});

function validate(key, raw) {
  const { min = 0, max = MAX_AMOUNT, step = 1 } = fields[key];
  if (typeof raw !== 'string' || raw.trim() === '') return 'Введите число.';
  const number = Number(raw);
  if (!Number.isFinite(number)) return 'Введите конечное число.';
  if (key === 'plan' && number === 0) return 'План должен быть больше нуля.';
  if (number < min || number > max) return `Допустимо от ${formatNumber.format(min)} до ${formatNumber.format(max)}.`;
  if (step === 1 && !Number.isInteger(number)) return 'Введите целое число.';
  if (step === 0.1 && Math.abs(number * 10 - Math.round(number * 10)) > 1e-8) return 'Укажите не более одного знака после запятой.';
  return '';
}

// Each line is rounded once, half up to whole kopecks, then lines are summed.
function calculate(model, { plan, actual, count }) {
  const divideRound = (amount, divisor) => Number((2n * amount + divisor) / (2n * divisor));
  const salary = model.salary * 100;
  const bonus = model.bonus * 100;
  const commission = divideRound(BigInt(actual) * BigInt(Math.round(model.rate * 10)), 10n);
  const capReached = actual * 5 >= plan * 6;
  const kpi = capReached ? model.kpi * 120 : divideRound(BigInt(model.kpi) * 100n * BigInt(actual), BigInt(plan));
  const total = salary + commission + kpi + bonus;
  return { completion: actual / plan, salary, commission, kpi, bonus, total, payroll: total * count };
}

export function evaluateKpi(input, role = 'employee') {
  const keys = Object.keys(fields).filter(key => role === 'owner' || key !== 'count' && !key.startsWith('modelB.'));
  const errors = Object.fromEntries(keys.map(key => [key, validate(key, input[key])]).filter(([, error]) => error));
  if (Object.keys(errors).length) return { errors, models: null };
  const readModel = model => Object.fromEntries(Object.keys(MODEL_FIELDS).map(key => [key, Number(input[model + '.' + key])]));
  const scenario = { plan: Number(input.plan), actual: Number(input.actual), count: role === 'owner' ? Number(input.count) : 0 };
  const models = { A: calculate(readModel('modelA'), scenario) };
  if (role === 'owner') models.B = calculate(readModel('modelB'), scenario);
  return { errors, models };
}

let nextInstance = 0;

export function mount(root, { preview = false, variant = 'employee' } = {}) {
  const instance = ++nextInstance;
  const raw = { ...initialKpiInput };
  let role = variant === 'owner' ? 'owner' : 'employee';
  const roleLabels = { employee: 'Сотрудник', owner: 'Руководитель' };

  function field(key) {
    const { label, min = 0, max = MAX_AMOUNT, step = 1 } = fields[key];
    const id = `kpi-${instance}-${key.replace('.', '-')}`;
    return `<label class="lab-field"><span id="${id}-label">${label}</span>
      <input type="number" data-number="${key}" value="${raw[key]}" min="${min}" max="${max}" step="${step}"
        inputmode="${step === 1 ? 'numeric' : 'decimal'}" aria-labelledby="${id}-label" aria-describedby="${id}-error" required>
      <span class="lab-kpi-field-error" data-kpi-error id="${id}-error" hidden></span></label>`;
  }

  function modelFields(name) {
    return `<fieldset class="lab-kpi-model"><legend>Модель ${MODEL_NAMES[name]}</legend>
      <div class="lab-fields">${Object.keys(MODEL_FIELDS).map(key => field(name + '.' + key)).join('')}</div>
    </fieldset>`;
  }

  function update() {
    const target = root.querySelector('[data-kpi-results]');
    const { errors, models } = evaluateKpi(raw, role);
    const rateNote = root.querySelector('[data-kpi-rate]');
    if (rateNote) {
      rateNote.textContent = errors['modelA.rate']
        ? 'Ставка комиссии задаётся в модели А.'
        : `Комиссия составляет ${formatNumber.format(Number(raw['modelA.rate']))}% от фактического результата.`;
    }
    for (const input of root.querySelectorAll('[data-number]')) {
      const error = errors[input.dataset.number];
      const message = input.parentElement.querySelector('[data-kpi-error]');
      if (error) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
      message.textContent = error || '';
      message.hidden = !error;
    }

    if (!models) {
      const reasons = Object.entries(errors).map(([key, error]) => {
        const model = key.split('.')[0];
        const prefix = MODEL_NAMES[model] ? `Модель ${MODEL_NAMES[model]} · ` : '';
        return `<li><strong>${prefix}${fields[key].label}</strong> — ${error}</li>`;
      });
      const hint = role === 'employee' && Object.keys(errors).some(key => key.startsWith('modelA.'))
        ? '<p>Параметры модели А можно исправить в режиме «Руководитель».</p>' : '';
      target.innerHTML = `<div class="lab-kpi-invalid"><strong>Проверьте значения для расчёта</strong><ul>${reasons.join('')}</ul>${hint}</div>`;
      return;
    }

    const { A, B } = models;
    if (!B) {
      const progress = A.completion * 100;
      const meter = Math.min(100, progress);
      const progressLabel = progress > 0 && progress < 0.01 ? 'менее 0,01%' : `${formatNumber.format(progress)}%`;
      target.innerHTML = `<div class="lab-kpi-receipt">
        <span>Прогноз начислений</span><strong>${rubles(A.total)}</strong>
        <div class="lab-kpi-meter" role="meter" aria-label="Выполнение плана" aria-valuemin="0" aria-valuemax="100"
          aria-valuenow="${meter}" aria-valuetext="${progressLabel}"><span style="width:${meter}%"></span></div>
        <p>Выполнение плана: ${progressLabel}</p>
        <dl><div><dt>Оклад</dt><dd>${rubles(A.salary)}</dd></div><div><dt>Комиссия</dt><dd>${rubles(A.commission)}</dd></div>
        <div><dt>Премия за KPI</dt><dd>${rubles(A.kpi)}</dd></div><div><dt>Дополнительная премия</dt><dd>${rubles(A.bonus)}</dd></div></dl>
      </div>`;
      return;
    }

    const delta = B.payroll - A.payroll;
    target.innerHTML = `<div class="lab-kpi-compare">
      <div><span>Фонд оплаты труда по модели А</span><strong>${rubles(A.payroll)}</strong><small>На сотрудника: ${rubles(A.total)}</small></div>
      <div><span>Фонд оплаты труда по модели Б</span><strong>${rubles(B.payroll)}</strong><small>На сотрудника: ${rubles(B.total)}</small></div>
    </div>
    <p class="lab-kpi-delta">Разница Б − А: <strong>${delta > 0 ? '+' : ''}${rubles(delta)}</strong> за месяц</p>`;
  }

  function render(focus) {
    root.innerHTML = `<div class="lab-toolbar">
      <div class="lab-tabs" aria-label="Режим калькулятора" role="group">
        ${Object.entries(roleLabels).map(([name, label]) => `<button class="lab-button" type="button" data-kpi-role="${name}" aria-pressed="${role === name}">${label}</button>`).join('')}
      </div>
      <button class="lab-button lab-button--action" type="button" data-kpi-reset>Сбросить демо</button>
    </div>
    <div class="lab-kpi-confirm" data-kpi-confirm hidden role="group" aria-label="Подтверждение сброса">
      <p>Сброс вернёт исходные значения всех полей.</p>
      <div class="lab-tabs"><button class="lab-button" type="button" data-kpi-cancel>Отмена</button>
      <button class="lab-button lab-button--action lab-button--danger" type="button" data-kpi-apply>Сбросить значения</button></div>
    </div>
    <div class="lab-kpi-content">
      <div class="lab-kpi-inputs">
        <h3>${role === 'owner' ? 'Начисления команды' : 'Результаты за месяц'}</h3>
        <div class="lab-fields">${field('plan')}${field('actual')}${role === 'owner' ? field('count') : ''}</div>
        ${role === 'owner' ? `<div class="lab-kpi-models">${modelFields('modelA')}${modelFields('modelB')}</div>`
          : '<p class="lab-note"><span data-kpi-rate></span> При расчёте премии учитывается до 120% выполнения плана.</p>'}
      </div>
      <div data-kpi-results aria-live="${preview ? 'off' : 'polite'}"></div>
    </div>
    <p class="lab-note lab-kpi-disclosure">Суммы округляются до копеек перед сложением. Фонд оплаты труда указан без страховых взносов и налоговых удержаний.</p>`;
    update();
    if (preview) root.querySelectorAll('input, button').forEach(control => { control.disabled = true; });
    if (focus) root.querySelector(focus)?.focus();
  }

  root.onclick = (event) => {
    if (preview) return;
    const button = event.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-kpi-role')) {
      if (role === button.dataset.kpiRole) return;
      role = button.dataset.kpiRole;
      render(`[data-kpi-role="${role}"]`);
    } else if (button.hasAttribute('data-kpi-reset')) {
      if (!Object.keys(raw).some(key => raw[key] !== initialKpiInput[key])) return;
      root.querySelector('[data-kpi-confirm]').hidden = false;
      root.querySelector('[data-kpi-cancel]').focus();
    } else if (button.hasAttribute('data-kpi-cancel')) {
      root.querySelector('[data-kpi-confirm]').hidden = true;
      root.querySelector('[data-kpi-reset]').focus();
    } else if (button.hasAttribute('data-kpi-apply')) {
      Object.assign(raw, initialKpiInput);
      render('[data-kpi-reset]');
    }
  };

  root.oninput = (event) => {
    const input = event.target;
    if (preview || !input.matches('[data-number]')) return;
    raw[input.dataset.number] = input.value;
    update();
  };

  render();
}
