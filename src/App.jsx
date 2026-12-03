import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { localizeFaq, localizeHours } from './data.js';
import { getServiceStatus } from './hours.js';
import { askConcierge, groundedReply, isLive } from './concierge.js';
import { ensureChatSession, loadChatMessages, saveChatMessage } from './lib/chatStore.js';
import { isSupabaseConfigured } from './lib/supabase.js';
import { useAuth } from './lib/auth.jsx';
import { useCart } from './lib/cart.jsx';
import { useCatalog } from './lib/catalog.jsx';
import { detectWebGL, useReducedMotion, useTheme } from './hooks.js';
import { useI18n } from './i18n.jsx';
import AuthModal from './components/AuthModal.jsx';
import CartDrawer from './components/CartDrawer.jsx';
import Checkout from './components/Checkout.jsx';
import Navbar from './components/Navbar.jsx';
import TableStageSection from './components/TableStageSection.jsx';
import Concierge from './Concierge.jsx';
import DishModal from './DishModal.jsx';
import MenuFlipbook from './MenuFlipbook.jsx';
import Reservation from './Reservation.jsx';
import LandingPage from './LandingPage.jsx';

export default function App() {
  const { lang, setLang, currency, t, fmt } = useI18n();
  const { user, isAdmin, ready: authReady, signOut } = useAuth();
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
  const [modalDish, setModalDish] = useState(null);
  const [openFaq, setOpenFaq] = useState(0);

  const RESERVATION_DRAFT_KEY = 'etoile.reservationDraft';
  const [form, setForm] = useState(() => {
    const fallback = {
      name: '', email: '', phone: '', date: '', time: '19:30',
      guests: '2 Guests', seating: 'Le Grand Salon', dishId: '', notes: ''
    };
    try {
      const saved = JSON.parse(localStorage.getItem(RESERVATION_DRAFT_KEY) || 'null');
      return saved && typeof saved === 'object' ? { ...fallback, ...saved } : fallback;
    } catch {
      return fallback;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(RESERVATION_DRAFT_KEY, JSON.stringify(form));
    } catch { /* storage unavailable */ }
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
  const categoryOptions = useMemo(() => [
    { value: 'All', label: t('all') },
    ...categories
  ], [categories, t]);
  const menu = useMemo(() => localizeMenu(lang, currency), [lang, currency, localizeMenu]);
  const spotlightDishes = useMemo(() => {
    const recommended = menu.filter((d) => d.chefRecommended);
    return recommended.length >= 2 ? recommended : menu.slice(0, 5);
  }, [menu]);

  const NAV = useMemo(() => [
    { id: 'lp-story', label: t('lpNavStory') },
    { id: 'table', label: t('navTable') },
    { id: 'menu', label: t('navMenu') },
    { id: 'visit', label: t('navVisit') },
    { id: 'reservations', label: t('navReservations') }
  ], [t]);

  useEffect(() => {
    if (category !== 'All' && !categories.some((c) => c.value === category)) {
      setCategory('All');
    }
  }, [categories, category]);

  useEffect(() => {
    if (!form.dishId && activeProducts.length) {
      setForm((current) => ({ ...current, dishId: activeProducts[0].id }));
    }
  }, [activeProducts, form.dishId]);

  useEffect(() => {
    if (spotlightIdx >= spotlightDishes.length) setSpotlightIdx(0);
  }, [spotlightDishes.length, spotlightIdx]);

  useEffect(() => {
    setStatus(getServiceStatus(new Date(), lang));
    const id = setInterval(() => setStatus(getServiceStatus(new Date(), lang)), 60000);
    return () => clearInterval(id);
  }, [lang]);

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

  const spotlight = spotlightDishes[spotlightIdx] || spotlightDishes[0] || menu[0];

  const filteredMenu = useMemo(() => {
    const q = query.trim().toLowerCase();
    return menu.filter((d) => {
      if (category !== 'All' && d.categoryKey !== category) return false;
      if (chefOnly && !d.chefRecommended) return false;
      if (glutenFreeOnly && !d.glutenFree) return false;
      if (q && !`${d.name} ${d.category} ${d.description} ${d.ingredients.join(' ')}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [menu, category, chefOnly, glutenFreeOnly, query]);

  const resetFilters = () => {
    setCategory('All');
    setChefOnly(false);
    setGlutenFreeOnly(false);
    setQuery('');
  };

  const providerLabel = provider === 'live'
    ? t('providerLive')
    : chatError ? t('providerHouseError') : isLive ? t('providerConnecting') : t('providerHouseIdle');

  return (
    <>
      <a href="#table" className="skip-link">{t('skipToContent')}</a>

      <Navbar
        restaurant={restaurant}
        navItems={NAV}
        activeSection={activeSection}
        theme={theme}
        toggleTheme={toggleTheme}
        cartCount={cartCount}
        openCart={openCart}
        onOpenChat={() => setChatOpen(true)}
        user={user}
        isAdmin={isAdmin}
        openAuth={openAuth}
        doSignOut={doSignOut}
        navOpen={navOpen}
        setNavOpen={setNavOpen}
      />

      <LandingPage
        onEnter={() => goTo('table')}
        onInspectDish={(dish) => setModalDish(dish)}
        restaurant={restaurant}
        menu={menu}
        status={status}
      />

      <div id="restaurant-app">
        <main id="main">
          <TableStageSection
            restaurant={restaurant}
            spotlightDishes={spotlightDishes}
            spotlight={spotlight}
            spotlightIdx={spotlightIdx}
            onSelectDish={setSpotlightIdx}
            webglOk={webglOk}
            reducedMotion={reducedMotion}
            tableViewMode={tableViewMode}
            onSetTableViewMode={setTableViewMode}
            onOpenChat={() => setChatOpen(true)}
            onAddToCart={addToCart}
            onReserveWith={reserveWith}
            onAskAbout={askAbout}
          />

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
                    <Search size={14} className="search-icon" aria-hidden="true" />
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
          </div>
        </footer>
      </div>

      <DishModal dish={modalDish} onClose={() => setModalDish(null)} onReserve={reserveWith} onAdd={addToCart} onAsk={askAbout} />

      <CartDrawer open={cartOpen} onClose={closeCart} onCheckout={() => setCheckoutOpen(true)} />
      <Checkout open={checkoutOpen} onClose={() => setCheckoutOpen(false)} />
      <AuthModal
        open={authModal.open}
        reason={authModal.reason}
        onClose={() => setAuthModal({ open: false, reason: '' })}
      />

      {!chatOpen && (
        <button type="button" className="launcher btn btn-primary" onClick={() => setChatOpen(true)}>
          {t('launchSommelier')}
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
