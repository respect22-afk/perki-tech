import test from 'node:test';
import assert from 'node:assert/strict';
import { publicCatalog as model } from '../src/scenarios.mjs';
import { packages, estimateCatalog } from '../src/estimate-catalog.mjs';
import { createEstimator } from '../assets/quote.mjs';

const { estimateProject, quoteText, range } = createEstimator(model);
const rates = new Map();
for (const g of Object.values(estimateCatalog))
  for (const o of [...g.fields.flatMap((f) => f.options), ...g.extras])
    if (o.id && o.price) rates.set(o.id, o);

test('Девять направлений, 26 сценариев, все наборы ответов и дополнений', (t) => {
  const seen = new Set(),
    base = new Set();
  let scenarios = 0,
    individual = 0,
    total = 0,
    fixed = 0,
    partial = 0;
  for (const [type, group] of Object.entries(model.catalog))
    for (const [id, s] of Object.entries(group.scenarios)) {
      scenarios++;
      if (!s.pack) individual++;
      else base.add(s.pack);
      assert.ok(s.fields.length <= 3, id);
      const variants = s.fields.reduce(
        (rows, f) => rows.flatMap((row) => [...f.options.keys(), null].map((i) => [...row, i])),
        [[]],
      );
      for (const choices of variants)
        for (let mask = 0; mask < 2 ** s.extras.length; mask++) {
          const extras = s.extras.map((_, i) => i).filter((i) => mask & (1 << i));
          const r = estimateProject(type, id, { choices, extras });
          const options = choices
            .map((v, i) => s.fields[i].options[v])
            .concat(extras.map((i) => s.extras[i]));
          const ids = new Set(options.filter((o) => o?.price).map((o) => o.id));
          const pack = packages[s.pack],
            complete = !!pack && ids.size <= 3 && options.every((o) => o && !o.custom);
          let price = pack?.price,
            days = pack?.days;
          for (const code of ids) {
            seen.add(code);
            const rate = rates.get(code);
            price += rate.price;
            days += rate.days;
          }
          assert.equal(r.complete, complete);
          assert.equal(r.known, pack ? price : undefined);
          assert.equal(r.price, complete ? price : undefined);
          assert.equal(r.days, complete ? days : undefined);
          assert.equal(r.additions.length, ids.size);
          const text = quoteText(r);
          if (complete) {
            fixed++;
            assert.ok(text.includes(range(price)));
            assert.equal(r.running, pack.running);
          } else {
            assert.match(text, /индивидуальная оценка/);
            if (pack) {
              partial++;
              assert.match(text, /не итоговая стоимость/);
            }
          }
          total++;
        }
    }
  assert.deepEqual(
    [Object.keys(model.catalog).length, scenarios, individual, base.size, seen.size],
    [9, 26, 13, 10, 23],
  );
  t.diagnostic(JSON.stringify({ total, fixed, partial, individual }));
});
test('Вилка доступна только при явном параметре превью', () => {
  assert.equal(range(3500).replace(/\s/g, ''), '3500₽');
  assert.equal(createEstimator(model, 12).range(3500).replace(/\s/g, ''), '3500–4000₽');
  assert.doesNotMatch(JSON.stringify(model), /"hours"|hourly|previewPercent|kwork/);
});
test('Ручное описание, лишние и повторные опции', () => {
  const r = estimateProject('calc', 'browser', { extras: [0, 0, 999], description: '   Проверка   ' });
  assert.equal(r.additions.length, 1);
  assert.match(quoteText(r), /Описание: Проверка/);
  assert.equal(estimateProject('__proto__', 'bad').price, undefined);
});
