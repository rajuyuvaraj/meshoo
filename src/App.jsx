import { flushSync } from 'react-dom';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import Header from './components/Header';
import LoginScreen from './components/Auth/LoginScreen';
import CalendarView from './components/Calendar/CalendarView';
import DateDetailModal from './components/Calendar/DateDetailModal';
import EntryWizardModal from './components/EntryWizard/EntryWizardModal';
import RecordDepositModal from './components/Remittance/RecordDepositModal';
import BulkUploadModal from './components/Common/BulkUploadModal';
import { dataService } from './services/dataService';
import { isSupabaseConfigured } from './services/supabaseClient';
import { HUB_CONFIG } from './config/hubSettings';
import { CheckCircle2, AlertCircle, Database, X } from 'lucide-react';
import { Lorry, Rolling } from './components/Common/Engraving';
import { prefersReducedMotion } from './utils/motion';
import { todayStr, toPaise, getVaultBalanceOn } from './utils/ledger';

function buildBalanceSnapshot(dailyEntries = [], remittanceEntries = []) {
  const totalSettled = toPaise(dailyEntries.reduce((sum, entry) => sum + (Number(entry.total_settled) || 0), 0));
  const totalDeposited = toPaise(remittanceEntries.reduce((sum, entry) => sum + (Number(entry.cash_deposited) || 0), 0));
  const netInHand = toPaise(totalSettled - totalDeposited);

  return {
    totalSettled,
    totalDeposited,
    netInHand,
    amountDue: Math.abs(netInHand),
    statusLabel: netInHand === 0 ? 'Fully settled' : netInHand > 0 ? 'Amount due' : 'Over deposited',
  };
}

export default function App() {
  // Theme state ('light' | 'dark')
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('app_theme') || 'light';
    } catch {
      return 'light';
    }
  });

  // Browsers change a focused number box on scroll. Wanted in the cash tally, but in the
  // entry and deposit forms it would silently alter an amount
  useEffect(() => {
    const leaveNumberBox = () => {
      const box = document.activeElement;
      if (box?.type === 'number' && !box.classList.contains('tally-input')) box.blur();
    };
    window.addEventListener('wheel', leaveNumberBox, { capture: true, passive: true });
    return () => window.removeEventListener('wheel', leaveNumberBox, { capture: true });
  }, []);

  // Sync theme with DOM and localStorage
  useEffect(() => {
    try {
      localStorage.setItem('app_theme', theme);
    } catch (e) {}
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.setAttribute('data-theme', 'light');
    }
  }, [theme]);

  const handleToggleTheme = (e) => {
    const toggle = () => setTheme(prev => (prev === 'dark' ? 'light' : 'dark'));
    if (!document.startViewTransition || prefersReducedMotion()) {
      toggle();
      return;
    }
    // The new theme sweeps out from the switch
    const box = e.currentTarget.getBoundingClientRect();
    document.documentElement.style.setProperty('--sweep-x', `${box.left + box.width / 2}px`);
    document.documentElement.style.setProperty('--sweep-y', `${box.top + box.height / 2}px`);
    document.startViewTransition(() => flushSync(toggle));
  };

  // Authentication state
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Data Store state
  const [knownAgents, setKnownAgents] = useState([]);
  const [dailyEntries, setDailyEntries] = useState([]);
  const [remittanceEntries, setRemittanceEntries] = useState([]);
  const [dataLoaded, setDataLoaded] = useState(false); // false until one full load succeeds
  const [loadFailed, setLoadFailed] = useState(false);

  // Modal / Interaction states
  const [selectedDateDetail, setSelectedDateDetail] = useState(null);
  const [entryModalState, setEntryModalState] = useState({
    isOpen: false,
    date: todayStr(),
    entryToEdit: null,
  });

  const [depositModalState, setDepositModalState] = useState({
    isOpen: false,
    date: todayStr(),
    depositToEdit: null,
  });

  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [postLoginBalanceOpen, setPostLoginBalanceOpen] = useState(false);
  const [postLoginBalance, setPostLoginBalance] = useState(null);
  const skipNextAutoLoadRef = useRef(false);

  // Toast notifications
  const [toasts, setToasts] = useState([]);

  const addToast = (message, type = 'success') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, type === 'error' ? 10000 : 4000);
  };

  // 1. Initial auth check
  useEffect(() => {
    async function checkAuth() {
      try {
        const currentUser = await dataService.getCurrentUser();
        setUser(currentUser);
      } catch (err) {
        console.error('Auth error:', err);
      } finally {
        setAuthLoading(false);
      }
    }
    checkAuth();
  }, []);

  // 2. Fetch all required data
  const loadData = useCallback(async () => {
    setLoadFailed(false);
    try {
      const [fetchedKnownAgents, fetchedEntries, fetchedRemittances] = await Promise.all([
        dataService.getKnownAgents(),
        dataService.getDailyEntries(),
        dataService.getRemittanceEntries(),
      ]);
      setKnownAgents(fetchedKnownAgents);
      setDailyEntries(fetchedEntries);
      setRemittanceEntries(fetchedRemittances);
      setDataLoaded(true);
      return { fetchedEntries, fetchedRemittances };
    } catch (err) {
      console.error('Failed to load hub data:', err);
      setLoadFailed(true);
      addToast('Could not load the latest data', 'error');
      return null;
    }
  }, []);

  useEffect(() => {
    if (user) {
      if (skipNextAutoLoadRef.current) {
        skipNextAutoLoadRef.current = false;
        return;
      }
      loadData();
    }
  }, [user, loadData]);

  // Auth actions
  const handleLogin = async (email, password) => {
    const loggedInUser = await dataService.login(email, password);
    skipNextAutoLoadRef.current = true;
    setUser(loggedInUser);

    const loaded = await loadData();
    if (loaded) {
      setPostLoginBalance(buildBalanceSnapshot(loaded.fetchedEntries, loaded.fetchedRemittances));
      setPostLoginBalanceOpen(true);
    }

    addToast(`Welcome, ${loggedInUser.name || 'Hub Manager'}`);

    // Verify the user has data access (must be in allowed_managers table)
    try {
      const authCheck = await dataService.checkAuthorization();
      if (!authCheck.authorized && !authCheck.isDemo) {
        console.error('⚠️ Data sync blocked by RLS. Fix:\n' + (authCheck.fixSQL || authCheck.message));
        addToast(authCheck.message, 'error');
      }
    } catch (e) {
      console.warn('Authorization check error:', e);
    }
  };

  const handleEnterDemoMode = async () => {
    const demoUser = await dataService.enterDemoMode();
    setUser(demoUser);
    addToast('Demo mode on');
  };

  const handleLogout = async () => {
    await dataService.logout();
    setUser(null);
    setDailyEntries([]);
    setRemittanceEntries([]);
    setDataLoaded(false);
    setLoadFailed(false);
    setPostLoginBalanceOpen(false);
    setPostLoginBalance(null);
    addToast(`Signed out of ${HUB_CONFIG.HUB_NAME}`);
  };

  // Rider Shift Entry Modal actions
  const handleOpenEntryModal = (date, entryToEdit = null) => {
    setEntryModalState({
      isOpen: true,
      date: date || todayStr(),
      entryToEdit,
    });
  };

  const handleCloseEntryModal = () => {
    setEntryModalState({ isOpen: false, date: null, entryToEdit: null });
  };

  const handleSaveDailyEntry = async (entryData) => {
    const isEdit = Boolean(entryData.id);
    const saved = await dataService.saveDailyEntry(entryData);
    if (saved) {
      setDailyEntries(prev => {
        const idx = prev.findIndex(e => e.id === saved.id || (e.agent_name === saved.agent_name && e.entry_date === saved.entry_date));
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = { ...updated[idx], ...saved };
          return updated;
        }
        return [saved, ...prev];
      });
    }
    await loadData();
    addToast(isEdit ? `Shift entry for ${entryData.agent_name} updated` : `Shift entry for ${entryData.agent_name} saved`);
  };

  const handleDeleteDailyEntry = async (entryId, agentName = null, entryDate = null) => {
    // Immediate optimistic update
    setDailyEntries(prev => prev.filter(e => {
      if (entryId) return e.id !== entryId;
      if (agentName && entryDate && e.agent_name === agentName && e.entry_date === entryDate) return false;
      return true;
    }));

    try {
      await dataService.deleteDailyEntry(entryId, agentName, entryDate);
      await loadData();
      addToast('Entry removed from shift records');
    } catch (err) {
      console.error('Failed to delete shift entry:', err);
      await loadData();
      addToast('Failed to delete entry', 'error');
    }
  };

  const handleToggleSalary = async (entry) => {
    const updatedStatus = !entry.salary_paid;
    // Immediate state update
    setDailyEntries(prev => prev.map(e => e.id === entry.id || (e.agent_name === entry.agent_name && e.entry_date === entry.entry_date) ? { ...e, salary_paid: updatedStatus } : e));
    await dataService.saveDailyEntry({
      ...entry,
      salary_paid: updatedStatus,
    });
    await loadData();
    addToast(`${entry.agent_name} salary marked as ${updatedStatus ? 'Paid' : 'Unpaid'}`);
  };

  // Bank Deposit Modal actions
  const handleOpenDepositModal = (tabOrDate = 'deposits', depositToEdit = null) => {
    const isTab = tabOrDate === 'deposits' || tabOrDate === 'collections';
    setDepositModalState({
      isOpen: true,
      tab: isTab ? tabOrDate : 'deposits',
      date: !isTab && tabOrDate ? tabOrDate : todayStr(),
      depositToEdit,
    });
  };

  const handleCloseDepositModal = () => {
    setDepositModalState({ isOpen: false, tab: 'deposits', date: null, depositToEdit: null });
  };

  const handleSaveDeposit = async (depositData) => {
    await dataService.saveRemittanceEntry(depositData);
    await loadData();
    addToast(`Bank deposit of ₹${depositData.cash_deposited.toLocaleString('en-IN')} recorded`);
  };

  const handleDeleteDeposit = async (idOrDate, entryDate = null) => {
    // Immediate optimistic update
    setRemittanceEntries(prev => prev.filter(r => {
      if (idOrDate) return r.id !== idOrDate && r.entry_date !== idOrDate;
      if (entryDate && r.entry_date === entryDate) return false;
      return true;
    }));

    try {
      await dataService.deleteRemittanceEntry(idOrDate, entryDate);
      await loadData();
      addToast('Deposit record deleted');
    } catch (err) {
      console.error('Failed to delete deposit record:', err);
      await loadData();
      addToast('Failed to delete deposit record', 'error');
    }
  };

  // Bulk Import
  const handleBulkImport = async (entriesList) => {
    const imported = await dataService.bulkImportDailyEntries(entriesList);
    await loadData();
    addToast(`Successfully imported ${imported.length} shift entries`);
  };

  if (authLoading) {
    return (
      <div className="loading" role="status"><Lorry />Loading UT8 HUB</div>
    );
  }

  if (!user) {
    return (
      <LoginScreen 
        onLoginSuccess={handleLogin} 
        onEnterDemoMode={handleEnterDemoMode}
      />
    );
  }

  const activeDateEntries = selectedDateDetail 
    ? dailyEntries.filter(e => e.entry_date === selectedDateDetail)
    : [];

  const activeDateDeposits = selectedDateDetail
    ? remittanceEntries.filter(r => r.entry_date === selectedDateDetail)
    : [];

  const isDemoActive = Boolean(user?.isDemo || !isSupabaseConfigured);

  return (
    <div className="app-container" style={{ paddingBottom: '24px' }}>
      {/* Explicit Offline Demo Mode Banner (Issue #1 requirement) */}
      {isDemoActive && (
        <div className="demo-banner">
          <Database size={16} strokeWidth={1.5} />
          <span>Demo mode: sample data, saved only in this browser</span>
        </div>
      )}

      {/* Executive Header with Dark Mode Toggle */}
      <Header
        user={user}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onLogout={handleLogout}
      />

      {/* Main Unified Hub Dashboard */}
      <main className="main-content">
        {loadFailed && (
          <div className="load-error" role="alert">
            <span>{dataLoaded ? 'Could not refresh. These figures may be out of date.' : 'Could not load your records, so no balance is shown.'}</span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={loadData}>Try again</button>
          </div>
        )}
        {!dataLoaded && !loadFailed && <div className="loading inline" role="status"><Lorry />Loading your records</div>}
        {dataLoaded && <CalendarView
          dailyEntries={dailyEntries}
          remittanceEntries={remittanceEntries}
          currentDate={selectedDateDetail}
          onSelectDate={dateStr => setSelectedDateDetail(dateStr)}
          onOpenWizard={dateStr => handleOpenEntryModal(dateStr)}
          onOpenDepositModal={dateStr => handleOpenDepositModal(dateStr)}
          onDeleteDailyEntry={handleDeleteDailyEntry}
          onDeleteDeposit={handleDeleteDeposit}
          introReady={!postLoginBalanceOpen}
        />}
      </main>

      {/* Date Detail Modal */}
      {selectedDateDetail && (
        <DateDetailModal
          dateStr={selectedDateDetail}
          entries={activeDateEntries}
          deposits={activeDateDeposits}
          vaultBalance={getVaultBalanceOn(dailyEntries, remittanceEntries, selectedDateDetail)}
          onClose={() => setSelectedDateDetail(null)}
          onAddAgentEntry={dateStr => {
            handleOpenEntryModal(dateStr);
          }}
          onEditEntry={entry => {
            handleOpenEntryModal(entry.entry_date, entry);
          }}
          onDeleteEntry={handleDeleteDailyEntry}
          onOpenDepositModal={dateStr => handleOpenDepositModal(dateStr)}
          onDeleteDeposit={handleDeleteDeposit}
          onToggleSalary={handleToggleSalary}
        />
      )}

      {/* Single-Flow Shift Entry & Edit Modal */}
      {entryModalState.isOpen && (
        <EntryWizardModal
          initialDate={entryModalState.date}
          entryToEdit={entryModalState.entryToEdit}
          knownAgents={knownAgents}
          onClose={handleCloseEntryModal}
          onSave={handleSaveDailyEntry}
        />
      )}

      {/* Bank Deposit Modal */}
      {depositModalState.isOpen && (
        <RecordDepositModal
          initialTab={depositModalState.tab || 'deposits'}
          initialDate={depositModalState.date}
          depositToEdit={depositModalState.depositToEdit}
          dailyEntries={dailyEntries}
          remittanceEntries={remittanceEntries}
          onClose={handleCloseDepositModal}
          onSave={handleSaveDeposit}
          onDeleteDeposit={handleDeleteDeposit}
        />
      )}

      {/* Bulk Upload CSV Modal */}
      {showBulkUpload && (
        <BulkUploadModal
          onClose={() => setShowBulkUpload(false)}
          onImportSuccess={handleBulkImport}
        />
      )}

      {/* Toast Notifications */}
      <div className="toast-container">
        {toasts.map(toast => (
          <div key={toast.id} className={`toast ${toast.type}`}>
            {toast.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
            <span>{toast.message}</span>
          </div>
        ))}
      </div>

      {postLoginBalanceOpen && postLoginBalance && (
        <div className="modal-overlay" onClick={() => setPostLoginBalanceOpen(false)} style={{ zIndex: 80 }}>
          <div className="modal-card" onClick={e => e.stopPropagation()} style={{ maxWidth: '560px', width: 'calc(100% - 32px)' }}>
            <div className="modal-header" style={{ background: 'var(--surface)' }}>
              <div>
                <h3 className="modal-title">Balance in hand</h3>
                <p style={{ margin: '8px 0 0', fontSize: '0.82rem', color: 'var(--text-3)' }}>
                  Net in hand is shown after every login so the on-duty manager can settle it immediately.
                </p>
              </div>
              <button type="button" className="btn-icon" onClick={() => setPostLoginBalanceOpen(false)} aria-label="Close"><X size={16} strokeWidth={1.5} />
              </button>
            </div>

            <div className="modal-body" style={{ padding: '24px' }}>
              <div style={{ display: 'grid', gap: '16px' }}>
                <div style={{ padding: '16px', borderRadius: '5px', background: 'var(--surface-2)', border: '1px solid var(--line)' }}>
                  <div style={{ fontSize: '0.82rem', fontWeight: 500, color: 'var(--text)' }}>
                    Net in hand
                  </div>
                  <div style={{ fontFamily: 'var(--font-heading)', fontSize: '3rem', lineHeight: 1.2, color: 'var(--text)' }}>
                    <Rolling>{`₹${Math.abs(postLoginBalance.netInHand).toLocaleString('en-IN')}`}</Rolling>
                  </div>
                  <div style={{ fontSize: '0.9rem', color: 'var(--text)', marginTop: '8px', fontWeight: 500 }}>
                    {postLoginBalance.statusLabel === 'Fully settled'
                      ? 'All collections are fully settled'
                      : postLoginBalance.netInHand > 0
                        ? 'Please settle this amount'
                        : 'More has been deposited than collected'}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '12px' }}>
                  <div style={{ padding: '16px', borderRadius: '5px', background: 'var(--surface-2)', border: '1px solid var(--line)' }}>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-3)', fontWeight: 500 }}>Total collections</div>
                    <div style={{ fontSize: '1.1rem', fontWeight: 500, color: 'var(--text)', marginTop: '8px' }}>
                      ₹{postLoginBalance.totalSettled.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div style={{ padding: '16px', borderRadius: '5px', background: 'var(--surface-2)', border: '1px solid var(--line)' }}>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-3)', fontWeight: 500 }}>Bank deposited</div>
                    <div style={{ fontSize: '1.1rem', fontWeight: 500, color: 'var(--text)', marginTop: '8px' }}>
                      ₹{postLoginBalance.totalDeposited.toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>

                <div style={{ padding: '16px 16px', borderRadius: '5px', background: 'var(--warn-bg)', border: '1px solid var(--warn-line)', color: 'var(--warn)', fontWeight: 500 }}>
                  {postLoginBalance.netInHand >= 0
                    ? `OG Vaibhav pay ₹${postLoginBalance.amountDue.toLocaleString('en-IN')}`
                    : `Over deposited by: ₹${postLoginBalance.amountDue.toLocaleString('en-IN')}`}
                </div>
              </div>
            </div>

            <div className="modal-footer" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-primary" onClick={() => setPostLoginBalanceOpen(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
