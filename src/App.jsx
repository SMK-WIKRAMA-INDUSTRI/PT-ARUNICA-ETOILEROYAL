<<<<<<< HEAD
﻿import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Moon, Search, ShoppingBag, Sparkles, Sun, X } from 'lucide-react';
=======
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
>>>>>>> fbcd56735a6c91bea21d9616d926f829fa72b068
import { localizeFaq, localizeHours } from './data.js';
import { getServiceStatus } from './hours.js';
import { askConcierge, groundedReply, isLive } from './concierge.js';
import { ensureChatSession, loadChatMessages, saveChatMessage } from './lib/chatStore.js';
import { isSupabaseConfigured } from './lib/supabase.js';
import { useAuth } from './lib/auth.jsx';
import { useCart } from './lib/cart.jsx';
import { useCatalog } from './lib/catalog.jsx';
import { navigate } from './lib/router.js';
<<<<<<< HEAD
import { imageFallbackUrl, imageFor } from './foodImages.js';
import { detectWebGL, useReducedMotion, useTheme } from './hooks.js';
=======
import { useReveal, useScrollScenes } from './hooks.js';
>>>>>>> fbcd56735a6c91bea21d9616d926f829fa72b068
import { CURRENCY_OPTIONS, LANGUAGES, useI18n } from './i18n.jsx';
import AuthModal from './components/AuthModal.jsx';
import CartDrawer from './components/CartDrawer.jsx';
import Checkout from './components/Checkout.jsx';
import DiningTable3D from './components/DiningTable3D.jsx';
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
<<<<<<< HEAD
  const { count: cartCount, addItem, isOpen: cartOpen, openCart, closeCart } = useCart();
  const { activeProducts, localizeMenu, localizeRestaurant, categoryOptions: getCategoryOptions } = useCatalog();

  const [theme, toggleTheme] = useTheme();
  const reducedMotion = useReducedMotion();
  const [webglOk] = useState(() => detectWebGL());
  const [tableViewMode, setTableViewMode] = useState('3d');

  const [navOpen, setNavOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('table');
  const [status, setStatus] = useState(() => getServiceStatus(new Date(), lang));

  const [spotlightIdx, setSpotlightIdx] = useState(0);
  const [menuPage, setMenuPage] = useState(0);

  const [category, setCategory] = useState('All');
  const [chefOnly, setChefOnly] = useState(false);
  const [glutenFreeOnly, setGlutenFreeOnly] = useState(false);
  const [query, setQuery] = useState('');
=======
  const { count: cartCount, subtotalEur, addItem, isOpen: cartOpen, openCart, closeCart } = useCart();
  const { activeProducts, localizeMenu, localizeRestaurant, categoryOptions: getCategoryOptions } = useCatalog();

  useReveal();
  useScrollScenes();
  const [navOpen, setNavOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState('');
  const [status, setStatus] = useState(() => getServiceStatus());
>>>>>>> fbcd56735a6c91bea21d9616d926f829fa72b068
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
  const [checkoutOpen, setCheckoutOpen] = useState(false);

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
<<<<<<< HEAD
  const spotlightDishes = useMemo(() => {
    const recommended = menu.filter((d) => d.chefRecommended);
    return recommended.length >= 2 ? recommended : menu.slice(0, 5);
  }, [menu]);

  const NAV = useMemo(() => [
    { id: 'lp-story', label: t('lpNavStory') },
    { id: 'table', label: t('navTable') },
=======
  const heroDish = useMemo(() => menu.find((dish) => dish.chefRecommended) || menu[0], [menu]);

  const NAV = useMemo(() => [
>>>>>>> fbcd56735a6c91bea21d9616d926f829fa72b068
    { id: 'menu', label: t('navMenu') },
    { id: 'story', label: t('navStory') },
    { id: 'reservations', label: t('navReservations') },
    { id: 'visit', label: t('navVisit') }
  ], [t]);

  const scrollToApp = () => {
    document.getElementById('table')?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
  };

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
      { rootMargin: '-38% 0px -55% 0px' }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [NAV]);

  useEffect(() => {
    setMessages((prev) => prev.map((message, index) => (
      index === 0 && message.role === 'assistant' ? { ...message, content: t('greeting') } : message
    )));
  }, [t]);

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
      if (e.key === 'Escape') setNavOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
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
  };

  const doSignOut = async () => {
    await signOut();
    showToast(t('continueAsGuest'));
  };

  const goTo = (id) => {
    setNavOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  const reserveWith = (dish) => {
    setModalDish(null);
    setForm((f) => ({ ...f, dishId: dish.id }));
    goTo('reservations');
    showToast(`${dish.name} ${t('toastAddedReservation')}`);
  };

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
      const push = (r) => {
        setProvider(r.provider);
        setMessages((prev) => {
          const updated = [...prev];
          const last = updated[updated.length - 1];
          if (last?.role === 'assistant') {
            updated[updated.length - 1] = { ...last, content: r.text, recommendedIds: r.recommendedIds };
          } else {
            updated.push({ role: 'assistant', content: r.text, recommendedIds: r.recommendedIds });
          }
          return updated;
        });
        if (sid) saveChatMessage(sid, { role: 'assistant', content: r.text, recommendedIds: r.recommendedIds, provider: r.provider, lang, currency });
      };
      const applyToken = (content) => setMessages((prev) => {
        const updated = [...prev];
        const last = updated[updated.length - 1];
        if (!last) return prev;
        if (last.role === 'user') updated.push({ role: 'assistant', content });
        else if (last.role === 'assistant') updated[updated.length - 1] = { ...last, content };
        return updated;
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

<<<<<<< HEAD
  const show3DTable = webglOk && !reducedMotion && tableViewMode === '3d';

  return (
    <>
      <a href="#table" className="skip-link">{t('skipToContent')}</a>

      <header className="site-header">
        <div className="container header-inner">
          <a href="#table" className="brand" aria-label={`${restaurant.name}, Luxembourg City`}>
            <span className="brand-crest" aria-hidden="true">✦</span>
            <span>
=======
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
>>>>>>> fbcd56735a6c91bea21d9616d926f829fa72b068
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
<<<<<<< HEAD
            <button
              type="button"
              className="btn btn-quiet btn-sm btn-icon-label hide-sm"
              onClick={toggleTheme}
              aria-pressed={theme === 'dark'}
              aria-label={theme === 'dark' ? t('lightTheme') : t('darkTheme')}
            >
              {theme === 'dark' ? <Sun size={14} aria-hidden="true" /> : <Moon size={14} aria-hidden="true" />}
              <span>{theme === 'dark' ? t('light') : t('dark')}</span>
            </button>
            <button type="button" className="btn btn-quiet btn-sm hide-sm" onClick={() => setChatOpen(true)}>
              {t('concierge')}
            </button>
            <button type="button" className="cart-button" onClick={openCart} aria-label={`${t('cartTitle')} (${cartCount})`}>
              <ShoppingBag size={16} aria-hidden="true" />
              <span>{t('cartTitle')}</span>
=======
            <button type="button" className="cart-button" onClick={openCart} aria-label={`${t('cartTitle')} (${cartCount})`}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 8h12l-1 12H7Z" /><path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
              </svg>
>>>>>>> fbcd56735a6c91bea21d9616d926f829fa72b068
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
<<<<<<< HEAD
            <a href="#reservations" className="btn btn-primary btn-sm hide-sm">{t('reserve')}</a>
            <button
              type="button"
              className="btn btn-quiet btn-sm show-sm"
              aria-expanded={navOpen}
              aria-controls="mobile-nav"
              onClick={() => setNavOpen(!navOpen)}
            >
=======
            <a href="#reservations" className="btn btn-primary btn-sm hide-sm">{t('reserveTable')}</a>
            <button type="button" className="btn btn-quiet btn-sm show-sm" aria-expanded={navOpen} aria-controls="mobile-nav" onClick={() => setNavOpen(!navOpen)}>
>>>>>>> fbcd56735a6c91bea21d9616d926f829fa72b068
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
<<<<<<< HEAD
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
              <button type="button" className="btn btn-quiet" onClick={() => { setNavOpen(false); setChatOpen(true); }}>{t('concierge')}</button>
              <button type="button" className="btn btn-quiet" onClick={toggleTheme} aria-pressed={theme === 'dark'}>
                {theme === 'dark' ? t('lightTheme') : t('darkTheme')}
              </button>
              <a href="#reservations" className="btn btn-primary" onClick={() => setNavOpen(false)}>{t('reserveTable')}</a>
            </div>
          </nav>
        )}
      </header>

      <LandingPage
        onEnter={scrollToApp}
        onInspectDish={(dish) => setModalDish(dish)}
        restaurant={restaurant}
        menu={menu}
        status={status}
      />

      <div id="restaurant-app">
        <main id="main">
          {/* ── INTERACTIVE DINING TABLE & SPOTLIGHT ──────────────── */}
          <section id="table" className="section table-section">
            <div className="container">
              <div className="table-header-row">
                <div>
                  <p className="hero-eyebrow">{t('heroEyebrow')}</p>
                  <h2 className="display-md">{t('heroTitleA')} <em>{t('heroTitleB')} {t('heroTitleEm')}</em></h2>
                </div>
                <div className="table-header-side">
                  <p className="lede">{restaurant.tagline} {t('heroLede')}</p>
                  <div className="table-header-actions">
                    {webglOk && !reducedMotion && (
                      <div className="view-switch" role="group" aria-label="View mode">
                        <button
                          type="button"
                          className={`view-switch-btn ${tableViewMode === '3d' ? 'is-active' : ''}`}
                          onClick={() => setTableViewMode('3d')}
                        >
                          {t('view3d')}
                        </button>
                        <button
                          type="button"
                          className={`view-switch-btn ${tableViewMode === 'gallery' ? 'is-active' : ''}`}
                          onClick={() => setTableViewMode('gallery')}
                        >
                          {t('viewGallery')}
                        </button>
                      </div>
                    )}
                    <button type="button" className="sommelier-teaser" onClick={() => setChatOpen(true)}>
                      <span className="sommelier-teaser-mark" aria-hidden="true"><Sparkles size={16} /></span>
                      <span><b>{t('teaserTitle')}</b><small>{t('teaserSub')}</small></span>
                      <span className="sommelier-teaser-arrow" aria-hidden="true">↗</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="hero-main">
                <div className="table-visual-col">
                  {show3DTable && (
                    <DiningTable3D
                      dishes={spotlightDishes}
                      activeIndex={spotlightIdx}
                      onSelectDish={setSpotlightIdx}
                    />
                  )}

                  <div className="dish-showcase" role="group" aria-label={t('showcaseAria')}>
                    {spotlightDishes.map((dish, i) => (
                      <button
                        key={dish.id}
                        type="button"
                        className={`showcase-card ${i === spotlightIdx ? 'is-active' : ''}`}
                        aria-pressed={i === spotlightIdx}
                        onClick={() => setSpotlightIdx(i)}
                      >
                        <img
                          src={imageFor(dish, i)}
                          alt=""
                          width="700"
                          height="470"
                          loading="lazy"
                          onError={(event) => { event.currentTarget.src = imageFallbackUrl(); }}
                        />
                        <span className="showcase-card-copy">
                          <small>{String(i + 1).padStart(2, '0')}</small>
                          <b>{dish.name}</b>
                          <span>{fmt(dish.price)}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {spotlight && (
                  <article className="spotlight" aria-label={t('showcaseAria')}>
                    <div className="spotlight-image-wrap">
                      <img
                        src={imageFor(spotlight, spotlightIdx, 1000)}
                        alt={spotlight.name}
                        width="800"
                        height="520"
                        loading="lazy"
                        onError={(event) => { event.currentTarget.src = imageFallbackUrl(); }}
                      />
                      <span className="spotlight-badge">{spotlight.category}</span>
                    </div>
                    <div className="spotlight-body">
                      <p className="meta">{spotlight.provenance}</p>
                      <div className="row-head">
                        <h3 className="spot-title">{spotlight.name}</h3>
                        <span className="price">{fmt(spotlight.price)}</span>
                      </div>
                      <p className="spot-copy">{spotlight.description}</p>
                      <dl className="facts">
                        <div><dt>{t('portion')}</dt><dd>{spotlight.weight}</dd></div>
                        <div><dt>{t('preparation')}</dt><dd>{spotlight.recommendedTemp}</dd></div>
                        <div><dt>{t('pairing')}</dt><dd>{spotlight.pairing}</dd></div>
                      </dl>
                      <div className="actions">
                        <button type="button" className="btn btn-primary" onClick={() => addToCart(spotlight)}>+ {t('addToCart')}</button>
                        <button type="button" className="btn" onClick={() => reserveWith(spotlight)}>{t('bookWithDish')}</button>
                        <button type="button" className="btn btn-quiet" onClick={() => askAbout(spotlight)}>{t('askConcierge')}</button>
                      </div>
                    </div>
                  </article>
                )}
              </div>
=======
>>>>>>> fbcd56735a6c91bea21d9616d926f829fa72b068
            </div>
            <a href="#reservations" className="btn btn-primary" onClick={() => setNavOpen(false)}>{t('reserveTable')}</a>
            {user ? (
              <>
                <p className="nav-mobile-user">{t('signedInAs')} {user.email}</p>
                {isAdmin && <button type="button" className="btn" onClick={() => { setNavOpen(false); navigate('admin'); }}>{t('adminBadge')} · {t('dashboard')}</button>}
                <button type="button" className="btn" onClick={() => { setNavOpen(false); doSignOut(); }}>{t('signOut')}</button>
              </>
            ) : (
              <button type="button" className="btn" onClick={() => { setNavOpen(false); openAuth(); }}>{t('signIn')}</button>
            )}
          </nav>
        )}
      </header>

<<<<<<< HEAD
          {/* ── THE ÉTOILE CUT BOOK MENU ──────────────────────────── */}
          <section id="menu" className="section section-alt">
            <div className="container">
              <header className="section-head">
                <div>
                  <p className="hero-eyebrow">{t('cutBookEyebrow')}</p>
                  <h2 className="h2">{t('turnUpHeat')}</h2>
                </div>
                <p className="meta">{filteredMenu.length} {t('selections')} · {t('allPricesIn')} {currency}</p>
              </header>

              <div className="filters">
                <div className="filter-group" role="group" aria-label="Category">
                  {categoryOptions.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      className="btn btn-quiet btn-sm"
                      aria-pressed={category === c.value}
                      onClick={() => { setCategory(c.value); setMenuPage(0); }}
                    >
                      {c.value === 'All' ? `${t('all')} ${activeProducts.length}` : c.label}
                    </button>
                  ))}
                </div>
                <div className="filter-group">
                  <button
                    type="button"
                    className="btn btn-quiet btn-sm"
                    aria-pressed={chefOnly}
                    onClick={() => { setChefOnly(!chefOnly); setMenuPage(0); }}
                  >
                    {t('chefsChoice')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-quiet btn-sm"
                    aria-pressed={glutenFreeOnly}
                    onClick={() => { setGlutenFreeOnly(!glutenFreeOnly); setMenuPage(0); }}
                  >
                    {t('glutenFree')}
                  </button>
                  <div className="search-wrap">
                    <Search size={15} className="search-icon" aria-hidden="true" />
                    <label htmlFor="menu-search" className="sr-only">{t('searchMenu')}</label>
                    <input
                      id="menu-search"
                      type="search"
                      className="search"
                      value={query}
                      onChange={(e) => { setQuery(e.target.value); setMenuPage(0); }}
                      placeholder={t('searchPlaceholder')}
                    />
                    {query && (
                      <button type="button" className="search-clear" onClick={() => setQuery('')} aria-label={t('clearFilters')}>
                        <X size={13} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <MenuFlipbook
                items={filteredMenu}
                page={menuPage}
                onPage={setMenuPage}
                onDetails={setModalDish}
                onReserve={reserveWith}
                onAdd={addToCart}
                onClearFilters={resetFilters}
                fmt={fmt}
              />
            </div>
          </section>

          {/* ── VISIT & SALON PRIVÉ (WARM IVORY CONTRAST) ─────────── */}
          <section id="visit" className="section visit-ivory-band">
            <div className="container visit-grid">
              <div className="visit-text">
                <p className="eyebrow-dark">{t('findUs')}</p>
                <h2 className="editorial-h2">{t('salonTitle')}</h2>
                <p className="editorial-body">
                  {t('salonLedePrefix')} {restaurant.address.split(',')[0]}. {t('salonLedeSuffix')}
                </p>
                <button
                  type="button"
                  className="btn btn-burgundy"
                  onClick={() => {
                    setForm((f) => ({ ...f, guests: '8–16 Guests (Salon Privé Royal)', seating: 'Salon Privé Royal' }));
                    goTo('reservations');
                  }}
                >
                  {t('requestSalon')}
                </button>

                <div className="visit-meta-block">
                  <h3 className="label-dark">{t('openingHours')}</h3>
                  <dl className="hours-dark">
                    {hours.map(([day, time]) => (
                      <div key={day}><dt>{day}</dt><dd>{time}</dd></div>
                    ))}
                  </dl>
                  <h3 className="label-dark mt-sm">{t('dressCode')}</h3>
                  <p className="editorial-body-sm">{restaurant.dressCode}</p>
                </div>
              </div>

              <div className="faq">
                <h3 className="label-dark">{t('questions')}</h3>
                {faq.map((f, i) => (
                  <div key={f.q} className="faq-item">
                    <h4>
                      <button
                        type="button"
                        className="faq-q"
                        aria-expanded={openFaq === i}
                        aria-controls={`faq-${i}`}
                        onClick={() => setOpenFaq(openFaq === i ? -1 : i)}
                      >
                        <span>{f.q}</span>
                        <span className="faq-toggle" aria-hidden="true">{openFaq === i ? '–' : '+'}</span>
                      </button>
                    </h4>
                    {openFaq === i && <p id={`faq-${i}`} className="faq-a">{f.a}</p>}
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* ── RESERVATION ATELIER ───────────────────────────────── */}
          <section id="reservations" className="section section-alt">
            <div className="container">
              <header className="section-head stack">
                <p className="hero-eyebrow">{t('navReservations')}</p>
                <h2 className="h2">{t('reserveYourTable')}</h2>
                <p className="lede">{t('reserveLede')}</p>
              </header>
              <Reservation form={form} setForm={setForm} lang={lang} currency={currency} user={user} onRequireLogin={openAuth} />
            </div>
          </section>
        </main>

        <footer className="site-footer">
          <div className="container footer-grid">
            <div className="footer-brand-col">
              <p className="brand-name">{restaurant.name}</p>
              <p className="footer-tagline">{restaurant.tagline}</p>
              <address className="footer-address">
                <span>{restaurant.address}</span>
                <span>
                  <a href={`tel:${restaurant.phone.replace(/\s/g, '')}`}>{restaurant.phone}</a> · <a href={`mailto:${restaurant.email}`}>{restaurant.email}</a>
                </span>
              </address>
            </div>
            <div className="footer-links-col">
              <p className="footer-col-title">{t('navMenu')}</p>
              <nav aria-label="Footer navigation" className="footer-nav">
                {NAV.map((n) => (
                  <a key={n.id} href={`#${n.id}`}>{n.label}</a>
                ))}
              </nav>
            </div>
            <div className="footer-hours-col">
              <p className="footer-col-title">{t('openingHours')}</p>
              <p className="meta">{t('footerHours')}</p>
              <div className="footer-cta">
                <a href="#reservations" className="btn btn-primary btn-sm">{t('reserveNow')}</a>
              </div>
            </div>
          </div>
          <div className="container footer-bottom">
            <p className="meta">{t('footerRights')}</p>
            <p className="meta">PT ARUNICA · Ville Haute, Luxembourg</p>
=======
      <main id="main">
        <Hero dish={heroDish} dishIndex={Math.max(0, menu.indexOf(heroDish))} restaurant={restaurant} status={status} />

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
>>>>>>> fbcd56735a6c91bea21d9616d926f829fa72b068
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
            <p className="meta">{t('footerRights')}</p>
          </div>
        </div>
      </footer>

      <DishModal dish={modalDish} onClose={() => setModalDish(null)} onReserve={reserveWith} onAdd={addToCart} onAsk={askAbout} />

      <CartDrawer open={cartOpen} onClose={closeCart} onCheckout={() => setCheckoutOpen(true)} />
      <Checkout open={checkoutOpen} onClose={() => setCheckoutOpen(false)} />
      <AuthModal
        open={authModal.open}
        reason={authModal.reason}
        onClose={() => setAuthModal({ open: false, reason: '' })}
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
        onSend={sendPrompt}
        onAppendMessage={(role, content) => {
          setMessages((prev) => [...prev, { role, content }]);
          const sid = sessionIdRef.current;
          if (sid) saveChatMessage(sid, { role, content, lang, currency });
        }}
        onUpdateAssistantMessage={updateAssistantMessage}
        onPickDish={setModalDish}
        onAddDish={reserveWith}
      />

      {toast && (
        <div role="status" className="toast">
          {toast}
        </div>
      )}
    </>
  );
}
