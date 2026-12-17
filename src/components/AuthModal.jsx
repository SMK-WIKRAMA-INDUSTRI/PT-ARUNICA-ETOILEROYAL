import { useEffect, useState } from 'react';
import { useAuth } from '../lib/auth.jsx';
import { useI18n } from '../i18n.jsx';
import Dialog from './Dialog.jsx';

function friendlyError(message, t) {
  const raw = String(message || '');
  if (raw === 'authUnavailable') return t('authUnavailable');
  if (/invalid login credentials/i.test(raw)) return t('authInvalid');
  if (/email not confirmed/i.test(raw)) return t('authConfirm');
  if (/already registered|already exists/i.test(raw)) return t('authExists');
  if (/password/i.test(raw) && /short|weak/i.test(raw)) return t('authWeakPassword');
  return raw || t('authGeneric');
}

export default function AuthModal({ open, onClose, reason = '', onAuthenticated }) {
  const { t, lang } = useI18n();
  const isId = lang === 'ID';
  const { signIn, signUp, signInQuickSupabase, canUseEmailAuth } = useAuth();
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) { setError(''); setInfo(''); setShowPassword(false); }
  }, [open, mode]);

  const finish = () => {
    onAuthenticated?.();
    onClose();
  };

  const enterQuickSupabase = async () => {
    setError('');
    setInfo('');
    setBusy(true);
    try {
      await signInQuickSupabase();
      finish();
    } catch (err) {
      setError(friendlyError(err?.message, t));
    } finally {
      setBusy(false);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setInfo('');
    if (!email.trim() || !password || (mode === 'signup' && !fullName.trim())) {
      setError(t('authFillRequired'));
      return;
    }
    setBusy(true);
    try {
      if (mode === 'signup') {
        const data = await signUp(email, password, fullName);
        if (!data?.session) { setInfo(t('checkYourEmail')); return; }
      } else {
        await signIn(email, password);
      }
      finish();
    } catch (err) {
      setError(friendlyError(err?.message, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} titleId="auth-title" className="auth-dialog">
      <p className="hero-eyebrow">{t('account')}</p>
      <h2 id="auth-title" className="dialog-title">{reason === 'booking' ? t('signInToBook') : t('authTitle')}</h2>
      <p className="modal-copy">{reason === 'booking' ? t('authRequiredBookingBody') : t('authSubtitle')}</p>

      {canUseEmailAuth && (
        <>
          <div className="auth-tabs" role="tablist" aria-label={t('account')}>
            <button type="button" role="tab" aria-selected={mode === 'signin'} className={mode === 'signin' ? 'is-active' : ''} onClick={() => setMode('signin')}>{t('signInTab')}</button>
            <button type="button" role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'is-active' : ''} onClick={() => setMode('signup')}>{t('signUpTab')}</button>
          </div>

          <form className="auth-form" onSubmit={submit}>
            {mode === 'signup' && (
              <div className="field">
                <label htmlFor="auth-name">{t('fullName')}</label>
                <input id="auth-name" autoComplete="name" value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder={t('yourName')} />
              </div>
            )}
            <div className="field">
              <label htmlFor="auth-email">{t('email')}</label>
              <input id="auth-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="email@example.com" />
            </div>
            <div className="field">
              <label htmlFor="auth-password">{t('password')}</label>
              <div className="password-wrap">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? (isId ? 'Sembunyikan kata sandi' : 'Hide password') : (isId ? 'Lihat kata sandi' : 'Show password')}
                  aria-pressed={showPassword}
                >
                  {showPassword ? (
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>
            {error && <p className="form-error" role="alert">{error}</p>}
            {info && <p className="notice" role="status">{info}</p>}
            <button type="submit" className="btn btn-primary btn-wide" disabled={busy}>
              {busy ? t('processing') : mode === 'signup' ? t('createAccount') : t('signIn')}
            </button>
          </form>
          <div className="auth-divider"><span>{t('or')}</span></div>
        </>
      )}

      {canUseEmailAuth && (
        <div className="demo-accounts">
          <p className="label">{t('demoAccounts')}</p>
          <button type="button" className="demo-account" onClick={enterQuickSupabase} disabled={busy}>
            <span className="demo-avatar">✦</span>
            <span>
              <b>{isId ? 'Masuk Otomatis (Supabase)' : 'Auto Sign In (Supabase)'}</b>
              <small>{isId ? 'Terhubung langsung ke akun Member Supabase' : 'Connected directly to Supabase Member account'}</small>
            </span>
            <span aria-hidden="true">→</span>
          </button>
          <p className="meta">
            {isId
              ? 'Untuk akses Admin lintas laptop, masuk dengan email & password akun Admin Supabase Anda di atas.'
              : 'For cross-device Admin access, sign in with your Supabase Admin email & password above.'}
          </p>
        </div>
      )}

      <button type="button" className="btn btn-quiet btn-wide" onClick={onClose}>{t('continueAsGuest')}</button>
      <p className="meta">{t('guestCheckoutNote')}</p>
    </Dialog>
  );
}
