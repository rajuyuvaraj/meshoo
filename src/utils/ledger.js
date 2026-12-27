/** Today as YYYY-MM-DD in the device's time zone (toISOString would give the UTC date). */
export function todayStr(now = new Date()) {
  return now.toLocaleDateString('sv-SE');
}

/** Short and over amounts kept apart, so one rider's surplus never hides another's shortage. */
export function getShortAndOver(entries) {
  let short = 0;
  let over = 0;
  entries.forEach(e => {
    const variance = Number(e.cash_variance) || 0;
    if (variance < 0) short -= variance;
    else over += variance;
  });
  return { short, over };
}

/** Totals for one month (YYYY-MM), plus the vault balance carried through to its end. */
export function getMonthTotals(dailyEntries, remittanceEntries, monthStr) {
  let totalDeliveries = 0;
  let onlinePayments = 0;
  let codCash = 0;
  let totalSettled = 0;
  let netVariance = 0;
  let totalDepositAmount = 0;
  let broughtForward = 0; // undeposited balance from all earlier months

  dailyEntries.forEach(e => {
    if (e.entry_date && e.entry_date.startsWith(monthStr)) {
      totalDeliveries += Number(e.total_delivered) || 0;
      onlinePayments += Number(e.online_received) || 0;
      codCash += Number(e.actual_cash_tally) || 0;
      totalSettled += Number(e.total_settled) || 0;
      netVariance += Number(e.cash_variance) || 0;
    } else if (e.entry_date && e.entry_date < monthStr) {
      broughtForward += Number(e.total_settled) || 0;
    }
  });

  remittanceEntries.forEach(r => {
    if (r.entry_date && r.entry_date.startsWith(monthStr)) {
      totalDepositAmount += Number(r.cash_deposited) || 0;
    } else if (r.entry_date && r.entry_date < monthStr) {
      broughtForward -= Number(r.cash_deposited) || 0;
    }
  });

  // Running vault balance at the end of the viewed month: balance brought forward
  // plus Cash and Online collections minus Bank Deposited
  const cashInVault = broughtForward + totalSettled - totalDepositAmount;

  const { short, over } = getShortAndOver(dailyEntries.filter(e => e.entry_date?.startsWith(monthStr)));

  return {
    totalDeliveries,
    onlinePayments,
    codCash,
    totalDepositAmount,
    broughtForward,
    cashInVault,
    totalSettled,
    netVariance,
    short,
    over,
  };
}
