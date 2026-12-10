import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateKpi, initialKpiInput } from '../assets/labs/kpi.js';

const evaluate = (changes = {}, role) => evaluateKpi({ ...initialKpiInput, ...changes }, role);

test('KPI: исходный сценарий и обе модели ФОТ', () => {
  const { models: { A, B } } = evaluate({}, 'owner');
  assert.equal(A.completion, 0.9);
  assert.deepEqual([A.salary, A.commission, A.kpi, A.bonus, A.total], [6000000, 1350000, 1350000, 400000, 9100000]);
  assert.equal(A.payroll, 54600000);
  assert.equal(B.payroll, 56880000);
});

test('KPI: нулевой, пустой, отрицательный и превышенный планы блокируют весь расчёт', () => {
  for (const plan of ['0', '', '-1', '100000001', '1.5', 'Infinity']) {
    const result = evaluate({ plan, actual: '500000' });
    assert.ok(result.errors.plan, plan);
    assert.equal(result.models, null, plan);
  }
  assert.match(evaluate({ plan: '0' }).errors.plan, /больше нуля/);
});

test('KPI: отрицательные, пустые и дробные суммы и невалидные ставки дают ошибку поля', () => {
  const amounts = ['actual', 'modelA.salary', 'modelA.kpi', 'modelA.bonus', 'modelB.salary', 'modelB.kpi', 'modelB.bonus'];
  for (const key of amounts) {
    for (const value of ['-1', '', '1.5', '100000001']) {
      assert.ok(evaluate({ [key]: value }, 'owner').errors[key], key);
    }
  }
  for (const key of ['modelA.rate', 'modelB.rate']) {
    for (const value of ['-0.1', '', '2.25', '100.1']) assert.ok(evaluate({ [key]: value }, 'owner').errors[key], key);
    assert.ok(evaluate({ [key]: '2.3' }, 'owner').models, key);
  }
});

test('KPI: численность целая от нуля до 10 000', () => {
  for (const count of ['1.5', '', '-1', '10001']) assert.equal(evaluate({ count }, 'owner').models, null);
  const zero = evaluate({ count: '0' }, 'owner').models;
  assert.equal(zero.A.payroll, 0);
  assert.equal(zero.B.payroll, 0);
  assert.equal(evaluate({ count: '10000' }, 'owner').models.A.payroll, 91000000000);
});

test('KPI: невалидные поля скрытых параметров влияют только на зависимый режим', () => {
  assert.ok(evaluate({ count: '', 'modelB.salary': '' }).models.A);
  assert.equal(evaluate({ 'modelA.salary': '' }).models, null);
  assert.equal(evaluate({ 'modelB.salary': '' }, 'owner').models, null);
});

test('KPI: нулевой факт, точное округление до копейки и ограничение премии 120%', () => {
  const { A: noSales } = evaluate({ actual: '0' }).models;
  assert.deepEqual([noSales.commission, noSales.kpi, noSales.total], [0, 0, 6400000]);
  const { A: tiny } = evaluate({ actual: '10' }).models;
  assert.deepEqual([tiny.commission, tiny.kpi, tiny.total], [30, 30, 6400060]);
  const { A: halfKopeck } = evaluate({ actual: '1', 'modelA.rate': '0.5' }).models;
  assert.equal(halfKopeck.commission, 1);
  const { A: above } = evaluate({ actual: '1000000' }).models;
  assert.equal(above.kpi, 1800000);
  assert.equal(above.completion, 2);
  const { A: max } = evaluate({ plan: '1', actual: '100000000', count: '10000', 'modelA.rate': '100',
    'modelA.salary': '100000000', 'modelA.kpi': '100000000', 'modelA.bonus': '100000000' }, 'owner').models;
  assert.equal(max.payroll, 420000000000000);
});
