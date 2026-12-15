import { model } from './estimate-catalog.mjs';
import { estimateProject } from '../assets/project-estimate.mjs';

// Future offers are generated on demand. Accepted quotes must be retained as snapshots.
export function proposal(type, state = {}) {
  const result = estimateProject(model, type, state);
  const { pack, additions = [], price, days, reason, running } = result;
  const money = n => n.toLocaleString('ru-RU') + ' ₽';
  const lines = [
    '# PERKI · ' + (reason ? result.item.name : pack.name),
    'Предварительное предложение · справочник ' + model.revision.version + ' от ' + model.revision.updated,
    '## Задача',
    result.detail.map(text => '- ' + text).join('\n'),
  ];
  if (reason) {
    lines.push('## Индивидуальная оценка', reason, 'Срок и бюджет определим после обсуждения.');
  } else {
    lines.push('## Базовый пакет', pack.description + ' ' + pack.scope + ' ' + pack.limit, model.terms,
      '## Разовая стоимость',
      ['| Состав | ₽ | Дни |', '|---|---:|---:|', ...[pack, ...additions].map(o =>
        '| ' + (o.label ?? o.name) + ' | ' + o.price + ' | ' + o.days + ' |')].join('\n'),
      '**Всего ' + money(price) + ' · ориентировочный срок в днях — ' + days + '**');
  }
  return lines.concat('## Возможные регулярные расходы', running,
    'Фиксируем объём, срок и окончательную стоимость до начала работ. Дополнительные задачи согласуем отдельно.',
    'PERKI · hello@perki.tech · https://perki.tech/').join('\n\n') + '\n';
}
