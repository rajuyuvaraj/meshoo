import React, { useState, useMemo } from 'react';
import { 
  X, 
  Plus, 
  Edit3, 
  Trash2, 
  Calendar as CalendarIcon, 
  Building2, 
  User, 
  Lock,
  Download,
  FileSpreadsheet,
  Eye,
  Camera,
  FileText
} from 'lucide-react';
import { formatINR, formatDate, calculateRiderSalary } from '../../utils/formatters';
import { exportSingleDateExcel } from '../../utils/excelExport';
import ReceiptViewerModal from '../Common/ReceiptViewerModal';

export default function DateDetailModal({ 
  dateStr, 
  entries = [], 
  deposits = [],
  onClose, 
  onAddAgentEntry, 
  onEditEntry, 
  onDeleteEntry,
  onOpenDepositModal,
  onDeleteDeposit,
  onToggleSalary
}) {
  const [selectedReceiptDeposit, setSelectedReceiptDeposit] = useState(null);
  const [deletingDepositKey, setDeletingDepositKey] = useState(null);
  const [deletingEntryKey, setDeletingEntryKey] = useState(null);

  // Aggregate stats for this specific date
  const dayStats = useMemo(() => {
    let totalDelivered = 0;
    let codOrders = 0;
    let onlineReceived = 0;
    let reportedCodCash = 0;
    let actualCashTally = 0;
    let totalSettled = 0;
    let cashVariance = 0;

    entries.forEach(e => {
      totalDelivered += Number(e.total_delivered) || 0;
      codOrders += Number(e.cod_orders) || 0;
      onlineReceived += Number(e.online_received) || 0;
      reportedCodCash += Number(e.reported_cod_cash) || 0;
      actualCashTally += Number(e.actual_cash_tally) || 0;
      totalSettled += Number(e.total_settled) || 0;
      cashVariance += Number(e.cash_variance) || 0;
    });

    const totalDeposited = deposits.reduce((sum, d) => sum + (Number(d.cash_deposited) || 0), 0);
    // Vault balance is Total Collections Settled (Cash + Online) minus Bank Deposited
    const dayVaultBalance = totalSettled - totalDeposited;

    let status = 'empty';
    if (entries.length > 0) {
      if (cashVariance === 0) status = 'balanced';
      else if (cashVariance < 0) status = 'shortage';
      else status = 'surplus';
    }

    return {
      agentCount: entries.length,
      totalDelivered,
      codOrders,
      onlineReceived,
      reportedCodCash,
      actualCashTally,
      totalSettled,
      cashVariance,
      totalDeposited,
      dayVaultBalance,
      status,
    };
  }, [entries, deposits]);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card wide" onClick={e => e.stopPropagation()} style={{ maxWidth: '880px' }}>
        {/* Modal Header */}
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              background: 'var(--surface-2)',
              color: 'var(--text)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <CalendarIcon size={18} />
            </div>
            <div>
              <h3 className="modal-title">{formatDate(dateStr, 'long')}</h3>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-3)' }}>
                Rider collections and bank deposits
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button className="btn-icon" onClick={onClose} title="Close">
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="modal-body">
          {/* Day KPI Summary Strip */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
            gap: '12px',
            marginBottom: '20px'
          }}>
            <div style={{ background: 'var(--surface-2)', padding: '12px 12px', borderRadius: '10px', border: '1px solid var(--line)' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-3)', fontWeight: 500 }}>Riders</div>
              <div style={{ fontSize: '1.15rem', fontWeight: 500, color: 'var(--text)' }}>{dayStats.agentCount}</div>
            </div>

            <div style={{ background: 'var(--surface-2)', padding: '12px 12px', borderRadius: '10px', border: '1px solid var(--line)' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--text)', fontWeight: 500 }}>Deliveries</div>
              <div style={{ fontSize: '1.15rem', fontWeight: 500, color: 'var(--text)' }}>
                {dayStats.totalDelivered} <span style={{ fontSize: '0.75rem', color: 'var(--text-3)' }}>parcels</span>
              </div>
            </div>

            <div style={{ background: 'var(--surface-2)', padding: '12px 12px', borderRadius: '10px', border: '1px solid var(--line)' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--text)', fontWeight: 500 }}>Total settled</div>
              <div style={{ fontSize: '1.15rem', fontWeight: 500, color: 'var(--text)' }}>{formatINR(dayStats.totalSettled)}</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text)', marginTop: '2px' }}>
                Online ({formatINR(dayStats.onlineReceived)}) + Cash ({formatINR(dayStats.actualCashTally)})
              </div>
            </div>

            <div style={{ background: 'var(--surface-2)', padding: '12px 12px', borderRadius: '10px', border: '1px solid var(--line)' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--text)', fontWeight: 500 }}>Bank deposited</div>
              <div style={{ fontSize: '1.15rem', fontWeight: 500, color: 'var(--text)' }}>{formatINR(dayStats.totalDeposited)}</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text)', marginTop: '2px' }}>Deposited to Bank</div>
            </div>

            <div style={{ 
              background: dayStats.dayVaultBalance > 0 ? 'var(--warn-bg)' : 'var(--pos-bg)',
              padding: '12px 12px', 
              borderRadius: '10px', 
              border: `1px solid ${dayStats.dayVaultBalance > 0 ? 'var(--warn-line)' : 'var(--pos-line)'}`
            }}>
              <div style={{ fontSize: '0.75rem', color: dayStats.dayVaultBalance > 0 ? 'var(--warn)' : 'var(--pos)', fontWeight: 500 }}>
                In hand for this day
              </div>
              <div style={{ fontSize: '1.15rem', fontWeight: 500, color: dayStats.dayVaultBalance > 0 ? 'var(--warn)' : 'var(--pos)' }}>
                {formatINR(dayStats.dayVaultBalance)}
              </div>
              <div style={{ fontSize: '0.75rem', color: dayStats.dayVaultBalance > 0 ? 'var(--warn)' : 'var(--pos)', marginTop: '2px' }}>
                {dayStats.dayVaultBalance > 0 ? `Total Collections (${formatINR(dayStats.totalSettled)}) − Deposited (${formatINR(dayStats.totalDeposited)})` : dayStats.dayVaultBalance < 0 ? 'Deposited more than collected' : 'Fully deposited'}
              </div>
            </div>
          </div>

          {/* SECTION 1: RIDER SHIFT ENTRIES */}
          <div style={{ marginBottom: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
              <h4 style={{ fontSize: '0.9rem', fontWeight: 500, color: 'var(--text)' }}>
                Rider collections ({entries.length})
              </h4>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => onAddAgentEntry(dateStr)}
              >
                <Plus size={14} />
                <span>Add rider entry</span>
              </button>
            </div>

            {entries.length === 0 ? (
              <div style={{
                textAlign: 'center',
                padding: '24px 16px',
                background: 'var(--surface-2)',
                borderRadius: '10px',
                border: '1px dashed var(--line-strong)'
              }}>
                <User size={28} color="var(--text-3)" style={{ margin: '0 auto 8px' }} />
                <p style={{ fontWeight: 500, color: 'var(--text-2)', fontSize: '0.85rem' }}>No rider shift entries for this date</p>
                <button
                  className="btn btn-primary btn-sm"
                  style={{ marginTop: '8px' }}
                  onClick={() => onAddAgentEntry(dateStr)}
                >
                  <Plus size={14} />
                  <span>Add first rider entry</span>
                </button>
              </div>
            ) : (
              <div className="table-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ minWidth: '120px' }}>Rider</th>
                      <th style={{ textAlign: 'center' }}>Delivered</th>
                      <th style={{ textAlign: 'right' }}>COD app target</th>
                      <th style={{ textAlign: 'right' }}>Online UPI</th>
                      <th style={{ textAlign: 'right' }}>Cash by FE</th>
                      <th style={{ textAlign: 'right' }}>Total settled</th>
                      <th style={{ textAlign: 'right' }}>Variance</th>
                      <th style={{ textAlign: 'center' }}>Status</th>
                      <th style={{ textAlign: 'center' }}>Salary</th>
                      <th style={{ textAlign: 'center', minWidth: '70px' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries.map(entry => {
                      const agentName = entry.agent_name || 'Rider';
                      const loginId = entry.login_account_id || '';
                      const variance = Number(entry.cash_variance) || 0;
                      const auditStatus = entry.audit_status || 'Balanced';
                      const isSalaryPaid = Boolean(entry.salary_paid);
                      const sal = calculateRiderSalary(entry.total_delivered, 18, 1);

                      return (
                        <tr key={entry.id}>
                          <td>
                            <div style={{ fontWeight: 500, color: 'var(--text)' }}>{agentName}</div>
                            {loginId && (
                              <div style={{ fontSize: '0.75rem', color: 'var(--text-3)', fontFamily: 'var(--font-mono)' }}>{loginId}</div>
                            )}
                          </td>
                          <td style={{ textAlign: 'center', fontWeight: 500 }}>
                            {entry.total_delivered}
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 500 }}>
                            {formatINR(entry.reported_cod_cash)}
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 500, color: 'var(--pos)' }}>
                            {formatINR(entry.online_received)}
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 500, color: 'var(--text)' }}>
                            {formatINR(entry.actual_cash_tally)}
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 500 }}>
                            {formatINR(entry.total_settled)}
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 500, color: variance < 0 ? 'var(--neg)' : variance > 0 ? 'var(--warn)' : 'var(--pos)' }}>
                            {formatINR(variance)}
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <span className={`badge badge-${auditStatus.toLowerCase()}`}>
                              {auditStatus}
                            </span>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <div style={{ fontWeight: 500, fontSize: '0.84rem', color: 'var(--pos)', marginBottom: '4px' }}>
                              {sal.netFormatted}
                            </div>
                            <button
                              type="button"
                              onClick={() => onToggleSalary ? onToggleSalary(entry) : onEditEntry({ ...entry, salary_paid: !isSalaryPaid })}
                              style={{
                                border: `1px solid ${isSalaryPaid ? 'var(--pos-line)' : 'var(--warn-line)'}`,
                                background: isSalaryPaid ? 'var(--pos-bg)' : 'var(--warn-bg)',
                                color: isSalaryPaid ? 'var(--pos)' : 'var(--warn)',
                                padding: '4px 8px',
                                borderRadius: '6px',
                                fontSize: '0.75rem',
                                fontWeight: 500,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px'
                              }}
                              title={`Payout Formula: ${sal.formulaStr}`}
                            >
                              {isSalaryPaid ? 'Paid' : 'Pending'}
                            </button>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <button
                                className="btn-icon"
                                style={{ width: 28, height: 28, color: 'var(--text)' }}
                                title="Edit Entry"
                                onClick={() => onEditEntry(entry)}
                              >
                                <Edit3 size={14} />
                              </button>
                              {deletingEntryKey === (entry.id || `${entry.agent_name}_${entry.entry_date}`) ? (
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                  <button
                                    type="button"
                                    style={{
                                      background: 'var(--neg)',
                                      color: 'var(--on-accent)',
                                      border: 'none',
                                      padding: '2px 8px',
                                      borderRadius: '4px',
                                      fontSize: '0.75rem',
                                      fontWeight: 500,
                                      cursor: 'pointer'
                                    }}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onDeleteEntry(entry.id, entry.agent_name, entry.entry_date);
                                      setDeletingEntryKey(null);
                                    }}
                                  >
                                    Del
                                  </button>
                                  <button
                                    type="button"
                                    style={{
                                      background: 'var(--surface-3)',
                                      color: 'var(--text-2)',
                                      border: 'none',
                                      padding: '2px 4px',
                                      borderRadius: '4px',
                                      fontSize: '0.75rem',
                                      cursor: 'pointer'
                                    }}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setDeletingEntryKey(null);
                                    }}
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  className="btn-icon"
                                  style={{ width: 28, height: 28, color: 'var(--neg)' }}
                                  title="Delete Entry"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setDeletingEntryKey(entry.id || `${entry.agent_name}_${entry.entry_date}`);
                                  }}
                                >
                                  <Trash2 size={14} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* SECTION 2: BANK PHYSICAL CASH DEPOSITS FOR THIS DATE */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
              <h4 style={{ fontSize: '0.9rem', fontWeight: 500, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Building2 size={16} color="var(--text)" />
                <span>Bank deposits ({deposits.length})</span>
              </h4>
              <button
                className="btn btn-secondary btn-sm"
                style={{ background: 'var(--surface-2)', borderColor: 'var(--line)', color: 'var(--text)', fontWeight: 500 }}
                onClick={() => onOpenDepositModal(dateStr, dayStats.dayVaultBalance)}
              >
                <Building2 size={14} color="var(--text)" />
                <span>Record bank deposit</span>
              </button>
            </div>

            {deposits.length === 0 ? (
              <div style={{
                padding: '16px',
                background: 'var(--surface-2)',
                borderRadius: '10px',
                border: '1px dashed var(--line)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}>
                <div>
                  <div style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text)' }}>
                    No bank cash deposit recorded for {formatDate(dateStr, 'short')}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text)' }}>
                    Total In-Hand to Deposit: <strong>{formatINR(dayStats.dayVaultBalance)}</strong>
                  </div>
                </div>

                <button
                  className="btn btn-primary btn-sm"
                  style={{ background: 'var(--accent)', borderColor: 'var(--accent)' }}
                  onClick={() => onOpenDepositModal(dateStr, dayStats.dayVaultBalance)}
                >
                  <Building2 size={14} />
                  <span>Record deposit</span>
                </button>
              </div>
            ) : (
              <div className="table-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Description</th>
                      <th style={{ textAlign: 'right' }}>Amount</th>
                      <th style={{ textAlign: 'center' }}>Slip</th>
                      <th style={{ textAlign: 'center' }}>Status</th>
                      <th style={{ textAlign: 'center' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {deposits.map(dep => {
                      const hasReceipt = Boolean(dep.receipt_image || dep.receipt_url);

                      return (
                        <tr key={dep.id || dep.entry_date}>
                          <td>
                            <div style={{ fontWeight: 500, color: 'var(--text)' }}>{formatDate(dep.entry_date, 'medium')}</div>
                          </td>
                          <td>
                            <div style={{ fontSize: '0.8rem', color: 'var(--text-2)', fontWeight: 500 }}>Hub Bank Remittance</div>
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 500, color: 'var(--text)', fontSize: '1rem', fontFamily: 'var(--font-heading)' }}>
                            {formatINR(dep.cash_deposited)}
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            {hasReceipt ? (
                              <button
                                type="button"
                                className="btn btn-sm"
                                style={{
                                  background: 'var(--surface-2)',
                                  color: 'var(--text)',
                                  border: '1px solid var(--line)',
                                  fontWeight: 500,
                                  fontSize: '0.75rem',
                                  padding: '4px 12px',
                                  borderRadius: '6px',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  cursor: 'pointer'
                                }}
                                onClick={() => setSelectedReceiptDeposit(dep)}
                                title="View Bank Deposit Slip Picture"
                              >
                                <Eye size={14} />
                                <span>View slip</span>
                              </button>
                            ) : (
                              <span style={{ color: 'var(--text-3)', fontSize: '0.75rem' }}>No slip</span>
                            )}
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <span className="badge badge-balanced">Verified</span>
                          </td>
                          <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                            {deletingDepositKey === (dep.id || dep.entry_date) ? (
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                <button
                                  type="button"
                                  style={{
                                    background: 'var(--neg)',
                                    color: 'var(--on-accent)',
                                    border: 'none',
                                    padding: '4px 8px',
                                    borderRadius: '5px',
                                    fontSize: '0.75rem',
                                    fontWeight: 500,
                                    cursor: 'pointer'
                                  }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onDeleteDeposit(dep.id, dep.entry_date);
                                    setDeletingDepositKey(null);
                                  }}
                                >
                                  Delete
                                </button>
                                <button
                                  type="button"
                                  style={{
                                    background: 'var(--surface-3)',
                                    color: 'var(--text-2)',
                                    border: 'none',
                                    padding: '4px 4px',
                                    borderRadius: '5px',
                                    fontSize: '0.75rem',
                                    cursor: 'pointer'
                                  }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setDeletingDepositKey(null);
                                  }}
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                className="btn-icon"
                                style={{ width: 28, height: 28, color: 'var(--neg)', margin: '0 auto' }}
                                title="Delete Deposit Record"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeletingDepositKey(dep.id || dep.entry_date);
                                }}
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="modal-footer" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => exportSingleDateExcel(dateStr, entries, deposits, dayStats)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              background: 'var(--pos-bg)',
              borderColor: 'var(--pos-line)',
              color: 'var(--pos)',
              fontWeight: 500
            }}
          >
            <Download size={15} color="var(--pos)" />
            <span>Download day report</span>
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Close
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onAddAgentEntry(dateStr)}
            >
              <Plus size={16} />
              <span>Add another rider</span>
            </button>
          </div>
        </div>
      </div>

      {/* Lightbox Receipt Viewer */}
      {selectedReceiptDeposit && (
        <ReceiptViewerModal
          deposit={selectedReceiptDeposit}
          onClose={() => setSelectedReceiptDeposit(null)}
        />
      )}
    </div>
  );
}
