process.env.TZ = 'Asia/Kolkata';
import test from 'node:test';
import assert from 'node:assert/strict';
import { getMonthTotals, getShortAndOver, todayStr } from './ledger.js';

const entry = (entry_date, online, cash, target) => ({
  entry_date, online_received: online, actual_cash_tally: cash,
  total_settled: online + cash, cash_variance: online + cash - target, total_delivered: 1,
});

test('vault carries undeposited money across months', () => {
  const entries = [entry('2026-10-15', 400, 600, 1000), entry('2026-11-15', 0, 5000, 5000), entry('2026-12-31', 1000, 2000, 3100)];
  const deposits = [{ entry_date: '2026-11-30', cash_deposited: 2000 }, { entry_date: '2026-12-01', cash_deposited: '4500.00' }];

  assert.equal(getMonthTotals(entries, deposits, '2026-10').cashInVault, 1000);
  assert.equal(getMonthTotals(entries, deposits, '2026-11').cashInVault, 4000);
  const dec = getMonthTotals(entries, deposits, '2026-12');
  assert.deepEqual([dec.broughtForward, dec.totalSettled, dec.totalDepositAmount, dec.cashInVault, dec.netVariance], [4000, 3000, 4500, 2500, -100]);
});

test('today is the local date just after midnight in India', () => {
  assert.equal(todayStr(new Date('2026-12-28T02:00:00+05:30')), '2026-12-28');
  assert.equal(todayStr(new Date('2026-12-27T23:59:00+05:30')), '2026-12-27');
});

test('a surplus does not hide another rider\'s shortage', () => {
  const day = [entry('2026-12-20', 0, 900, 1000), entry('2026-12-20', 0, 1100, 1000)];
  assert.deepEqual(getShortAndOver(day), { short: 100, over: 100 });
  const month = getMonthTotals(day, [], '2026-12');
  assert.deepEqual([month.netVariance, month.short, month.over], [0, 100, 100]);
});
