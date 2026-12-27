import React, { useState } from 'react';
import { Lock, Mail, ArrowRight, AlertCircle, Eye, EyeOff, ShieldCheck, Database, Play } from 'lucide-react';
import { Lorry, Rosette } from '../Common/Engraving';
import { isSupabaseConfigured } from '../../services/supabaseClient';

export default function LoginScreen({ onLoginSuccess, onEnterDemoMode }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await onLoginSuccess(email, password);
    } catch (err) {
      setError(err.message || 'Authentication failed. Please check your email and password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-wrap">
      <Rosette />
      <Rosette />
      <div>
        <h1 className="login-title">UT8 HUB</h1>
        <p className="login-subtitle">Rider collections and bank deposits</p>
        <div className="login-lorry"><Lorry /></div>
      </div>

      <div className="login-card">
        {/* If Supabase is not configured, show prominent Demo Mode Notice (Issue #1) */}
        {!isSupabaseConfigured ? (
          <div style={{
            background: 'var(--warn-bg)',
            border: '1px solid var(--warn-line)',
            color: 'var(--warn)',
            padding: '16px',
            borderRadius: '5px',
            marginBottom: '20px',
            textAlign: 'center'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontWeight: 500, fontSize: '0.95rem', marginBottom: '8px' }}>
              <Database size={18} />
              <span>Demo mode</span>
            </div>
            <p style={{ fontSize: '0.82rem', color: 'var(--warn)', lineHeight: 1.4, margin: '0 0 16px 0' }}>
              No remote database connection configured. Real login is disabled. You can explore full features using local browser storage.
            </p>

            <button
              type="button"
              className="btn btn-primary btn-block btn-lg"
              onClick={onEnterDemoMode}
              style={{
                fontWeight: 500
              }}
            >
              <Play size={18} />
              <span>Enter demo mode</span>
            </button>
          </div>
        ) : (
          <>
            {error && (
              <div role="alert" className="login-error" style={{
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
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Manager Email</label>
                <div className="input-prefix-wrapper">
                  <span className="input-prefix"><Mail size={16} /></span>
                  <input
                    type="email"
                    className="form-input"
                    required
                    autoComplete="email"
                    placeholder="manager@ut8hub.in"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Secure Password</label>
                <div className="input-prefix-wrapper" style={{ position: 'relative' }}>
                  <span className="input-prefix"><Lock size={16} /></span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    className="form-input"
                    required
                    autoComplete="current-password"
                    placeholder="Enter Password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    style={{ paddingRight: '40px' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    style={{
                      position: 'absolute',
                      right: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--text-3)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: 2
                    }}
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-block btn-lg"
                style={{ marginTop: '12px' }}
                disabled={loading}
              >
                {loading ? 'Signing in' : (
                  <>
                    <span>Sign in</span>
                    <ArrowRight size={18} />
                  </>
                )}
              </button>
            </form>
          </>
        )}

        <div style={{ marginTop: '24px', paddingTop: '16px', borderTop: '1px solid var(--line)', textAlign: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontSize: '0.76rem', color: 'var(--text-3)' }}>
            <ShieldCheck size={14} color="var(--pos)" />
            <span>Protected by row-level security</span>
          </div>
          {isSupabaseConfigured && (
            <p style={{ fontSize: '0.75rem', color: 'var(--pos)', marginTop: '4px' }}>
              Connected to Supabase
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
