import React, { useState } from 'react';
import {
  X,
  Save,
  User,
  Package,
  CreditCard,
  AlertCircle,
  Hash,
  Wallet,
  CheckCircle2,
  Clock
} from 'lucide-react';
import { formatINR, getAuditStatus, calculateRiderSalary } from '../../utils/formatters';
import { HUB_CONFIG } from '../../config/hubSettings';
import { todayStr, withTotals } from '../../utils/ledger';

export default function EntryWizardModal({
  initialDate,
  entryToEdit = null,
  knownAgents = [],
  onClose,
  onSave
}) {
  // Form state
  const [formData, setFormData] = useState({
    id: entryToEdit?.id || null,
    agent_name: entryToEdit?.agent_name || '',
    login_account_id: entryToEdit?.login_account_id || '',
    entry_date: entryToEdit?.entry_date || initialDate || todayStr(),
    hub_location: entryToEdit?.hub_location || HUB_CONFIG.HUB_NAME,
    total_delivered: entryToEdit?.total_delivered ?? '',
    reported_cod_cash: entryToEdit?.reported_cod_cash ?? '',
    online_received: entryToEdit?.online_received ?? '',
    cash_collected_fe: entryToEdit?.actual_cash_tally ?? entryToEdit?.actual_cash_collected ?? entryToEdit?.cash_collected_fe ?? '',
    salary_paid: Boolean(entryToEdit?.salary_paid),
  });

  const [saving, setSaving] = useState(false);
  const [validationError, setValidationError] = useState('');

  // Live calculations
  const reportedCodCash = Number(formData.reported_cod_cash) || 0;
  const onlineReceived = Number(formData.online_received) || 0;
  const cashCollectedByFE = Number(formData.cash_collected_fe) || 0;

  // Total Settled = Online Received + Cash Collected by FE
  const { total_settled: totalSettled, cash_variance: cashVariance } = withTotals({
    online_received: onlineReceived, actual_cash_tally: cashCollectedByFE, reported_cod_cash: reportedCodCash,
  });

  // Cash Variance = (Online Received + Cash Collected by FE) - Reported COD Cash (App)
  const auditStatus = getAuditStatus(cashVariance);

  // Rider Salary Calculation (₹18 per delivered parcel - 1% TDS)
  const salaryCalc = calculateRiderSalary(formData.total_delivered, 18, 1);

  // When manager types an agent name, auto-suggest login id if matched
  const handleAgentNameChange = (nameVal) => {
    setFormData(prev => {
      const match = knownAgents.find(a => a.name.toLowerCase() === nameVal.toLowerCase());
      return {
        ...prev,
        agent_name: nameVal,
        login_account_id: match && !prev.login_account_id ? match.login_account_id : prev.login_account_id,
      };
    });
  };

  const handleTextChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleNumberChange = (field, value) => {
    const num = value === '' ? '' : Math.max(0, (field === 'total_delivered' ? parseInt(value, 10) : parseFloat(value)) || 0);
    setFormData(prev => ({ ...prev, [field]: num }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setValidationError('');

    if (!formData.agent_name.trim()) {
      setValidationError('Enter the rider name');
      return;
    }
    if (!formData.entry_date) {
      setValidationError('Please select a shift date.');
      return;
    }

    const delivered = Number(formData.total_delivered) || 0;

    setSaving(true);
    try {
      await onSave({
        ...formData,
        agent_name: formData.agent_name.trim(),
        login_account_id: formData.login_account_id.trim(),
        total_delivered: delivered,
        cod_orders: 0,
        reported_cod_cash: reportedCodCash,
        online_received: onlineReceived,
        actual_cash_tally: cashCollectedByFE,
        actual_cash_collected: cashCollectedByFE,
        cash_collected_fe: cashCollectedByFE,
        total_settled: totalSettled,
        cash_variance: cashVariance,
        audit_status: auditStatus,
        salary_paid: Boolean(formData.salary_paid),
      });
      onClose();
    } catch (err) {
      setValidationError(err.message || 'Failed to save entry.');
    } finally {
      setSaving(false);
    }
  };

  const isEditing = Boolean(entryToEdit?.id);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={e => e.stopPropagation()} style={{ maxWidth: '680px' }}>
        {/* Modal Header */}
        <div className="modal-header" style={{ background: 'var(--surface)' }}>
          <div>
            <h3 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>{isEditing ? `Edit entry for ${entryToEdit.agent_name}` : 'New rider entry'}</span>
            </h3>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-3)' }}>
              Enter rider shift details, COD app expectation, online payments, and cash collected by FE.
            </p>
          </div>
          <button className="btn-icon" onClick={onClose} style={{ color: 'var(--text-3)' }}>
            <X size={16} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
          <div className="modal-body" style={{ maxHeight: 'calc(88vh - 140px)', overflowY: 'auto', padding: '20px' }}>
            {/* Validation Error Banner */}
            {validationError && (
              <div style={{
                background: 'var(--neg-bg)',
                border: '1px solid var(--neg-line)',
                color: 'var(--neg)',
                padding: '12px 16px',
                borderRadius: '5px',
                fontSize: '0.85rem',
                marginBottom: '16px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}>
                <AlertCircle size={16} />
                <span>{validationError}</span>
              </div>
            )}

            {/* 1. AGENT & SHIFT DETAILS */}
            <div style={{ background: 'var(--surface-2)', padding: '16px', borderRadius: '5px', border: '1px solid var(--line)', marginBottom: '20px' }}>
              <h4 style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-2)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <User size={16} />
                <span>Rider and shift</span>
              </h4>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px' }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Rider name <span className="required">*</span></label>
                  <div className="input-prefix-wrapper">
                    <span className="input-prefix"><User size={16} /></span>
                    <input
                      type="text"
                      list="agent-suggestions"
                      className="form-input"
                      required
                      placeholder="e.g. Rahul Sharma"
                      value={formData.agent_name}
                      onChange={e => handleAgentNameChange(e.target.value)}
                    />
                  </div>
                  <datalist id="agent-suggestions">
                    {knownAgents.map((ag, i) => (
                      <option key={i} value={ag.name}>{ag.login_account_id ? `${ag.name} (${ag.login_account_id})` : ag.name}</option>
                    ))}
                  </datalist>
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Login account ID</label>
                  <div className="input-prefix-wrapper">
                    <span className="input-prefix"><Hash size={16} /></span>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. LOG-VNS-101"
                      value={formData.login_account_id}
                      onChange={e => handleTextChange('login_account_id', e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Shift date <span className="required">*</span></label>
                  <input
                    type="date"
                    className="form-input"
                    value={formData.entry_date}
                    onChange={e => handleTextChange('entry_date', e.target.value)}
                  />
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Hub location</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.hub_location}
                    onChange={e => handleTextChange('hub_location', e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* 2. DELIVERY VOLUME (Parcels delivered only) */}
            <div style={{ background: 'var(--surface-2)', padding: '16px', borderRadius: '5px', border: '1px solid var(--line)', marginBottom: '20px' }}>
              <h4 style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Package size={16} />
                <span>Deliveries</span>
              </h4>

              <div className="form-group" style={{ margin: 0, maxWidth: '280px' }}>
                <label className="form-label">Parcels delivered <span className="required">*</span></label>
                <input
                  type="number"
                  min="0"
                  className="form-input"
                  placeholder="e.g. 45"
                  value={formData.total_delivered}
                  onChange={e => handleNumberChange('total_delivered', e.target.value)}
                />
              </div>
            </div>

            {/* 3. SHIFT COLLECTIONS & CASH HANDOVER (COD Cash App -> Online -> Cash Collected by FE) */}
            <div style={{ background: 'var(--surface-2)', padding: '16px', borderRadius: '5px', border: '1px solid var(--line)', marginBottom: '20px' }}>
              <h4 style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <CreditCard size={16} />
                <span>Collections</span>
              </h4>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
                {/* COD cash (app) */}
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontWeight: 500, color: 'var(--text)' }}>
                    COD cash (app) <span className="required">*</span>
                  </label>
                  <div className="input-prefix-wrapper">
                    <span className="input-prefix">₹</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="form-input"
                      placeholder="0"
                      value={formData.reported_cod_cash}
                      onChange={e => handleNumberChange('reported_cod_cash', e.target.value)}
                    />
                  </div>
                  <small style={{ fontSize: '0.75rem', color: 'var(--text-3)', marginTop: '4px', display: 'block' }}>
                    Expected amount from delivery app
                  </small>
                </div>

                {/* Online UPI received */}
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontWeight: 500, color: 'var(--pos)' }}>
                    Online UPI received
                  </label>
                  <div className="input-prefix-wrapper">
                    <span className="input-prefix" style={{ color: 'var(--pos)' }}>₹</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="form-input"
                      placeholder="0"
                      value={formData.online_received}
                      onChange={e => handleNumberChange('online_received', e.target.value)}
                    />
                  </div>
                  <small style={{ fontSize: '0.75rem', color: 'var(--pos)', marginTop: '4px', display: 'block' }}>
                    UPI / Prepaid QR payments
                  </small>
                </div>

                {/* Cash collected by FE */}
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ color: 'var(--text)', fontWeight: 500 }}>
                    Cash collected by FE <span className="required">*</span>
                  </label>
                  <div className="input-prefix-wrapper">
                    <span className="input-prefix" style={{ color: 'var(--text)', fontWeight: 500 }}>₹</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="form-input"
                      style={{ borderColor: 'var(--line-strong)', backgroundColor: 'var(--surface-2)', fontWeight: 500, color: 'var(--text)' }}
                      placeholder="0"
                      value={formData.cash_collected_fe}
                      onChange={e => handleNumberChange('cash_collected_fe', e.target.value)}
                    />
                  </div>
                  <small style={{ fontSize: '0.75rem', color: 'var(--text)', marginTop: '4px', display: 'block', fontWeight: 500 }}>
                    Physical cash handed over by rider
                  </small>
                </div>
              </div>
            </div>

            {/* 4. SETTLEMENT & RECONCILIATION SUMMARY */}
            <div style={{ background: 'var(--surface)', borderRadius: '5px', border: '1px solid var(--line)', padding: '16px' }}>
              <h4 style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-2)', marginBottom: '12px' }}>
                Settlement
              </h4>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '12px' }}>
                <div style={{ background: 'var(--surface-2)', padding: '12px 12px', borderRadius: '5px', border: '1px solid var(--line)' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-3)' }}>COD app target</div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 500, color: 'var(--text)' }}>{formatINR(reportedCodCash)}</div>
                </div>

                <div style={{ background: 'var(--surface-2)', padding: '12px 12px', borderRadius: '5px', border: '1px solid var(--line)' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--pos)' }}>Online UPI</div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 500, color: 'var(--pos)' }}>{formatINR(onlineReceived)}</div>
                </div>

                <div style={{ background: 'var(--surface-2)', padding: '12px 12px', borderRadius: '5px', border: '1px solid var(--line)' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text)' }}>Cash by FE</div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 500, color: 'var(--text)' }}>{formatINR(cashCollectedByFE)}</div>
                </div>

                <div style={{ background: 'var(--surface-2)', padding: '12px 12px', borderRadius: '5px', border: '1px solid var(--line)' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text)', fontWeight: 500 }}>Total in hand</div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 500, color: 'var(--text)' }}>{formatINR(totalSettled)}</div>
                </div>

                <div style={{ 
                  background: cashVariance < 0 ? 'var(--neg-bg)' : cashVariance > 0 ? 'var(--warn-bg)' : 'var(--pos-bg)',
                  padding: '12px 12px', 
                  borderRadius: '5px', 
                  border: `1px solid ${cashVariance < 0 ? 'var(--neg-line)' : cashVariance > 0 ? 'var(--warn-line)' : 'var(--pos-line)'}`
                }}>
                  <div style={{ 
                    fontSize: '0.75rem', 
                    color: cashVariance < 0 ? 'var(--neg)' : cashVariance > 0 ? 'var(--warn)' : 'var(--pos)',
                    fontWeight: 500
                  }}>
                    Variance ({auditStatus})
                  </div>
                  <div style={{ 
                    fontSize: '1.05rem', 
                    fontWeight: 500, 
                    color: cashVariance < 0 ? 'var(--neg)' : cashVariance > 0 ? 'var(--warn)' : 'var(--pos)'
                  }}>
                    {formatINR(cashVariance)}
                  </div>
                </div>
              </div>
            </div>

            {/* 5. RIDER SALARY PAYOUT */}
            <div style={{
              background: 'var(--surface-2)',
              borderRadius: '5px',
              border: '1px solid var(--line)',
              padding: '16px',
              marginTop: '16px',
            }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '12px',
                marginBottom: '12px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{
                    width: 38,
                    height: 38,
                    borderRadius: '5px',
                    background: formData.salary_paid ? 'var(--pos-bg)' : 'var(--warn-bg)',
                    color: formData.salary_paid ? 'var(--pos)' : 'var(--warn)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: `1px solid ${formData.salary_paid ? 'var(--pos-line)' : 'var(--warn-line)'}`
                  }}>
                    <Wallet size={16} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 500, fontSize: '0.9rem', color: 'var(--text)' }}>
                      Rider salary
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-3)' }}>
                      Rate: <strong>₹18</strong> / parcel • <strong>1%</strong> TDS deduction
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, salary_paid: false }))}
                    style={{
                      padding: '8px 16px',
                      borderRadius: '5px',
                      border: !formData.salary_paid ? '2px solid var(--warn-line)' : '1px solid var(--line-strong)',
                      background: !formData.salary_paid ? 'var(--warn-bg)' : 'var(--surface)',
                      color: !formData.salary_paid ? 'var(--warn)' : 'var(--text-3)',
                      fontWeight: 500,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <Clock size={16} />
                    <span>Unpaid</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, salary_paid: true }))}
                    style={{
                      padding: '8px 16px',
                      borderRadius: '5px',
                      border: formData.salary_paid ? '2px solid var(--accent)' : '1px solid var(--line-strong)',
                      background: formData.salary_paid ? 'var(--pos-bg)' : 'var(--surface)',
                      color: formData.salary_paid ? 'var(--pos)' : 'var(--text-3)',
                      fontWeight: 500,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <CheckCircle2 size={16} />
                    <span>Salary paid</span>
                  </button>
                </div>
              </div>

              {/* Dynamic Calculation Formula Display */}
              <div style={{
                background: 'var(--surface)',
                border: '1px solid var(--line)',
                borderRadius: '5px',
                padding: '12px 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '12px'
              }}>
                <div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-3)', fontWeight: 500, }}>
                    Payout breakdown ({salaryCalc.count} parcels at ₹18)
                  </div>
                  <div style={{ fontSize: '0.9rem', fontWeight: 500, color: 'var(--text)', marginTop: '4px', fontFamily: 'var(--font-mono)' }}>
                    {salaryCalc.count} × ₹18 = {salaryCalc.grossFormatted} − 1% TDS ({salaryCalc.tdsFormatted})
                  </div>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--pos)', fontWeight: 500, }}>
                    Net payable
                  </div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 500, color: 'var(--pos)', fontFamily: 'var(--font-heading)' }}>
                    {salaryCalc.netFormatted}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Modal Footer */}
          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              style={{ marginRight: 'auto' }}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="btn btn-primary btn-lg"
              disabled={saving}
            >
              <Save size={16} />
              <span>{saving ? 'Saving...' : (isEditing ? 'Save changes' : 'Save entry')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
