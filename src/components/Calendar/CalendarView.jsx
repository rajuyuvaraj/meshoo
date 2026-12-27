import React, { useState, useMemo } from 'react';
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

const STATUS_LABELS = { balanced: 'Balanced', shortage: 'Short', surplus: 'Over' };

export default function CalendarView({ 
  dailyEntries = [], 
  remittanceEntries = [],
  currentDate, 
  onSelectDate, 
  onOpenWizard,
  onOpenDepositModal,
  onDeleteDailyEntry,
  onDeleteDeposit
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

  const handlePrevMonth = () => {
    setViewDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setViewDate(new Date(year, month + 1, 1));
  };

  const handleToday = () => {
    const today = new Date();
    setViewDate(new Date(today.getFullYear(), today.getMonth(), 1));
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
  const monthAggregates = useMemo(() => {
    let totalDeliveries = 0;
    let onlinePayments = 0;
    let codCash = 0;
    let totalSettled = 0;
    let netVariance = 0;
    let totalDepositAmount = 0;
    let broughtForward = 0; // undeposited balance from all earlier months

    dailyEntries.forEach(e => {
      if (e.entry_date && e.entry_date.startsWith(currentMonthStr)) {
        totalDeliveries += Number(e.total_delivered) || 0;
        onlinePayments += Number(e.online_received) || 0;
        codCash += Number(e.actual_cash_tally) || 0;
        totalSettled += Number(e.total_settled) || 0;
        netVariance += Number(e.cash_variance) || 0;
      } else if (e.entry_date && e.entry_date < currentMonthStr) {
        broughtForward += Number(e.total_settled) || 0;
      }
    });

    remittanceEntries.forEach(r => {
      if (r.entry_date && r.entry_date.startsWith(currentMonthStr)) {
        totalDepositAmount += Number(r.cash_deposited) || 0;
      } else if (r.entry_date && r.entry_date < currentMonthStr) {
        broughtForward -= Number(r.cash_deposited) || 0;
      }
    });

    // Running vault balance at the end of the viewed month: balance brought forward
    // plus Cash and Online collections minus Bank Deposited
    const cashInVault = broughtForward + totalSettled - totalDepositAmount;

    return {
      totalDeliveries,
      onlinePayments,
      codCash,
      totalDepositAmount,
      broughtForward,
      cashInVault,
      totalSettled,
      netVariance,
    };
  }, [dailyEntries, remittanceEntries, currentMonthStr]);

  // Build calendar matrix
  const calendarCells = useMemo(() => {
    const firstDayIndex = new Date(year, month, 1).getDay();
    const totalDaysInMonth = new Date(year, month + 1, 0).getDate();
    const prevMonthDays = new Date(year, month, 0).getDate();

    const cells = [];
    const todayStr = new Date().toISOString().split('T')[0];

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
      let dayVariance = 0;
      let dayDeposited = 0;

      if (hasEntries) {
        daySettled = dayEntries.reduce((sum, e) => sum + (Number(e.total_settled) || 0), 0);
        dayVariance = dayEntries.reduce((sum, e) => sum + (Number(e.cash_variance) || 0), 0);

        if (dayVariance === 0) status = 'balanced';
        else if (dayVariance < 0) status = 'shortage';
        else status = 'surplus';
      }

      if (hasDeposits) {
        dayDeposited = dayDeposits.reduce((sum, d) => sum + (Number(d.cash_deposited) || 0), 0);
      }

      cells.push({
        dayNum: day,
        isOutside: false,
        dateStr,
        isToday: dateStr === todayStr,
        hasEntries,
        hasDeposits,
        agentCount: dayEntries.length,
        status,
        daySettled,
        dayVariance,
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
        title: 'Bank Deposit',
        subtitle: `Recorded for ${formatDate(dep.entry_date, 'medium')}`,
        amount: Number(dep.cash_deposited) || 0,
        raw: dep,
      });
    });

    return list.sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 8);
  }, [dailyEntries, remittanceEntries]);

  const { broughtForward, totalSettled, totalDepositAmount, cashInVault, netVariance } = monthAggregates;
  const shortMonth = viewDate.toLocaleDateString('en-IN', { month: 'long' });
  const now = new Date();
  const isCurrentMonth = year === now.getFullYear() && month === now.getMonth();
  const defaultDate = () => currentDate || new Date().toISOString().split('T')[0];
  const vaultNote = cashInVault > 0 ? 'Still to be deposited' : cashInVault < 0 ? 'Deposited more than collected' : 'Fully deposited to bank';

  return (
    <div className="calendar-view-container">
      {/* Month figures: the vault ledger leads, everything else supports it */}
      <div className="kpi-grid">
        <button
          type="button"
          className="vault-card"
          onClick={() => onOpenDepositModal('deposits')}
          title="Record a deposit for the money in hand"
        >
          <span className="vault-main">
            <span className="kpi-label">Net in-hand / vault</span>
            <span className={`vault-value ${cashInVault < 0 ? 'negative' : ''}`}>{formatINR(cashInVault)}</span>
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

        <div className="kpi-panel">
          <button type="button" className="kpi-cell wide" onClick={() => onOpenDepositModal('collections')} title="View all collections">
            <span className="kpi-label">Total collections</span>
            <span className="kpi-value">{formatINR(totalSettled)}</span>
            <span className="kpi-subtext">{formatINR(monthAggregates.onlinePayments)} online, {formatINR(monthAggregates.codCash)} cash</span>
          </button>
          <button type="button" className="kpi-cell wide" onClick={() => onOpenDepositModal('deposits')} title="View all bank deposits">
            <span className="kpi-label">Bank deposited</span>
            <span className="kpi-value">{formatINR(totalDepositAmount)}</span>
            <span className="kpi-subtext">Deposits dated {shortMonth}</span>
          </button>
          <div className="kpi-cell">
            <span className="kpi-label">Online payments</span>
            <span className="kpi-value">{formatINR(monthAggregates.onlinePayments)}</span>
            <span className="kpi-subtext">UPI, prepaid and QR</span>
          </div>
          <div className="kpi-cell">
            <span className="kpi-label">Deliveries</span>
            <span className="kpi-value">{monthAggregates.totalDeliveries.toLocaleString('en-IN')}</span>
            <span className="kpi-subtext">Parcels delivered</span>
          </div>
          <div className="kpi-cell">
            <span className="kpi-label">Net variance</span>
            <span className={`kpi-value ${netVariance < 0 ? 'negative' : netVariance > 0 ? 'surplus' : ''}`}>{formatINR(netVariance)}</span>
            <span className="kpi-subtext">{netVariance === 0 ? 'Fully reconciled' : netVariance < 0 ? 'Net shortage' : 'Net surplus'}</span>
          </div>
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
            <h3 className="month-title">{monthName}</h3>
            <button type="button" className="nav-btn" onClick={handlePrevMonth} title="Previous month" aria-label="Previous month">
              <ChevronLeft size={18} strokeWidth={1.5} />
            </button>
            <button type="button" className="nav-btn" onClick={handleNextMonth} title="Next month" aria-label="Next month">
              <ChevronRight size={18} strokeWidth={1.5} />
            </button>
            <button type="button" className="btn-today" onClick={handleToday}>Today</button>
          </div>

          <div className="legend-bar">
            <span className="legend-item"><span className="status-dot balanced"></span>Balanced</span>
            <span className="legend-item"><span className="status-dot shortage"></span>Short</span>
            <span className="legend-item"><span className="status-dot surplus"></span>Over</span>
            <span className="legend-item"><Building2 size={14} strokeWidth={1.5} />Bank deposit</span>
          </div>
        </div>

        <div className="calendar-weekdays">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => <span key={d}>{d}</span>)}
        </div>

        <div className="calendar-grid">
          {calendarCells.map((cell, idx) => {
            if (cell.isOutside) {
              return <div key={`outside-${idx}`} className="date-cell outside-month"></div>;
            }

            return (
              <button
                type="button"
                key={cell.dateStr}
                className={`date-cell status-${cell.status} ${cell.isToday ? 'is-today' : ''}`}
                onClick={() => onSelectDate(cell.dateStr)}
                aria-label={`${formatDate(cell.dateStr, 'long')}${cell.isToday ? ', today' : ''}: ${cell.hasEntries ? `${formatINR(cell.daySettled)} collected, ${STATUS_LABELS[cell.status]} ${formatINR(cell.dayVariance)}` : 'no rider entries'}${cell.hasDeposits ? `, ${formatINR(cell.dayDeposited)} deposited` : ''}`}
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
                        <span className={`date-status ${cell.status}`}>
                          <span className={`status-dot ${cell.status}`}></span>
                          <span className="full">{STATUS_LABELS[cell.status]}</span>
                          {cell.dayVariance !== 0 && <span>{formatINR(Math.abs(cell.dayVariance))}</span>}
                        </span>
                      </>
                    )}
                    {cell.hasDeposits && (
                      <span className="date-deposit">
                        <Building2 size={12} strokeWidth={1.5} />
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
          <ChevronDown className="chevron" size={18} strokeWidth={1.5} />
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
                    {isDeposit ? <Building2 size={18} strokeWidth={1.5} /> : <User size={18} strokeWidth={1.5} />}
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

      {/* Phones only: the toolbar button scrolls out of reach there */}
      <button type="button" className="fab-add" onClick={() => onOpenWizard(defaultDate())}>
        <Plus size={18} strokeWidth={1.5} />
        <span>Add rider entry</span>
      </button>
    </div>
  );
}
