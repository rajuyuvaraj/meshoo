import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  ChevronLeft, 
  ChevronRight, 
  ChevronDown,
  Plus, 
  Building2,
  User,
  Download
} from 'lucide-react';
import { formatINR, formatINRCompact, formatDate } from '../../utils/formatters';
import { exportAllDatesExcel } from '../../utils/excelExport';
import DenominationCalculator from '../Remittance/DenominationCalculator';
import TodoList from '../Common/TodoList';
import { Rolling, Rosette } from '../Common/Engraving';
import { flyNotes, prefersReducedMotion } from '../../utils/motion';
import { rupeesInWords } from '../../utils/words';
import { getMonthTotals, getShortAndOver, todayStr } from '../../utils/ledger';

const STATUS_LABELS = { balanced: 'Balanced', shortage: 'Short', surplus: 'Over' };

export default function CalendarView({ 
  dailyEntries = [], 
  remittanceEntries = [],
  currentDate, 
  onSelectDate, 
  onOpenWizard,
  onOpenDepositModal,
  onDeleteDailyEntry,
  onDeleteDeposit,
  introReady = true
}) {
  // Calendar month state
  const [viewDate, setViewDate] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const currentMonthStr = `${year}-${String(month + 1).padStart(2, '0')}`;
  const monthName = viewDate.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  const [turnedBack, setTurnedBack] = useState(false);

  const handlePrevMonth = () => {
    setTurnedBack(true);
    setViewDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setTurnedBack(false);
    setViewDate(new Date(year, month + 1, 1));
  };

  const handleToday = () => {
    const today = new Date();
    const thisMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    setTurnedBack(thisMonth < viewDate);
    setViewDate(thisMonth);
  };

  // Group entries by date
  const entriesByDate = useMemo(() => {
    const map = new Map();
    dailyEntries.forEach(entry => {
      const d = entry.entry_date;
      if (!map.has(d)) map.set(d, []);
      map.get(d).push(entry);
    });
    return map;
  }, [dailyEntries]);

  // Group remittances by date
  const depositsByDate = useMemo(() => {
    const map = new Map();
    remittanceEntries.forEach(rem => {
      const d = rem.entry_date;
      if (!map.has(d)) map.set(d, []);
      map.get(d).push(rem);
    });
    return map;
  }, [remittanceEntries]);

  // Aggregate stats for the currently viewed month
  const monthAggregates = useMemo(
    () => getMonthTotals(dailyEntries, remittanceEntries, currentMonthStr),
    [dailyEntries, remittanceEntries, currentMonthStr]
  );

  // Build calendar matrix
  const calendarCells = useMemo(() => {
    const firstDayIndex = new Date(year, month, 1).getDay();
    const totalDaysInMonth = new Date(year, month + 1, 0).getDate();
    const prevMonthDays = new Date(year, month, 0).getDate();

    const cells = [];
    const today = todayStr();

    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const dayNum = prevMonthDays - i;
      cells.push({ dayNum, isOutside: true, dateStr: null });
    }

    for (let day = 1; day <= totalDaysInMonth; day++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const dayEntries = entriesByDate.get(dateStr) || [];
      const dayDeposits = depositsByDate.get(dateStr) || [];
      const hasEntries = dayEntries.length > 0;
      const hasDeposits = dayDeposits.length > 0;

      let status = 'empty';
      let daySettled = 0;
      let short = 0;
      let over = 0;
      let dayDeposited = 0;

      if (hasEntries) {
        daySettled = dayEntries.reduce((sum, e) => sum + (Number(e.total_settled) || 0), 0);
        ({ short, over } = getShortAndOver(dayEntries));
        status = short > 0 ? 'shortage' : over > 0 ? 'surplus' : 'balanced';
      }

      if (hasDeposits) {
        dayDeposited = dayDeposits.reduce((sum, d) => sum + (Number(d.cash_deposited) || 0), 0);
      }

      cells.push({
        dayNum: day,
        isOutside: false,
        dateStr,
        isToday: dateStr === today,
        hasEntries,
        hasDeposits,
        agentCount: dayEntries.length,
        status,
        daySettled,
        variances: [
          ...(short > 0 ? [['shortage', short]] : []),
          ...(over > 0 ? [['surplus', over]] : []),
          ...(status === 'balanced' ? [['balanced', 0]] : []),
        ],
        dayDeposited,
      });
    }

    return cells;
  }, [year, month, entriesByDate, depositsByDate]);

  // Activity feed dropdown open state
  const [isFeedOpen, setIsFeedOpen] = useState(false);

  // Combined recent activity feed (Shift Collections + Bank Deposits)
  const combinedActivityFeed = useMemo(() => {
    const list = [];
    dailyEntries.forEach(entry => {
      list.push({
        id: entry.id,
        type: 'collection',
        date: entry.entry_date,
        title: entry.agent_name,
        subtitle: `${entry.total_delivered} parcels, ${entry.login_account_id || 'LOG-VNS'}`,
        amount: Number(entry.actual_cash_tally) || 0,
        online: Number(entry.online_received) || 0,
        variance: Number(entry.cash_variance) || 0,
        status: entry.audit_status || 'Balanced',
        raw: entry,
      });
    });

    remittanceEntries.forEach(dep => {
      list.push({
        id: dep.id || dep.entry_date,
        type: 'deposit',
        date: dep.entry_date,
        title: 'Bank deposit',
        subtitle: `Recorded for ${formatDate(dep.entry_date, 'medium')}`,
        amount: Number(dep.cash_deposited) || 0,
        raw: dep,
      });
    });

    return list.sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 8);
  }, [dailyEntries, remittanceEntries]);

  const { broughtForward, totalSettled, totalDepositAmount, cashInVault, netVariance, short, over } = monthAggregates;
  const shortMonth = viewDate.toLocaleDateString('en-IN', { month: 'long' });
  const now = new Date();
  const isCurrentMonth = year === now.getFullYear() && month === now.getMonth();
  const defaultDate = () => currentDate || todayStr();
  const vaultNote = cashInVault > 0 ? 'Still to be deposited' : cashInVault < 0 ? 'Deposited more than collected' : 'Fully deposited to bank';

  const vaultRef = useRef(null);
  const collectionsRef = useRef(null);
  const depositsRef = useRef(null);
  const gridRef = useRef(null);

  // Opening moment: each day's takings fly off the sheet into the vault, once
  const introDone = useRef(false);
  useEffect(() => {
    if (!introReady || introDone.current) return undefined;
    const timer = setTimeout(() => {
      introDone.current = true;
      const days = gridRef.current?.querySelectorAll('.date-cell:not(.status-empty):not(.outside-month)') || [];
      flyNotes([...days].slice(-16), vaultRef.current, Math.ceil(14 / Math.max(1, days.length)));
    }, 900);
    return () => clearTimeout(timer);
  }, [introReady]);

  // Later, money moves only when the records do: collections go in, deposits go out to the bank
  const lastTotals = useRef(null);
  useEffect(() => {
    const collected = dailyEntries.reduce((sum, e) => sum + (Number(e.total_settled) || 0), 0);
    const deposited = remittanceEntries.reduce((sum, r) => sum + (Number(r.cash_deposited) || 0), 0);
    const last = lastTotals.current;
    lastTotals.current = { collected, deposited };
    if (!last) return;
    if (collected > last.collected) flyNotes([collectionsRef.current], vaultRef.current, 12);
    if (deposited > last.deposited) flyNotes([vaultRef.current], depositsRef.current, 12);
  }, [dailyEntries, remittanceEntries]);

  const tiltNote = (e) => {
    if (e.pointerType !== 'mouse' || prefersReducedMotion()) return;
    const box = vaultRef.current.getBoundingClientRect();
    vaultRef.current.style.setProperty('--tilt-y', ((e.clientX - box.left) / box.width - 0.5) * 10);
    vaultRef.current.style.setProperty('--tilt-x', (0.5 - (e.clientY - box.top) / box.height) * 8);
  };
  const levelNote = () => {
    vaultRef.current.style.setProperty('--tilt-x', 0);
    vaultRef.current.style.setProperty('--tilt-y', 0);
  };

  return (
    <div className="calendar-view-container">
      {/* Month figures: the vault ledger leads, everything else supports it */}
      <div className="vault-stage" onPointerMove={tiltNote} onPointerLeave={levelNote}>
        <button
          ref={vaultRef}
          type="button"
          className="vault-card"
          onClick={() => onOpenDepositModal('deposits')}
          title="Record a deposit for the money in hand"
        >
          <Rosette />
          <span className="thread" aria-hidden="true"></span>
          <span className="vault-main">
            <span className="kpi-label">Net in-hand / vault</span>
            <span className={`vault-value ${cashInVault < 0 ? 'negative' : ''}`} style={{ '--length': formatINR(cashInVault).length }}><Rolling>{formatINR(cashInVault)}</Rolling></span>
            <span className="vault-words">{rupeesInWords(cashInVault)}</span>
            <span className="kpi-subtext">{vaultNote}, {isCurrentMonth ? 'as of today' : `end of ${monthName}`}</span>
          </span>
          <span className="ledger">
            <span className="ledger-row">
              <span>From previous months</span>
              <span>{formatINR(broughtForward)}</span>
            </span>
            <span className="ledger-row">
              <span>Collected in {shortMonth}</span>
              <span>+ {formatINR(totalSettled)}</span>
            </span>
            <span className="ledger-row">
              <span>Deposited in {shortMonth}</span>
              <span>− {formatINR(totalDepositAmount)}</span>
            </span>
            <span className="ledger-row ledger-total">
              <span>In hand</span>
              <span>{formatINR(cashInVault)}</span>
            </span>
          </span>
        </button>
      </div>

      <div className="kpi-panel">
        <button ref={collectionsRef} type="button" className="kpi-cell wide" onClick={() => onOpenDepositModal('collections')} title="View all collections">
          <span className="kpi-label">Total collections</span>
          <span className="kpi-value"><Rolling>{formatINR(totalSettled)}</Rolling></span>
          <span className="kpi-subtext">{formatINR(monthAggregates.onlinePayments)} online, {formatINR(monthAggregates.codCash)} cash</span>
        </button>
        <button ref={depositsRef} type="button" className="kpi-cell wide" onClick={() => onOpenDepositModal('deposits')} title="View all bank deposits">
          <span className="kpi-label">Bank deposited</span>
          <span className="kpi-value"><Rolling>{formatINR(totalDepositAmount)}</Rolling></span>
          <span className="kpi-subtext">Deposits dated {shortMonth}</span>
        </button>
        <div className="kpi-cell">
          <span className="kpi-label">Cash collected</span>
          <span className="kpi-value"><Rolling>{formatINR(monthAggregates.codCash)}</Rolling></span>
          <span className="kpi-subtext">Notes and coins</span>
        </div>
        <div className="kpi-cell">
          <span className="kpi-label">Online payments</span>
          <span className="kpi-value"><Rolling>{formatINR(monthAggregates.onlinePayments)}</Rolling></span>
          <span className="kpi-subtext">UPI</span>
        </div>
        <div className="kpi-cell">
          <span className="kpi-label">Deliveries</span>
          <span className="kpi-value"><Rolling>{monthAggregates.totalDeliveries.toLocaleString('en-IN')}</Rolling></span>
          <span className="kpi-subtext">Parcels delivered</span>
        </div>
        <div className="kpi-cell">
          <span className="kpi-label">Net variance</span>
          <span className={`kpi-value ${netVariance < 0 ? 'negative' : netVariance > 0 ? 'surplus' : ''}`}><Rolling>{formatINR(netVariance)}</Rolling></span>
          <span className="kpi-subtext">{short || over ? `${formatINR(short)} short, ${formatINR(over)} over` : 'Fully reconciled'}</span>
        </div>
      </div>

      <div className="section-bar">
        <h2>Daily reconciliation</h2>
        <div className="section-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => exportAllDatesExcel(dailyEntries, remittanceEntries)}
            title="Download an Excel workbook with all dates"
          >
            <Download size={16} strokeWidth={1.5} />
            <span>Export to Excel</span>
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => onOpenDepositModal(defaultDate())}>
            <Building2 size={16} strokeWidth={1.5} />
            <span>Record deposit</span>
          </button>
          <button type="button" className="btn btn-primary add-entry-desktop" onClick={() => onOpenWizard(defaultDate())}>
            <Plus size={16} strokeWidth={1.5} />
            <span>Add rider entry</span>
          </button>
        </div>
      </div>

      <div className="calendar-panel">
        <div className="calendar-header">
          <div className="month-navigator">
            <h3 className="month-title"><span key={currentMonthStr}>{monthName}</span></h3>
            <button type="button" className="nav-btn" onClick={handlePrevMonth} title="Previous month" aria-label="Previous month">
              <ChevronLeft size={16} strokeWidth={1.5} />
            </button>
            <button type="button" className="nav-btn" onClick={handleNextMonth} title="Next month" aria-label="Next month">
              <ChevronRight size={16} strokeWidth={1.5} />
            </button>
            <button type="button" className="btn-today" onClick={handleToday}>Today</button>
          </div>

          <div className="legend-bar">
            <span className="legend-item"><span className="status-dot balanced"></span>Balanced</span>
            <span className="legend-item"><span className="status-dot shortage"></span>Short</span>
            <span className="legend-item"><span className="status-dot surplus"></span>Over</span>
            <span className="legend-item"><Building2 size={16} strokeWidth={1.5} />Bank deposit</span>
          </div>
        </div>

        <div className="calendar-weekdays">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => <span key={d}>{d}</span>)}
        </div>

        <div key={currentMonthStr} ref={gridRef} className={`calendar-grid ${turnedBack ? 'back' : ''}`}>
          {calendarCells.map((cell, idx) => {
            if (cell.isOutside) {
              return <div key={`outside-${idx}`} className="date-cell outside-month" style={{ '--i': idx }}></div>;
            }

            return (
              <button
                type="button"
                key={cell.dateStr}
                className={`date-cell status-${cell.status} ${cell.isToday ? 'is-today' : ''}`}
                style={{ '--i': idx }}
                onClick={() => onSelectDate(cell.dateStr)}
                aria-label={`${formatDate(cell.dateStr, 'long')}${cell.isToday ? ', today' : ''}: ${cell.hasEntries ? `${formatINR(cell.daySettled)} collected, ${cell.variances.map(([type, amount]) => amount ? `${STATUS_LABELS[type]} ${formatINR(amount)}` : STATUS_LABELS[type]).join(', ')}` : 'no rider entries'}${cell.hasDeposits ? `, ${formatINR(cell.dayDeposited)} deposited` : ''}`}
              >
                <span className="date-cell-header">
                  <span className="date-num">{cell.dayNum}</span>
                  {cell.hasEntries && (
                    <span className="agent-count">{cell.agentCount} {cell.agentCount === 1 ? 'rider' : 'riders'}</span>
                  )}
                </span>

                {(cell.hasEntries || cell.hasDeposits) && (
                  <span className="date-cell-body">
                    {cell.hasEntries && (
                      <>
                        <span className="date-settled-val">
                          <span className="full">{formatINR(cell.daySettled)}</span>
                          <span className="compact">{formatINRCompact(cell.daySettled)}</span>
                        </span>
                        {cell.variances.map(([type, amount]) => (
                          <span key={type} className={`date-status ${type}`}>
                            <span className={`status-dot ${type}`}></span>
                            <span className="full">{STATUS_LABELS[type]}</span>
                            {amount > 0 && <span>{formatINR(amount)}</span>}
                          </span>
                        ))}
                      </>
                    )}
                    {cell.hasDeposits && (
                      <span className="date-deposit">
                        <Building2 size={16} strokeWidth={1.5} />
                        <span className="full">{formatINR(cell.dayDeposited)}</span>
                        <span className="compact">{formatINRCompact(cell.dayDeposited)}</span>
                      </span>
                    )}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <section className="panel">
        <button
          type="button"
          className={`feed-toggle ${isFeedOpen ? 'open' : ''}`}
          onClick={() => setIsFeedOpen(!isFeedOpen)}
          aria-expanded={isFeedOpen}
        >
          <span>
            <span className="panel-title">Recent activity <span className="count">{combinedActivityFeed.length}</span></span>
            <span className="panel-sub">Latest rider collections and bank deposits</span>
          </span>
          <ChevronDown className="chevron" size={16} strokeWidth={1.5} />
        </button>

        {isFeedOpen && (
          combinedActivityFeed.length === 0 ? (
            <p className="feed-empty">No collections or deposits recorded yet</p>
          ) : (
            <ul className="feed-list">
              {combinedActivityFeed.map(item => {
                const isDeposit = item.type === 'deposit';
                return (
                  <li key={`${item.type}-${item.id}`} className="feed-row">
                    {isDeposit ? <Building2 size={16} strokeWidth={1.5} /> : <User size={16} strokeWidth={1.5} />}
                    <span className="feed-main">
                      <span>{isDeposit ? 'Bank deposit' : item.title}</span>
                      <span className="panel-sub">{formatDate(item.date, 'short')}{isDeposit ? '' : `, ${item.subtitle}`}</span>
                    </span>
                    <span className="feed-amount">
                      <span>{isDeposit ? '−' : '+'} {formatINR(item.amount)}</span>
                      <span className="panel-sub">{isDeposit ? 'To bank' : `Cash, ${formatINR(item.raw?.total_settled || item.amount)} settled`}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )
        )}
      </section>

      <DenominationCalculator />
      <TodoList />

      {/* Phones only: the toolbar button scrolls out of reach there */}
      <button type="button" className="fab-add" onClick={() => onOpenWizard(defaultDate())}>
        <Plus size={16} strokeWidth={1.5} />
        <span>Add rider entry</span>
      </button>
    </div>
  );
}
