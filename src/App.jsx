import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { localizeFaq, localizeHours } from './data.js';
import { getServiceStatus } from './hours.js';
import { askConcierge, groundedReply, isLive } from './concierge.js';
import { ensureChatSession, loadChatMessages, saveChatMessage } from './lib/chatStore.js';
import { logUserActivity } from './lib/activityLog.js';
import { isSupabaseConfigured } from './lib/supabase.js';
import { useAuth } from './lib/auth.jsx';
import { useCart } from './lib/cart.jsx';
import { useCatalog } from './lib/catalog.jsx';
import { navigate } from './lib/router.js';
import { useReveal, useScrollScenes } from './hooks.js';
import { CURRENCY_OPTIONS, LANGUAGES, useI18n } from './i18n.jsx';
import AuthModal from './components/AuthModal.jsx';
import AccountModal from './components/AccountModal.jsx';
import CartDrawer from './components/CartDrawer.jsx';
import Checkout from './components/Checkout.jsx';
import Concierge from './Concierge.jsx';
import DishModal from './DishModal.jsx';
import Reservation from './Reservation.jsx';
import Hero from './sections/Hero.jsx';
import MenuSection from './sections/MenuSection.jsx';
import Story from './sections/Story.jsx';
import Visit from './sections/Visit.jsx';

const SALON = 'Salon Privé Royal';
const SALON_PARTY = '8–16 Guests (Salon Privé Royal)';

// One page, one job per section: hero (invite) → menu (the only place dishes
// are listed, with ingredients) → story (why us) → reservation → visit.
export default function App() {
  const { lang, setLang, currency, setCurrency, t, fmt } = useI18n();
  const { user, isAdmin, ready: authReady, signOut } = useAuth();
  const { count: cartCount, subtotalEur, addItem, isOpen: cartOpen, openCart, closeCart } = useCart();
  const { activeProducts, localizeMenu, localizeRestaurant, categoryOptions: getCategoryOptions } = useCatalog();

  useReveal();
  useScrollScenes();
  const [navOpen, setNavOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState('');
  const [status, setStatus] = useState(() => getServiceStatus());
  const [modalDish, setModalDish] = useState(null);

  const RESERVATION_DRAFT_KEY = 'etoile.reservationDraft';
  const defaultForm = {
    name: '', email: '', phone: '', date: '', time: '19:30',
    guests: '2 Guests', seating: 'Le Grand Salon', dishId: '', notes: ''
  };

  const [form, setForm] = useState(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(RESERVATION_DRAFT_KEY) || 'null');
      return saved && typeof saved === 'object' ? { ...defaultForm, ...saved } : defaultForm;
    } catch {
      return defaultForm;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(RESERVATION_DRAFT_KEY, JSON.stringify(form));
    } catch { /* ignore storage errors */ }
  }, [form]);

  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const [authModal, setAuthModal] = useState({ open: false, reason: '' });
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [tableNumber, setTableNumber] = useState(() => {
    if (typeof window === 'undefined') return '';
    try {
      const params = new URLSearchParams(window.location.search);
      const fromUrl = (params.get('table') || params.get('meja') || '').trim();
      if (fromUrl) {
        window.sessionStorage.setItem('etoile.tableNumber', fromUrl);
        return fromUrl;
      }
      return window.sessionStorage.getItem('etoile.tableNumber') || '';
    } catch {
      return '';
    }
  });

  const updateTableNumber = useCallback((value) => {
    const clean = String(value || '').trim();
    setTableNumber(clean);
    try {
      if (clean) window.sessionStorage.setItem('etoile.tableNumber', clean);
      else window.sessionStorage.removeItem('etoile.tableNumber');
    } catch { /* ignore */ }
  }, []);

  const initialRecommendations = useMemo(() => {
    const picks = activeProducts.filter((dish) => dish.chefRecommended).slice(0, 2).map((dish) => dish.id);
    return picks.length ? picks : activeProducts.slice(0, 2).map((dish) => dish.id);
  }, [activeProducts]);
  const [chatOpen, setChatOpen] = useState(false);
  const [messages, setMessages] = useState([{
    role: 'assistant', content: t('greeting'), recommendedIds: initialRecommendations
  }]);
  const [typing, setTyping] = useState(false);
  const sessionIdRef = useRef(null);
  const [chatError, setChatError] = useState('');
  const [provider, setProvider] = useState(isLive ? 'live' : 'grounded');

  const restaurant = useMemo(() => localizeRestaurant(lang), [lang, localizeRestaurant]);
  const hours = useMemo(() => localizeHours(lang), [lang]);
  const faq = useMemo(() => localizeFaq(lang), [lang]);
  const categories = useMemo(() => getCategoryOptions(lang), [getCategoryOptions, lang]);
  const menu = useMemo(() => localizeMenu(lang, currency), [lang, currency, localizeMenu]);
  const heroDish = useMemo(() => menu.find((dish) => dish.chefRecommended) || menu[0], [menu]);

  const NAV = useMemo(() => [
    { id: 'menu', label: t('navMenu') },
    { id: 'story', label: t('navStory') },
    { id: 'reservations', label: t('navReservations') },
    { id: 'visit', label: t('navVisit') }
  ], [t]);

  useEffect(() => {
    if (!form.dishId && activeProducts.length) {
      setForm((current) => ({ ...current, dishId: activeProducts[0].id }));
    }
  }, [activeProducts, form.dishId]);

  useEffect(() => {
    setStatus(getServiceStatus(new Date(), lang));
    const id = setInterval(() => setStatus(getServiceStatus(new Date(), lang)), 60000);
    return () => clearInterval(id);
  }, [lang]);

  // The header is transparent over the hero and turns solid once the page moves.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const els = NAV.map((n) => document.getElementById(n.id)).filter(Boolean);
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActiveSection(e.target.id)),
      { rootMargin: '-40% 0px -55% 0px' }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [NAV]);

  useEffect(() => {
    setMessages((prev) => prev.map((message, index) => (
      index === 0 && message.role === 'assistant' ? { ...message, content: t('greeting') } : message
    )));
  }, [t]);

  // Restore chat session from Supabase, re-scoping it when the account changes.
  useEffect(() => {
    if (!isSupabaseConfigured || !authReady || !user || user.isDemo) return;
    let cancelled = false;
    (async () => {
      try {
        const sid = await ensureChatSession(lang, currency);
        if (cancelled || !sid) return;
        sessionIdRef.current = sid;
        const loaded = await loadChatMessages(sid);
        if (cancelled) return;
        if (loaded && loaded.length) setMessages(loaded);
      } catch (e) {
        console.error('Failed to restore chat session', e);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user?.id]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setNavOpen(false);
        setAccountMenuOpen(false);
      }
    };
    const onPointerDown = (e) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target)) {
        setAccountMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    setForm((current) => ({
      ...current,
      name: current.name || user.full_name || '',
      email: current.email || user.email || ''
    }));
  }, [user?.id, user?.full_name, user?.email]);

  const showToast = useCallback((text) => {
    setToast(text);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3400);
  }, []);

  const openAuth = (reason = '') => setAuthModal({ open: true, reason });

  const addToCart = (dish) => {
    addItem(dish);
    showToast(`${dish.name} ${t('addedToCart')}`);
    logUserActivity({ type: 'cart', action: 'Menambah hidangan ke keranjang', detail: dish.name, userEmail: user?.email });
  };

  const doSignOut = async () => {
    logUserActivity({ type: 'auth', action: 'User keluar (sign out)', userEmail: user?.email });
    await signOut();
    showToast(t('continueAsGuest'));
  };

  const goTo = (id) => {
    setNavOpen(false);
    document.getElementById(id)?.scrollIntoView();
  };

  const reserveWith = (dish) => {
    setModalDish(null);
    setForm((f) => ({ ...f, dishId: dish.id }));
    goTo('reservations');
    showToast(`${dish.name} ${t('toastAddedReservation')}`);
  };

  useEffect(() => {
    setMessages((prev) => (
      prev.length === 1 && prev[0].role === 'assistant'
        ? [{ ...prev[0], content: t('greeting') }]
        : prev
    ));
  }, [chatOpen, lang, t]);

  const updateAssistantMessage = useCallback((content) => {
    setMessages((prev) => {
      const next = [...prev];
      for (let i = next.length - 1; i >= 0; i -= 1) {
        if (next[i].role === 'assistant') {
          next[i] = { ...next[i], content };
          break;
        }
      }
      return next;
    });
  }, []);

  const sendPrompt = useCallback(
    async (text) => {
      const clean = text.trim();
      if (!clean || typing) return;
      setChatError('');
      const next = [...messages, { role: 'user', content: clean }];
      setMessages(next);
      setTyping(true);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      const sid = sessionIdRef.current;
      if (sid) saveChatMessage(sid, { role: 'user', content: clean, lang, currency });
      logUserActivity({ type: 'chat', action: 'Mengirim pesan ke AI Concierge', detail: clean, userEmail: user?.email });
      const push = (r) => {
        setProvider(r.provider);
        setMessages((prev) => {
          const next = [...prev];
          const last = next[next.length - 1];
          if (last?.role === 'assistant') {
            next[next.length - 1] = {
              ...last,
              content: r.text,
              recommendedIds: r.recommendedIds,
              action: r.action || null,
              choices: r.choices || [],
            };
          } else {
            next.push({
              role: 'assistant',
              content: r.text,
              recommendedIds: r.recommendedIds,
              action: r.action || null,
              choices: r.choices || [],
            });
          }
          return next;
        });
        if (sid) saveChatMessage(sid, { role: 'assistant', content: r.text, recommendedIds: r.recommendedIds, provider: r.provider, lang, currency });
      };
      // While the answer streams in, keep it on the last assistant slot so the
      // customer sees the reply composing live instead of a stale "typing" state.
      const applyToken = (content) => setMessages((prev) => {
        const next = [...prev];
        const last = next[next.length - 1];
        if (!last) return prev;
        if (last.role === 'user') next.push({ role: 'assistant', content });
        else if (last.role === 'assistant') next[next.length - 1] = { ...last, content };
        return next;
      });
      try {
        push(await askConcierge({ messages: next, lang, currency, signal: controller.signal, onToken: applyToken }));
      } catch (err) {
        const raw = err?.message || '';
        const message = err.name === 'AbortError' || raw === 'Failed to fetch'
          ? (err.name === 'AbortError' ? t('aiTooLong') : t('serviceUnavailable'))
          : raw;
        setChatError(message);
        const gr = groundedReply(clean, lang, currency);
        push(gr);
      } finally {
        clearTimeout(timeout);
        setTyping(false);
      }
    },
    [messages, typing, lang, currency, t]
  );

  const askAbout = (dish) => {
    setModalDish(null);
    setChatOpen(true);
    sendPrompt(`${t('askAboutPrefix')} ${dish.name} (${fmt(dish.price)}), ${t('askAboutSuffix')}`);
  };

  const providerLabel = provider === 'live'
    ? t('providerLive')
    : chatError ? t('providerHouseError') : isLive ? t('providerConnecting') : t('providerHouseIdle');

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

  const requestSalon = () => {
    setForm((f) => ({ ...f, guests: SALON_PARTY, seating: SALON }));
    document.getElementById('r-name')?.focus({ preventScroll: true });
    showToast(t('requestSalon'));
  };

  const sommelierLabel = t('launchSommelier').replace('✦', '').trim();

  return (
    <>
      <a href="#main" className="skip-link">{t('skipToContent')}</a>

      <header className={`site-header ${scrolled || navOpen ? 'is-scrolled' : ''}`}>
        <div className="container header-inner">
          <a href="#top" className="brand" aria-label={`${restaurant.name}, Luxembourg City`}>
            <span className="brand-mark" aria-hidden="true">✦</span>
            <span className="brand-text">
              <span className="brand-name">{restaurant.name}</span>
              <span className="brand-place">Luxembourg City</span>
            </span>
          </a>

          <nav aria-label="Primary" className="nav-desktop">
            {NAV.map((n) => (
              <a key={n.id} href={`#${n.id}`} aria-current={activeSection === n.id ? 'location' : undefined}>
                {n.label}
              </a>
            ))}
          </nav>

          <div className="header-actions">
            {languageControls('hide-sm')}
            <button type="button" className="cart-button" onClick={openCart} aria-label={`${t('cartTitle')} (${cartCount})`}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 8h12l-1 12H7Z" /><path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
              </svg>
              {cartCount > 0 && <span className="cart-badge">{cartCount}</span>}
            </button>
            {user ? (
              <div className="account-menu hide-sm" ref={accountMenuRef}>
                <button
                  type="button"
                  className="account-chip"
                  aria-expanded={accountMenuOpen}
                  aria-haspopup="menu"
                  onClick={() => setAccountMenuOpen((prev) => !prev)}
                  title={`${t('signedInAs')} ${user.email}`}
                >
                  <span className="account-avatar" aria-hidden="true">{(user.full_name || user.email || 'E').charAt(0).toUpperCase()}</span>
                  <span>{isAdmin ? t('roleAdmin') : (lang === 'ID' ? 'Akun' : 'Account')}</span>
                  <span className="account-caret" aria-hidden="true">▾</span>
                </button>
                {accountMenuOpen && (
                  <div className="account-dropdown" role="menu">
                    <div className="account-dropdown-head">
                      <b>{user.full_name || (isAdmin ? t('roleAdmin') : t('roleMember'))}</b>
                      <span>{user.email}</span>
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      className="account-dropdown-item"
                      onClick={() => { setAccountMenuOpen(false); navigate('account'); }}
                    >
                      {lang === 'ID' ? 'Halaman Akun & Status' : 'Account & Status Page'}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="account-dropdown-item"
                      onClick={() => { setAccountMenuOpen(false); setAccountOpen(true); }}
                    >
                      {lang === 'ID' ? 'Struk & QR Reservasi' : 'Receipts & QR'}
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        role="menuitem"
                        className="account-dropdown-item"
                        onClick={() => { setAccountMenuOpen(false); navigate('admin'); }}
                      >
                        {t('adminBadge')} · {t('dashboard')}
                      </button>
                    )}
                    <button
                      type="button"
                      role="menuitem"
                      className="account-dropdown-item is-danger"
                      onClick={() => { setAccountMenuOpen(false); doSignOut(); }}
                    >
                      {t('signOut')}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button type="button" className="btn btn-quiet btn-sm hide-sm" onClick={() => openAuth()}>{t('signIn')}</button>
            )}
            <a href="#reservations" className="btn btn-primary btn-sm hide-sm">{t('reserveTable')}</a>
            <button type="button" className="btn btn-quiet btn-sm show-sm" aria-expanded={navOpen} aria-controls="mobile-nav" onClick={() => setNavOpen(!navOpen)}>
              {navOpen ? t('close') : t('menuButton')}
            </button>
          </div>
        </div>

        {navOpen && (
          <nav id="mobile-nav" aria-label="Mobile" className="nav-mobile">
            {NAV.map((n) => (
              <a key={n.id} href={`#${n.id}`} onClick={() => setNavOpen(false)} aria-current={activeSection === n.id ? 'location' : undefined}>
                {n.label}
              </a>
            ))}
            <div className="nav-mobile-controls">
              {languageControls('')}
            </div>
            <a href="#reservations" className="btn btn-primary" onClick={() => setNavOpen(false)}>{t('reserveTable')}</a>
            {user ? (
              <>
                <p className="nav-mobile-user">{t('signedInAs')} {user.email}</p>
                <button type="button" className="btn btn-quiet" onClick={() => { setNavOpen(false); navigate('account'); }}>
                  {lang === 'ID' ? 'Halaman Akun & Status' : 'Account & Status Page'}
                </button>
                <button type="button" className="btn btn-quiet" onClick={() => { setNavOpen(false); setAccountOpen(true); }}>
                  {lang === 'ID' ? 'Akun & Struk QR' : 'Account & QR Receipts'}
                </button>
                {isAdmin && <button type="button" className="btn" onClick={() => { setNavOpen(false); navigate('admin'); }}>{t('adminBadge')} · {t('dashboard')}</button>}
                <button type="button" className="btn" onClick={() => { setNavOpen(false); doSignOut(); }}>{t('signOut')}</button>
              </>
            ) : (
              <button type="button" className="btn" onClick={() => { setNavOpen(false); openAuth(); }}>{t('signIn')}</button>
            )}
          </nav>
        )}
      </header>

      <main id="main">
        {tableNumber && (
          <div className="table-order-banner" role="region" aria-label={lang === 'ID' ? 'Mode Pesan Meja' : 'Table Order Mode'}>
            <div className="container table-order-banner-inner">
              <span>
                ✦ {lang === 'ID' ? 'Mode Pesan Meja:' : 'Table Order:'}
                {' '}
                <input
                  type="text"
                  value={tableNumber}
                  onChange={(e) => updateTableNumber(e.target.value)}
                  aria-label={lang === 'ID' ? 'Nomor Meja' : 'Table Number'}
                  style={{ width: '76px', padding: '2px 8px', borderRadius: '6px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'inherit' }}
                />
              </span>
              <div className="table-order-banner-actions">
                <a href="#menu" className="btn btn-primary btn-sm">{lang === 'ID' ? 'Pilih Menu' : 'Browse Menu'}</a>
                <button type="button" className="btn btn-quiet btn-sm" onClick={() => updateTableNumber('')}>
                  {lang === 'ID' ? 'Tutup' : 'Exit'}
                </button>
              </div>
            </div>
          </div>
        )}
        <Hero
          dish={heroDish}
          dishIndex={Math.max(0, menu.indexOf(heroDish))}
          restaurant={restaurant}
          status={status}
          onStartTableOrder={() => {
            if (!tableNumber) updateTableNumber('1');
            document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' });
          }}
        />

        <MenuSection
          menu={menu}
          categories={categories}
          onAdd={addToCart}
          onReserve={reserveWith}
          onAsk={askAbout}
        />

        <Story restaurant={restaurant} />

        <section id="reservations" className="scene reserve-scene" data-scene aria-labelledby="reserve-title">
          <div className="container">
            <header className="scene-head split" data-reveal>
              <div>
                <p className="eyebrow">{t('reserveKicker')}</p>
                <h2 id="reserve-title" className="h2">{t('reserveYourTable')}</h2>
                <p className="lede">{t('reserveLede')}</p>
              </div>
              <aside className="salon-card">
                <p className="salon-q">{t('salonShort')}</p>
                <p className="meta">{t('salonLedePrefix')} {restaurant.address.split(',')[0]}. {t('salonLedeSuffix')}</p>
                <button type="button" className="btn btn-outline btn-sm" onClick={requestSalon}>{t('requestSalon')}</button>
              </aside>
            </header>
            <div data-reveal style={{ '--d': 1 }}>
              <Reservation form={form} setForm={setForm} lang={lang} currency={currency} user={user} onRequireLogin={openAuth} />
            </div>
          </div>
        </section>

        <Visit restaurant={restaurant} hours={hours} faq={faq} />


      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <div>
            <p className="brand-name">{restaurant.name}</p>
            <p>{restaurant.address}</p>
            <p>
              <a href={`tel:${restaurant.phone.replace(/\s/g, '')}`}>{restaurant.phone}</a> · <a href={`mailto:${restaurant.email}`}>{restaurant.email}</a>
            </p>
          </div>
          <div className="footer-side">
            <p className="meta">{t('footerHours')}</p>
            <p className="meta">
              {t('footerRights')} ·{' '}
              <button type="button" className="link-button" onClick={() => navigate('docs')}>
                {lang === 'ID' ? 'Dokumentasi Proyek' : 'Project Docs'}
              </button>
            </p>
          </div>
        </div>
      </footer>

      <DishModal dish={modalDish} onClose={() => setModalDish(null)} onReserve={reserveWith} onAdd={addToCart} />

      <CartDrawer open={cartOpen} onClose={closeCart} onCheckout={() => setCheckoutOpen(true)} />
      <Checkout
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        tableNumber={tableNumber}
        onTableChange={updateTableNumber}
      />
      <AuthModal
        open={authModal.open}
        reason={authModal.reason}
        onClose={() => setAuthModal({ open: false, reason: '' })}
      />
      <AccountModal
        open={accountOpen}
        onClose={() => setAccountOpen(false)}
        user={user}
        lang={lang}
        restaurant={restaurant}
        onDeleted={(booking) => showToast(lang === 'ID' ? `Reservasi ${booking.bookingRef} dihapus` : `Reservation ${booking.bookingRef} deleted`)}
      />

      {cartCount > 0 && !cartOpen && !checkoutOpen && (
        <button type="button" className="cart-dock" onClick={openCart}>
          <span className="cart-dock-count">{cartCount}</span>
          <span className="cart-dock-text">{t('viewCart')}</span>
          <b>{fmt(subtotalEur)}</b>
          <span aria-hidden="true">→</span>
        </button>
      )}

      {!chatOpen && (
        <button type="button" className="launcher btn btn-primary" onClick={() => setChatOpen(true)} aria-label={t('launchSommelier')}>
          <span aria-hidden="true">✦</span>
          <span className="launcher-text" aria-hidden="true">{sommelierLabel}</span>
        </button>
      )}
      {chatOpen && <button type="button" className="concierge-backdrop" aria-label={t('close')} onClick={() => setChatOpen(false)} />}
      <Concierge
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        lang={lang}
        onLang={setLang}
        currency={currency}
        messages={messages}
        typing={typing}
        error={chatError}
        providerLabel={providerLabel}
        cartCount={cartCount}
        onSend={sendPrompt}
        onAppendMessage={(role, content) => {
          setMessages((prev) => [...prev, { role, content }]);
          const sid = sessionIdRef.current;
          if (sid) saveChatMessage(sid, { role, content, lang, currency });
        }}
        onUpdateAssistantMessage={updateAssistantMessage}
        onPickDish={setModalDish}
        onAddDish={reserveWith}
        onAddToCart={addToCart}
        onOpenCart={() => {
          setChatOpen(false);
          openCart();
          logUserActivity({ type: 'cart', action: 'Membuka keranjang dari Concierge', userEmail: user?.email });
        }}
        onOpenCheckout={() => {
          setChatOpen(false);
          setCheckoutOpen(true);
          logUserActivity({ type: 'checkout', action: 'Membuka Checkout dari Concierge', detail: `${cartCount} item`, userEmail: user?.email });
        }}
      />

      {toast && (
        <div role="status" className="toast">
          {toast}
        </div>
      )}
    </>
  );
}
