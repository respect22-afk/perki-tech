export function createEstimator({ catalog, packages, packageCopy, commonIncluded }, previewPercent = 0) {
  const own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
  const money = (n) => new Intl.NumberFormat('ru-RU').format(n) + ' ₽';
  const duration = (n) =>
    n + ' ' + { one: 'день', few: 'дня', many: 'дней' }[new Intl.PluralRules('ru').select(n)];
  const surcharge = (o) =>
    o.custom
      ? 'На уточнение'
      : o.price
        ? '+' + money(o.price) + ' · +' + duration(o.days)
        : 'Уточним в составе проекта';
  const range = (n) =>
    previewPercent
      ? new Intl.NumberFormat('ru-RU').format(n) +
        '–' +
        money(Math.ceil((n * (100 + previewPercent)) / 10000) * 100)
      : money(n);
  function estimateProject(type, scenario, state = {}) {
    const key = own(catalog, type) ? type : 'unknown',
      item = catalog[key],
      sid = own(item.scenarios, scenario) ? scenario : Object.keys(item.scenarios)[0],
      sc = item.scenarios[sid],
      pack = packages[sc.pack];
    const choices = sc.fields.map((f, i) => {
      const n = state.choices?.[i];
      return n === undefined ? 0 : Number.isInteger(n) && f.options[n] ? n : null;
    });
    const chosen = sc.fields.map((f, i) => f.options[choices[i]]),
      charges = new Map(),
      excluded = new Set(),
      pending = [],
      fieldNotes = [];
    function account(o, label) {
      if (!o) {
        pending.push(label + ': нужна помощь с выбором');
        return 'Уточним';
      }
      if (o.custom) {
        pending.push(label ? label + ' — ' + o.label : o.label);
        return 'На уточнение';
      }
      if (!o.id || !o.price) return '';
      if (charges.has(o.id)) return 'Уже учтено';
      charges.set(o.id, label ? { ...o, label: label + ' — ' + o.label } : o);
      return surcharge(o);
    }
    chosen.forEach((o, i) => {
      fieldNotes[i] =
        key === 'excel' && o?.id === 'import' && (pack?.id !== 'excel' || charges.has('source'))
          ? 'Чтение файла уже учтено'
          : account(o, sc.fields[i].label);
    });
    const selected = new Set(Array.isArray(state.extras) ? state.extras : []),
      applicable = [];
    sc.extras.forEach((o, i) => {
      if (o.id && charges.has(o.id)) {
        excluded.add(i);
        return;
      }
      if (!selected.has(i)) return;
      applicable.push(o);
      account(o, '');
    });
    const detail = sc.fields
      .map((f, i) => f.label + ' — ' + (chosen[i]?.label ?? 'Нужна помощь с выбором'))
      .concat(applicable.map((o) => o.label));
    const additions = [...charges.values()],
      tooMany = additions.length > 3;
    if (tooMany) pending.push('Совместимость выбранных функций и общий объём работ');
    const complete = !!pack && !pending.length;
    const known = pack ? additions.reduce((s, o) => s + o.price, pack.price) : undefined;
    const days = complete ? additions.reduce((s, o) => s + o.days, pack.days) : undefined;
    const reason = complete
      ? 'Разовая оплата за разработку'
      : !pack
        ? 'Для этой задачи пока нет готового тарифа. Стоимость уточним по описанию.'
        : tooMany
          ? 'Выбрано несколько дополнений. Уточним общую стоимость.'
          : 'Часть работ требует отдельной оценки.';
    return {
      item,
      sc,
      sid,
      pack,
      choices,
      excluded,
      pending,
      fieldNotes,
      detail,
      additions,
      applicable,
      known,
      price: complete ? known : undefined,
      days,
      complete,
      reason,
      running: complete ? pack.running : sc.running || 'Уточним после согласования состава проекта.',
      description: String(state.description || '')
        .trim()
        .slice(0, 600),
    };
  }
  function quoteText(result) {
    const p = result.pack,
      c = p ? packageCopy[p.id] : null;
    return [
      'Здравствуйте! Хочу обсудить проект с PERKI.',
      'Направление — ' + result.item.name,
      'Задача — ' + result.sc.name,
      ...result.detail.map((t) => '• ' + t),
      ...(result.description ? ['Описание: ' + result.description] : []),
      ...(p
        ? [
            'Базовый пакет: ' + p.name,
            ...c.included.map((t) => '• ' + t),
            '• ' + commonIncluded,
            'Не входит в базовый пакет: ' + c.excluded,
            ...result.additions.map((o) => '• ' + o.label + ' — ' + surcharge(o)),
          ]
        : []),
      ...(result.pending.length ? ['На уточнение:', ...result.pending.map((t) => '• ' + t)] : []),
      'Стоимость проекта — ' +
        (result.complete ? range(result.price) + ' (предварительно)' : 'индивидуальная оценка'),
      ...(!result.complete && p
        ? ['Известная часть работ — ' + money(result.known) + ' (не итоговая стоимость)']
        : []),
      'Срок — ' + (result.days ? duration(result.days) : 'Уточним'),
      'Регулярные расходы — ' + result.running,
      'Окончательные стоимость и срок согласуем до начала работ.',
    ].join('\n');
  }
  return { estimateProject, quoteText, money, range, surcharge, duration, own };
}
