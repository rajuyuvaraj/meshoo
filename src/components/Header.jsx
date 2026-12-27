import React from 'react';
import { Truck, LogOut, Moon, Sun } from 'lucide-react';

export default function Header({ user, onLogout, theme = 'light', onToggleTheme }) {
  const managerName = user?.name || user?.username || 'Manager';
  const isDark = theme === 'dark';
  const themeLabel = isDark ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <header className="hub-header">
      <div className="header-inner">
        <div className="brand-section">
          <Truck className="brand-mark" size={20} strokeWidth={1.75} />
          <h1>UT8 HUB</h1>
          <span className="hub-tag">UT8-01</span>
        </div>

        <div className="header-actions">
          <span className="manager-name" title={`Signed in as ${managerName}`}>{managerName}</span>
          <button type="button" className="btn-icon" onClick={onToggleTheme} title={themeLabel} aria-label={themeLabel}>
            {isDark ? <Sun size={18} strokeWidth={1.5} /> : <Moon size={18} strokeWidth={1.5} />}
          </button>
          <button type="button" className="btn-icon" onClick={onLogout} title="Sign out" aria-label="Sign out">
            <LogOut size={18} strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </header>
  );
}
