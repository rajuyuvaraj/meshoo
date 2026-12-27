import React, { useState, useEffect, useMemo } from 'react';
import { RotateCcw, Copy, Check, Save } from 'lucide-react';
import { formatINR } from '../../utils/formatters';
import { Rolling } from '../Common/Engraving';
import { toPaise } from '../../utils/ledger';
import { dataService } from '../../services/dataService';

const DEFAULT_COUNTS = {
  500: '',
  200: '',
  100: '',
  50: '',
  20: '',
  10: '',
  5: '',
  2: '',
  1: '',
  online: '',
  totalCollection: '',
};

const DEFAULT_DENOMINATIONS = [
  { value: 500, type: 'note' },
  { value: 200, type: 'note' },
  { value: 100, type: 'note' },
  { value: 50, type: 'note' },
  { value: 20, type: 'note' },
  { value: 10, type: 'note' },
  { value: 5, type: 'coin' },
  { value: 2, type: 'coin' },
  { value: 1, type: 'coin' },
];

export default function DenominationCalculator() {
  const [hydrated, setHydrated] = useState(false);
  const [saveStatus, setSaveStatus] = useState('idle');
  // Counts state for each denomination, online amount & total collection
  const [counts, setCounts] = useState(() => {
    try {
      return { ...DEFAULT_COUNTS };
    } catch (e) {
      console.warn('Failed to initialize denomination counts', e);
    }
    return { ...DEFAULT_COUNTS };
  });

  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function loadCounts() {
      try {
        const saved = await dataService.getDenominationTally();
        if (mounted && saved) {
          setCounts(prev => ({ ...prev, ...DEFAULT_COUNTS, ...saved }));
        }
      } catch (err) {
        console.warn('Failed to load synced denomination tally', err);
      } finally {
        if (mounted) {
          setHydrated(true);
        }
      }
    }

    loadCounts();

    return () => {
      mounted = false;
    };
  }, []);

  const handleCountChange = (denom, val) => {
    const cleanVal = val === '' ? '' : Math.max(0, parseInt(val, 10) || 0);
    setCounts(prev => ({
      ...prev,
      [denom]: cleanVal,
    }));
  };

  const handleOnlineChange = (val) => {
    const cleanVal = val === '' ? '' : Math.max(0, parseFloat(val) || 0);
    setCounts(prev => ({
      ...prev,
      online: cleanVal,
    }));
  };

  const handleCollectionChange = (val) => {
    const cleanVal = val === '' ? '' : Math.max(0, parseFloat(val) || 0);
    setCounts(prev => ({
      ...prev,
      totalCollection: cleanVal,
    }));
  };

  const handleReset = () => {
    if (window.confirm('Clear all denomination counts and calculations?')) {
      setCounts({ ...DEFAULT_COUNTS });
      setSaveStatus('dirty');
    }
  };

  const handleSave = async () => {
    if (!hydrated) return;
    setSaveStatus('saving');
    try {
      await dataService.saveDenominationTally(counts);
      setSaveStatus('saved');
      window.setTimeout(() => setSaveStatus(current => (current === 'saved' ? 'idle' : current)), 2500);
    } catch (err) {
      console.warn('Failed to save denomination tally', err);
      setSaveStatus('error');
      window.setTimeout(() => setSaveStatus(current => (current === 'error' ? 'idle' : current)), 3000);
    }
  };

  // Live Calculations (Matching Manager Excel Worksheet)
  const calculations = useMemo(() => {
    let totalPhysicalCash = 0;
    let totalNotesCount = 0;
    let totalCoinsCount = 0;

    const rowDetails = DEFAULT_DENOMINATIONS.map(d => {
      const count = Number(counts[d.value]) || 0;
      const amount = count * d.value;
      totalPhysicalCash += amount;
      if (d.type === 'note') totalNotesCount += count;
      else totalCoinsCount += count;

      return {
        ...d,
        count,
        amount,
      };
    });

    const onlineAmount = Number(counts.online) || 0;
    const totalCash = toPaise(totalPhysicalCash + onlineAmount); // Physical Notes + Online UPI
    const totalCollection = Number(counts.totalCollection) || 0;
    
    // Difference / Pending: Total Cash vs Total Collection
    const pendingDifference = totalCollection > 0 ? toPaise(totalCash - totalCollection) : 0;

    return {
      rowDetails,
      totalPhysicalCash,
      totalNotesCount,
      totalCoinsCount,
      onlineAmount,
      totalCash,
      totalCollection,
      pendingDifference,
    };
  }, [counts]);

  const handleCopySummary = () => {
    let summary = `*UT8 HUB cash tally*\n`;
    summary += `Date: ${new Date().toLocaleDateString('en-IN')}\n\n`;
    calculations.rowDetails.forEach(r => {
      if (r.count > 0) {
        summary += `₹${r.value} x ${r.count} = ₹${r.amount.toLocaleString('en-IN')}\n`;
      }
    });
    summary += `------------------------------\n`;
    summary += `Notes and coins: ₹${calculations.totalPhysicalCash.toLocaleString('en-IN')} (${calculations.totalNotesCount} notes)\n`;
    if (calculations.onlineAmount > 0) {
      summary += `Online: ₹${calculations.onlineAmount.toLocaleString('en-IN')}\n`;
    }
    summary += `Total cash and online: ₹${calculations.totalCash.toLocaleString('en-IN')}\n`;
    if (calculations.totalCollection > 0) {
      summary += `Expected collection: ₹${calculations.totalCollection.toLocaleString('en-IN')}\n`;
      summary += `Difference: ${calculations.pendingDifference >= 0 ? '+' : ''}₹${calculations.pendingDifference.toLocaleString('en-IN')}\n`;
    }

    navigator.clipboard.writeText(summary);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const piecesPerSlip = Math.max(1, Math.ceil(Math.max(...calculations.rowDetails.map(row => row.count)) / 20));
  const hasTarget = Boolean(counts.totalCollection);
  const difference = calculations.pendingDifference;
  const diffTone = !hasTarget ? '' : difference < 0 ? 'negative' : difference > 0 ? 'surplus' : 'positive';
  const diffLabel = !hasTarget
    ? 'Enter the expected collection to compare'
    : difference === 0 ? 'Exact match' : difference > 0 ? 'Surplus cash' : 'Shortage, still pending';
  const saveLabel = { saving: 'Saving', saved: 'Saved', error: 'Save failed' }[saveStatus] || 'Save';

  return (
    <section className="panel tally">
      <div className="tally-head">
        <div>
          <h2 className="panel-title">Cash tally</h2>
          <p className="panel-sub">Count notes and coins, add online payments and compare. Click a box and scroll to change its number. Save to see it on your other devices.</p>
        </div>
        <div className="section-actions">
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleReset} title="Clear all counts">
            <RotateCcw size={16} strokeWidth={1.5} />
            <span>Clear</span>
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopySummary} title="Copy the tally as text">
            {copied ? <Check size={16} strokeWidth={1.5} /> : <Copy size={16} strokeWidth={1.5} />}
            <span>{copied ? 'Copied' : 'Copy summary'}</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleSave}
            disabled={!hydrated || saveStatus === 'saving'}
            title="Save the tally to all your devices"
          >
            {saveStatus === 'saved' ? <Check size={16} strokeWidth={1.5} /> : <Save size={16} strokeWidth={1.5} />}
            <span>{saveLabel}</span>
          </button>
        </div>
      </div>

      <div className="tally-layout">
        <table className="tally-table">
          <thead>
            <tr>
              <th scope="col">Denomination</th>
              <th scope="col">Count</th>
              <th scope="col">Amount</th>
            </tr>
          </thead>
          <tbody>
            {calculations.rowDetails.map(row => (
              <tr key={row.value}>
                <th scope="row">
                  <span className="denom">
                    <span className={`money ${row.type} v${row.value}`} aria-hidden="true">{row.value}</span>
                    <span>₹{row.value} {row.type}</span>
                  </span>
                </th>
                <td>
                  <input
                    type="number"
                    min="0"
                    inputMode="numeric"
                    placeholder="0"
                    aria-label={`Number of ₹${row.value} ${row.type}s`}
                    className="tally-input"
                    value={counts[row.value] ?? ''}
                    onChange={e => handleCountChange(row.value, e.target.value)}
                  />
                </td>
                <td className={row.amount > 0 ? '' : 'is-zero'}>{formatINR(row.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="tally-summary">
          <div className="piles" aria-hidden="true">
            {calculations.rowDetails.map(row => (
              <div key={row.value} className="pile">
                <div className="pile-slips">
                  {Array.from({ length: Math.ceil(row.count / piecesPerSlip) }, (_, i) => (
                    <span key={i} className={`money slip ${row.type} v${row.value}`} style={{ animationDelay: `${i * 25}ms` }} />
                  ))}
                </div>
                <span className="pile-label">{row.value}</span>
              </div>
            ))}
          </div>
          {piecesPerSlip > 1 && <p className="panel-sub">Each strip in the piles is up to {piecesPerSlip} pieces</p>}
          <div className="tally-line">
            <span>Notes and coins<span className="panel-sub">{calculations.totalNotesCount} notes, {calculations.totalCoinsCount} coins</span></span>
            <span>{formatINR(calculations.totalPhysicalCash)}</span>
          </div>
          <label className="tally-line">
            <span>Online<span className="panel-sub">UPI and SpiceMoney</span></span>
            <span className="rupee-field">
              <input
                type="number"
                min="0"
                step="any"
                placeholder="0"
                className="tally-input"
                value={counts.online ?? ''}
                onChange={e => handleOnlineChange(e.target.value)}
              />
            </span>
          </label>
          <div className="tally-total">
            <span>Total cash and online</span>
            <span className="tally-total-value"><Rolling>{formatINR(calculations.totalCash)}</Rolling></span>
          </div>
          <label className="tally-line">
            <span>Expected collection</span>
            <span className="rupee-field">
              <input
                type="number"
                min="0"
                step="any"
                placeholder="0"
                className="tally-input"
                value={counts.totalCollection ?? ''}
                onChange={e => handleCollectionChange(e.target.value)}
              />
            </span>
          </label>
          <div className="tally-line" aria-live="polite">
            <span>Difference<span className="panel-sub">{diffLabel}</span></span>
            <span className={`tally-diff ${diffTone}`}>{hasTarget && difference > 0 ? '+' : ''}{formatINR(difference)}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
