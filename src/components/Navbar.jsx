import { Moon, ShoppingBag, Sun } from 'lucide-react';
import { CURRENCY_OPTIONS, LANGUAGES, useI18n } from '../i18n.jsx';
import { navigate } from '../lib/router.js';

export default function Navbar({
  restaurant,
  navItems,
  activeSection,
  theme,
  toggleTheme,
  cartCount,
  openCart,
  onOpenChat,
  user,
  isAdmin,
  openAuth,
  doSignOut,
  navOpen,
  setNavOpen
}) {
  const { lang, setLang, currency, setCurrency, t } = useI18n();

  const languageControls = (className) => (
    <div className={`lang-currency-controls ${className}`} role="group" aria-label={`${t('language')} / ${t('currency')}`}>
      {LANGUAGES.map((l) => (
        <button
          key={l.code}
          type="button"
          className={`lc-btn ${lang === l.code ? 'is-active' : ''}`}
          aria-label={`${t('language')}: ${l.label}`}
          aria-pressed={lang === l.code}
          title={l.label}
          onClick={() => setLang(l.code)}
        >
          {l.short}
        </button>
      ))}
      <span className="lc-divider" aria-hidden="true" />
      {CURRENCY_OPTIONS.map((c) => (
        <button
          key={c.code}
          type="button"
          className={`lc-btn ${currency === c.code ? 'is-active' : ''}`}
          aria-label={`${t('currency')}: ${c.label}`}
          aria-pressed={currency === c.code}
          title={c.label}
          onClick={() => setCurrency(c.code)}
        >
          {c.short}
        </button>
      ))}
    </div>
  );

  return (
    <header className="site-header">
      <div className="container header-inner">
        <a href="#table" className="brand" aria-label={`${restaurant.name}, Luxembourg City`}>
          <span className="brand-name">{restaurant.name}</span>
          <span className="brand-place">Luxembourg City</span>
        </a>

        <nav aria-label="Primary" className="nav-desktop">
          {navItems.map((n) => (
            <a key={n.id} href={`#${n.id}`} aria-current={activeSection === n.id ? 'location' : undefined}>
              {n.label}
            </a>
          ))}
        </nav>

        <div className="header-actions">
          {languageControls('hide-sm')}
          <button
            type="button"
            className="btn btn-quiet btn-sm btn-icon-label hide-sm"
            onClick={toggleTheme}
            aria-pressed={theme === 'dark'}
            aria-label={theme === 'dark' ? t('lightTheme') : t('darkTheme')}
          >
            {theme === 'dark' ? <Sun size={13} aria-hidden="true" /> : <Moon size={13} aria-hidden="true" />}
            <span>{theme === 'dark' ? t('light') : t('dark')}</span>
          </button>
          <button type="button" className="btn btn-quiet btn-sm hide-sm" onClick={onOpenChat}>
            {t('concierge')}
          </button>
          <button type="button" className="cart-button" onClick={openCart} aria-label={`${t('cartTitle')} (${cartCount})`}>
            <ShoppingBag size={15} aria-hidden="true" />
            <span>{t('cartTitle')}</span>
            {cartCount > 0 && <span className="cart-badge">{cartCount}</span>}
          </button>
          {user ? (
            <>
              <span className="account-chip hide-sm" title={`${t('signedInAs')} ${user.email}`}>
                <span className="account-avatar" aria-hidden="true">{(user.full_name || user.email || 'E').charAt(0).toUpperCase()}</span>
                <span>{isAdmin ? t('roleAdmin') : t('roleMember')}</span>
              </span>
              {isAdmin && (
                <button type="button" className="btn btn-quiet btn-sm hide-sm admin-link" onClick={() => navigate('admin')}>{t('adminBadge')}</button>
              )}
              <button type="button" className="btn btn-quiet btn-sm hide-sm" onClick={doSignOut}>{t('signOut')}</button>
            </>
          ) : (
            <button type="button" className="btn btn-quiet btn-sm hide-sm" onClick={() => openAuth()}>{t('signIn')}</button>
          )}
          <a href="#reservations" className="btn btn-primary btn-sm hide-sm">{t('reserve')}</a>
          <button
            type="button"
            className="btn btn-quiet btn-sm show-sm"
            aria-expanded={navOpen}
            aria-controls="mobile-nav"
            onClick={() => setNavOpen(!navOpen)}
          >
            {navOpen ? t('close') : t('menuButton')}
          </button>
        </div>
      </div>

      {navOpen && (
        <nav id="mobile-nav" aria-label="Mobile" className="nav-mobile">
          {navItems.map((n) => (
            <a key={n.id} href={`#${n.id}`} onClick={() => setNavOpen(false)} aria-current={activeSection === n.id ? 'location' : undefined}>
              {n.label}
            </a>
          ))}
          <div className="nav-mobile-controls">
            {languageControls('')}
          </div>
          <div className="nav-mobile-actions">
            <button type="button" className="btn btn-quiet" onClick={() => { setNavOpen(false); openCart(); }}>
              {t('cartTitle')} {cartCount > 0 ? `(${cartCount})` : ''}
            </button>
            {user ? (
              <>
                <p className="nav-mobile-user">{t('signedInAs')} {user.email}</p>
                {isAdmin && <button type="button" className="btn btn-quiet" onClick={() => { setNavOpen(false); navigate('admin'); }}>{t('adminBadge')} · {t('dashboard')}</button>}
                <button type="button" className="btn btn-quiet" onClick={() => { setNavOpen(false); doSignOut(); }}>{t('signOut')}</button>
              </>
            ) : (
              <button type="button" className="btn btn-quiet" onClick={() => { setNavOpen(false); openAuth(); }}>{t('signIn')}</button>
            )}
            <button type="button" className="btn btn-quiet" onClick={() => { setNavOpen(false); onOpenChat(); }}>{t('concierge')}</button>
            <button type="button" className="btn btn-quiet" onClick={toggleTheme} aria-pressed={theme === 'dark'}>
              {theme === 'dark' ? t('lightTheme') : t('darkTheme')}
            </button>
            <a href="#reservations" className="btn btn-primary" onClick={() => setNavOpen(false)}>{t('reserveTable')}</a>
          </div>
        </nav>
      )}
    </header>
  );
}
