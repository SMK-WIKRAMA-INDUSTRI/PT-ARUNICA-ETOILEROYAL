import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, CalendarDays, Check, FolderKanban, LayoutDashboard,
  LogOut, Menu, Moon, Receipt, RefreshCw, Search, Settings, Sun,
  UtensilsCrossed, X
} from 'lucide-react';
import AuthModal from '../components/AuthModal.jsx';
import { imageFallbackUrl, imageFor } from '../foodImages.js';
import { useI18n } from '../i18n.jsx';
import { useAuth } from '../lib/auth.jsx';
import { useCatalog } from '../lib/catalog.jsx';
import {
  fetchAdminBookings, fetchAdminOrders, readLocalBookings,
  readLocalOrders, updateBookingStatusOnServer
} from '../lib/orders.js';
import { navigate } from '../lib/router.js';
import { isSupabaseConfigured, supabase } from '../lib/supabase.js';

const STATUS_LABEL = {
  pending: 'Pending', paid: 'Paid', 'demo-paid': 'Demo paid', failed: 'Failed',
  served: 'Served', cancelled: 'Cancelled', requested: 'Requested',
  confirmed: 'Confirmed', declined: 'Declined'
};

const rupiah = (value) => `Rp ${new Intl.NumberFormat('id-ID').format(Number(value) || 0)}`;

function mergeLocal(remote, local, key) {
  const byKey = new Map(remote.map((row) => [row[key], row]));
  for (const row of local) {
    const existing = byKey.get(row[key]);
    if (!existing || (row.status !== 'pending' && existing.status === 'pending')) byKey.set(row[key], row);
  }
  return [...byKey.values()].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

const splitList = (value) => String(value || '').split(/\n|,/).map((item) => item.trim()).filter(Boolean);
const slug = (value) => String(value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);

const blankCategory = { id: '', name: '', nameId: '', sortOrder: 0, active: true };
const blankProduct = {
  id: '', category: '', name: '', price: 0, imageUrl: '', dishType: '', tableIndex: null,
  chefRecommended: false, glutenFree: false, active: true, sortOrder: 0,
  weight: '', recommendedTemp: '', provenance: '', provenanceId: '',
  description: '', descriptionId: '', ingredients: [], ingredientsId: [],
  flavorProfile: '', flavorProfileId: '', pairing: '', pairingId: '', allergens: '', allergensId: ''
};

export default function AdminApp() {
  const { t, fmt, lang } = useI18n();
  const { user, isAdmin, ready: authReady, signOut } = useAuth();
  const catalog = useCatalog();
  const {
    profile, categories, products, source, syncError, ready: catalogReady,
    saveProfile, saveCategory, deleteCategory, saveProduct, deleteProduct,
    localizeDish, makeId
  } = catalog;

  const [section, setSection] = useState('overview');
  const [orders, setOrders] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState('');
  const toastTimer = useRef(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [orderQuery, setOrderQuery] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [orderSort, setOrderSort] = useState('newest');
  const [selectedOrder, setSelectedOrder] = useState(null);

  const [bookingQuery, setBookingQuery] = useState('');
  const [bookingStatusFilter, setBookingStatusFilter] = useState('all');
  const [selectedBooking, setSelectedBooking] = useState(null);

  const [categoryDraft, setCategoryDraft] = useState(blankCategory);
  const [productDraft, setProductDraft] = useState(blankProduct);
  const [profileDraft, setProfileDraft] = useState(profile);

  useEffect(() => { setProfileDraft(profile); }, [profile]);

  const notify = useCallback((message) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 3600);
  }, []);

  const load = useCallback(() => {
    setLoading(true);
    Promise.allSettled([fetchAdminOrders(), fetchAdminBookings()]).then(([remoteOrders, remoteBookings]) => {
      setOrders(mergeLocal(remoteOrders.status === 'fulfilled' ? remoteOrders.value : [], readLocalOrders(), 'orderRef'));
      setBookings(mergeLocal(remoteBookings.status === 'fulfilled' ? remoteBookings.value : [], readLocalBookings(), 'bookingRef'));
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    if (!isAdmin) return undefined;
    load();

    const onBookingsUpdated = () => load();
    const onStorage = (event) => {
      if (event.key === 'etoile.bookings' || event.key === 'etoile.orders') load();
    };
    window.addEventListener('etoile:bookings-updated', onBookingsUpdated);
    window.addEventListener('storage', onStorage);

    let channel = null;
    if (isSupabaseConfigured && supabase) {
      channel = supabase
        .channel('admin-bookings-live')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => load())
        .subscribe();
    }

    return () => {
      window.removeEventListener('etoile:bookings-updated', onBookingsUpdated);
      window.removeEventListener('storage', onStorage);
      if (channel && supabase) supabase.removeChannel(channel);
    };
  }, [isAdmin, load]);

  const paidOrders = useMemo(
    () => orders.filter((order) => ['paid', 'demo-paid', 'served'].includes(order.status)),
    [orders]
  );
  const revenue = useMemo(
    () => paidOrders.reduce((sum, order) => sum + (Number(order.subtotalIdr) || 0), 0),
    [paidOrders]
  );
  const pendingOrders = useMemo(
    () => orders.filter((order) => order.status === 'pending').length,
    [orders]
  );

  // Real computed chart metrics (never fabricated)
  const orderMix = useMemo(() => {
    const paidCount = paidOrders.length;
    const pendingCount = orders.filter((o) => o.status === 'pending').length;
    const failedCount = orders.filter((o) => ['failed', 'cancelled'].includes(o.status)).length;
    const total = Math.max(1, orders.length);
    return {
      total: orders.length,
      segments: [
        { key: 'paid', label: t('paidOrders'), count: paidCount, pct: (paidCount / total) * 100, color: '#4E9F6E' },
        { key: 'pending', label: t('pendingOrders'), count: pendingCount, pct: (pendingCount / total) * 100, color: '#C5A46D' },
        { key: 'failed', label: 'Failed / Cancelled', count: failedCount, pct: (failedCount / total) * 100, color: '#B25050' }
      ]
    };
  }, [orders, paidOrders.length, t]);

  const catalogMix = useMemo(() => {
    const maxCount = Math.max(1, ...categories.map((c) => products.filter((p) => p.category === c.id).length));
    return categories.map((c) => {
      const items = products.filter((p) => p.category === c.id);
      const avgEur = items.length ? items.reduce((s, p) => s + (Number(p.price) || 0), 0) / items.length : 0;
      return {
        id: c.id,
        label: lang === 'ID' ? (c.nameId || c.name) : c.name,
        count: items.length,
        avgEur,
        pct: (items.length / maxCount) * 100
      };
    });
  }, [categories, products, lang]);

  const filteredOrders = useMemo(() => {
    const q = orderQuery.trim().toLowerCase();
    const list = orders.filter((order) => {
      if (orderStatusFilter !== 'all' && order.status !== orderStatusFilter) return false;
      if (q && !`${order.orderRef} ${order.customerName} ${order.customerEmail}`.toLowerCase().includes(q)) return false;
      return true;
    });
    if (orderSort === 'highest') {
      return [...list].sort((a, b) => (Number(b.subtotalIdr) || 0) - (Number(a.subtotalIdr) || 0));
    }
    return list;
  }, [orders, orderQuery, orderStatusFilter, orderSort]);

  const filteredBookings = useMemo(() => {
    const q = bookingQuery.trim().toLowerCase();
    return bookings.filter((booking) => {
      if (bookingStatusFilter !== 'all' && (booking.status || 'requested') !== bookingStatusFilter) return false;
      if (q && !`${booking.guestName} ${booking.guestEmail} ${booking.seating} ${booking.bookingRef}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [bookings, bookingQuery, bookingStatusFilter]);

  const navItems = useMemo(() => [
    { id: 'overview', label: t('dashboard'), Icon: LayoutDashboard },
    { id: 'orders', label: t('ordersTab'), Icon: Receipt },
    { id: 'bookings', label: t('bookingsTab'), Icon: CalendarDays },
    { id: 'categories', label: t('categories'), Icon: FolderKanban },
    { id: 'products', label: t('products'), Icon: UtensilsCrossed },
    { id: 'settings', label: t('profileSettings'), Icon: Settings }
  ], [t]);

  const setProductField = (key, value) => setProductDraft((current) => ({ ...current, [key]: value }));

  const openNewCategory = () => setCategoryDraft({
    ...blankCategory,
    sortOrder: categories.length,
    nameId: ''
  });

  const openNewProduct = () => setProductDraft({
    ...blankProduct,
    category: categories[0]?.id || '',
    sortOrder: products.length
  });

  const submitProfile = async (event) => {
    event.preventDefault();
    try {
      await saveProfile(profileDraft);
      notify(t('saved'));
    } catch (error) { notify(error.message); }
  };

  const submitCategory = async (event) => {
    event.preventDefault();
    try {
      await saveCategory(categoryDraft);
      notify(t('saved'));
      openNewCategory();
    } catch (error) { notify(error.message); }
  };

  const removeCategory = async (row) => {
    if (!window.confirm(`${t('deleteConfirm')} ${row.name}?`)) return;
    try {
      await deleteCategory(row.id);
      if (categoryDraft.id === row.id) openNewCategory();
      notify(t('deleted'));
    } catch (error) { notify(error.message); }
  };

  const submitProduct = async (event) => {
    event.preventDefault();
    try {
      const id = productDraft.id || makeId(productDraft.name, products);
      await saveProduct({ ...productDraft, id });
      notify(t('saved'));
      openNewProduct();
    } catch (error) { notify(error.message); }
  };

  const removeProduct = async (row) => {
    if (!window.confirm(`${t('deleteConfirm')} ${row.name}?`)) return;
    try {
      await deleteProduct(row.id);
      if (productDraft.id === row.id) openNewProduct();
      notify(t('deleted'));
    } catch (error) { notify(error.message); }
  };

  const handleBookingStatus = async (bookingRef, nextStatus) => {
    await updateBookingStatusOnServer(bookingRef, nextStatus);
    setBookings((prev) => prev.map((b) => (b.bookingRef === bookingRef ? { ...b, status: nextStatus } : b)));
    setSelectedBooking((prev) => (prev && prev.bookingRef === bookingRef ? { ...prev, status: nextStatus } : prev));
    notify(t('saved'));
  };

  if (!authReady || !catalogReady) {
    return <div className="admin-loading">{t('loading')}</div>;
  }

  if (!isAdmin) {
    return (
      <div className="admin-gate">
        <div className="admin-gate-card">
          <p className="hero-eyebrow">{t('adminBadge')} · ÉTOILE ROYALE</p>
          <h1>{t('adminTitle')}</h1>
          <p className="modal-copy">{t('adminGateBody')}</p>
          <div className="actions">
            <button type="button" className="btn btn-primary btn-pill" onClick={() => setAuthOpen(true)}>{t('signIn')}</button>
            <button type="button" className="btn btn-quiet" onClick={() => navigate('site')}>{t('backToSite')}</button>
          </div>
        </div>
        <AuthModal open={authOpen} reason={t('adminGateReason')} onClose={() => setAuthOpen(false)} />
      </div>
    );
  }

  const renderOrders = (rows, interactive = false) => (
    <div className="admin-list">
      {rows.length ? rows.map((order) => (
        <article
          className={`admin-row ${interactive ? 'is-interactive' : ''} ${selectedOrder?.orderRef === order.orderRef ? 'is-selected' : ''}`}
          key={order.orderRef}
          onClick={interactive ? () => setSelectedOrder(order) : undefined}
        >
          <div className="admin-row-main">
            <b>{order.orderRef}</b>
            <span className="meta">{order.customerName} · {order.customerEmail}</span>
            <span className="meta">{new Date(order.createdAt).toLocaleString()}</span>
            <span className="meta">{(order.items || []).map((item) => `${item.qty}× ${item.name}`).join(', ')}</span>
          </div>
          <div className="admin-row-side">
            <b>{rupiah(order.subtotalIdr)}</b>
            <span className={`status-badge status-${String(order.status).replace(/[^a-z]/g, '')}`}>{STATUS_LABEL[order.status] || order.status}</span>
          </div>
        </article>
      )) : <p className="admin-empty">{orders.length ? t('noMatchingRecords') : t('noOrders')}</p>}
    </div>
  );

  const renderBookings = (rows, interactive = false) => (
    <div className="admin-list">
      {rows.length ? rows.map((booking) => (
        <article
          className={`admin-row ${interactive ? 'is-interactive' : ''} ${selectedBooking?.bookingRef === booking.bookingRef ? 'is-selected' : ''}`}
          key={booking.bookingRef}
          onClick={interactive ? () => setSelectedBooking(booking) : undefined}
        >
          <div className="admin-row-main">
            <b>{booking.guestName}</b>
            <span className="meta">{booking.guestEmail} · {booking.guestPhone}</span>
            <span className="meta">{booking.bookingDate} · {booking.bookingTime} · {booking.guests}</span>
            <span className="meta">{booking.seating}{booking.dishId ? ` · ${localizeDish({ id: booking.dishId, name: booking.dishId }, lang).name}` : ''}</span>
          </div>
          <div className="admin-row-side">
            <span className={`status-badge status-${booking.status || 'requested'}`}>{STATUS_LABEL[booking.status] || 'Requested'}</span>
          </div>
        </article>
      )) : <p className="admin-empty">{bookings.length ? t('noMatchingRecords') : t('noBookings')}</p>}
    </div>
  );

  return (
    <div className="admin-shell">
      <aside className={`admin-sidebar ${mobileNavOpen ? 'is-open' : ''}`}>
        <div className="admin-brand">
          <span className="admin-brand-mark" aria-hidden="true">✦</span>
          <span>
            <b>{profile.name}</b>
            <small>{t('adminBadge')} · {t('dashboard')}</small>
          </span>
        </div>
        <nav aria-label={t('dashboard')} className="admin-nav">
          {navItems.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              className={section === id ? 'is-active' : ''}
              aria-current={section === id ? 'page' : undefined}
              onClick={() => { setSection(id); setMobileNavOpen(false); }}
            >
              <Icon size={16} aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="admin-sidebar-foot">
          <span className="meta">{t('signedInAs')}<br /><b>{user?.email}</b></span>
          <button type="button" className="btn btn-quiet btn-sm btn-wide" onClick={navigateSite}>
            <ArrowLeft size={14} aria-hidden="true" />
            <span>{t('backToSite')}</span>
          </button>
          <button type="button" className="btn btn-quiet btn-sm btn-wide" onClick={async () => { await signOut(); navigate('site'); }}>
            <LogOut size={14} aria-hidden="true" />
            <span>{t('signOut')}</span>
          </button>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <button type="button" className="btn btn-quiet btn-sm admin-menu-toggle" aria-expanded={mobileNavOpen} onClick={() => setMobileNavOpen(!mobileNavOpen)}>
            {mobileNavOpen ? <X size={15} aria-hidden="true" /> : <Menu size={15} aria-hidden="true" />}
            <span>{mobileNavOpen ? t('close') : t('menuButton')}</span>
          </button>
          <div className="admin-topbar-title">
            <span className="hero-eyebrow">{t('adminBadge')} CONSOLE</span>
            <b>{navItems.find((item) => item.id === section)?.label}</b>
          </div>
          <div className="admin-topbar-actions">
            <span className="admin-source" title={t('storageSource')}>{source === 'supabase' ? 'Supabase' : source === 'demo' ? t('demoData') : 'Local'}</span>
<<<<<<< HEAD
            <button type="button" className="btn btn-quiet btn-sm" onClick={toggleTheme} aria-pressed={theme === 'dark'}>
              {theme === 'dark' ? <Sun size={14} aria-hidden="true" /> : <Moon size={14} aria-hidden="true" />}
              <span>{theme === 'dark' ? t('light') : t('dark')}</span>
            </button>
            <button type="button" className="btn btn-quiet btn-sm" onClick={load}>
              <RefreshCw size={14} className={loading ? 'spin' : ''} aria-hidden="true" />
              <span>{t('refresh')}</span>
            </button>
=======
            <button type="button" className="btn btn-quiet btn-sm" onClick={load}>{loading ? '…' : `↻ ${t('refresh')}`}</button>
>>>>>>> fbcd56735a6c91bea21d9616d926f829fa72b068
          </div>
        </header>

        <main className="admin-content">
          {syncError && <p className="notice admin-notice">{syncError}</p>}

          {section === 'overview' && (
            <>
              <div className="admin-page-head">
                <div>
                  <p className="hero-eyebrow">{t('overviewEyebrow')}</p>
                  <h1 className="h2">{t('dashboard')}</h1>
                  <p className="lede">{t('dashboardLede')}</p>
                </div>
              </div>

              <div className="admin-stat-grid">
                <div className="admin-stat"><span>{t('revenue')}</span><b>{rupiah(revenue)}</b></div>
                <div className="admin-stat"><span>{t('paidOrders')}</span><b>{paidOrders.length}</b></div>
                <div className="admin-stat"><span>{t('pendingOrders')}</span><b>{pendingOrders}</b></div>
                <div className="admin-stat"><span>{t('bookingRequests')}</span><b>{bookings.length}</b></div>
                <div className="admin-stat"><span>{t('products')}</span><b>{products.length}</b></div>
                <div className="admin-stat"><span>{t('categories')}</span><b>{categories.length}</b></div>
              </div>

              <div className="admin-columns">
                <section className="admin-card">
                  <div className="admin-card-head">
                    <h2>{t('revenueBreakdown')}</h2>
                    <span className="meta">{orderMix.total} {t('ordersTab').toLowerCase()}</span>
                  </div>
                  <div className="admin-chart-bar" role="img" aria-label={t('revenueBreakdown')}>
                    {orderMix.total > 0 ? orderMix.segments.map((seg) => seg.count > 0 && (
                      <span key={seg.key} style={{ width: `${seg.pct}%`, background: seg.color }} title={`${seg.label}: ${seg.count}`} />
                    )) : <span style={{ width: '100%', background: 'var(--line)' }} />}
                  </div>
                  <ul className="admin-chart-legend">
                    {orderMix.segments.map((seg) => (
                      <li key={seg.key}>
                        <span className="legend-dot" style={{ background: seg.color }} />
                        <span>{seg.label}</span>
                        <b>{seg.count}</b>
                      </li>
                    ))}
                  </ul>
                </section>

                <section className="admin-card">
                  <div className="admin-card-head">
                    <h2>{t('catalogMix')}</h2>
                    <span className="meta">{products.length} {t('products').toLowerCase()}</span>
                  </div>
                  <div className="admin-bar-list">
                    {catalogMix.map((cat) => (
                      <div key={cat.id} className="admin-bar-row">
                        <div className="admin-bar-meta">
                          <span>{cat.label}</span>
                          <small>{cat.count} · avg {fmt(cat.avgEur)}</small>
                        </div>
                        <div className="admin-bar-track">
                          <span style={{ width: `${cat.pct}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              <div className="admin-columns">
                <section className="admin-card">
                  <div className="admin-card-head"><h2>{t('recentOrders')}</h2><button type="button" className="link-button" onClick={() => setSection('orders')}>{t('viewAll')} →</button></div>
                  {renderOrders(orders.slice(0, 3), false)}
                </section>
                <section className="admin-card">
                  <div className="admin-card-head"><h2>{t('recentBookings')}</h2><button type="button" className="link-button" onClick={() => setSection('bookings')}>{t('viewAll')} →</button></div>
                  {renderBookings(bookings.slice(0, 3), false)}
                </section>
              </div>

              <div className="admin-card">
                <h2>{t('quickActions')}</h2>
                <div className="actions">
                  <button type="button" className="btn btn-primary" onClick={() => setSection('products')}>+ {t('newProduct')}</button>
                  <button type="button" className="btn btn-quiet" onClick={() => setSection('categories')}>+ {t('newCategory')}</button>
                  <button type="button" className="btn btn-quiet" onClick={() => setSection('settings')}>{t('editProfile')}</button>
                </div>
              </div>
            </>
          )}

          {section === 'orders' && (
            <div className={`admin-split ${selectedOrder ? 'wide' : ''}`}>
              <section className="admin-card">
                <div className="admin-card-head">
                  <h1 className="h2">{t('ordersTab')}</h1>
                  <button type="button" className="btn btn-quiet btn-sm" onClick={load}>{t('refresh')}</button>
                </div>
                <div className="admin-toolbar">
                  <div className="search-wrap admin-search-wrap">
                    <Search size={14} className="search-icon" aria-hidden="true" />
                    <input className="search" value={orderQuery} onChange={(e) => setOrderQuery(e.target.value)} placeholder={t('searchOrders')} aria-label={t('searchOrders')} />
                  </div>
                  <select className="admin-select" value={orderStatusFilter} onChange={(e) => setOrderStatusFilter(e.target.value)} aria-label={t('status')}>
                    <option value="all">{t('allStatuses')}</option>
                    <option value="paid">Paid</option>
                    <option value="demo-paid">Demo paid</option>
                    <option value="pending">Pending</option>
                    <option value="failed">Failed</option>
                  </select>
                  <select className="admin-select" value={orderSort} onChange={(e) => setOrderSort(e.target.value)} aria-label="Sort">
                    <option value="newest">{t('sortNewest')}</option>
                    <option value="highest">{t('sortHighest')}</option>
                  </select>
                </div>
                {renderOrders(filteredOrders, true)}
              </section>

              {selectedOrder && (
                <aside className="admin-card admin-detail-panel">
                  <div className="admin-card-head">
                    <h2>{t('orderDetails')}</h2>
                    <button type="button" className="btn btn-quiet btn-sm" onClick={() => setSelectedOrder(null)} aria-label={t('closeDetails')}>
                      <X size={14} aria-hidden="true" />
                    </button>
                  </div>
                  <dl className="facts">
                    <div><dt>{t('orderRef')}</dt><dd><code>{selectedOrder.orderRef}</code></dd></div>
                    <div><dt>{t('guest')}</dt><dd>{selectedOrder.customerName}</dd></div>
                    <div><dt>{t('email')}</dt><dd>{selectedOrder.customerEmail}</dd></div>
                    <div><dt>{t('phone')}</dt><dd>{selectedOrder.customerPhone}</dd></div>
                    <div><dt>{t('status')}</dt><dd><span className={`status-badge status-${String(selectedOrder.status).replace(/[^a-z]/g, '')}`}>{STATUS_LABEL[selectedOrder.status] || selectedOrder.status}</span></dd></div>
                    <div><dt>{t('total')}</dt><dd><b>{rupiah(selectedOrder.subtotalIdr)}</b></dd></div>
                  </dl>
                  <div>
                    <h3 className="label">{t('itemsOrdered')}</h3>
                    <ul className="admin-detail-items">
                      {(selectedOrder.items || []).map((item, idx) => (
                        <li key={`${item.id}-${idx}`}>
                          <span>{item.qty}× {item.name}</span>
                          <b>{rupiah((item.unitPriceIdr || 0) * (item.qty || 1))}</b>
                        </li>
                      ))}
                    </ul>
                  </div>
                  {selectedOrder.notes && (
                    <p className="meta">{t('notes')}: {selectedOrder.notes}</p>
                  )}
                </aside>
              )}
            </div>
          )}

          {section === 'bookings' && (
            <div className={`admin-split ${selectedBooking ? 'wide' : ''}`}>
              <section className="admin-card">
                <div className="admin-card-head">
                  <h1 className="h2">{t('bookingsTab')}</h1>
                  <button type="button" className="btn btn-quiet btn-sm" onClick={load}>{t('refresh')}</button>
                </div>
                <div className="admin-toolbar">
                  <div className="search-wrap admin-search-wrap">
                    <Search size={14} className="search-icon" aria-hidden="true" />
                    <input className="search" value={bookingQuery} onChange={(e) => setBookingQuery(e.target.value)} placeholder={t('searchBookings')} aria-label={t('searchBookings')} />
                  </div>
                  <select className="admin-select" value={bookingStatusFilter} onChange={(e) => setBookingStatusFilter(e.target.value)} aria-label={t('status')}>
                    <option value="all">{t('allStatuses')}</option>
                    <option value="requested">Requested</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="declined">Declined</option>
                  </select>
                </div>
                {renderBookings(filteredBookings, true)}
              </section>

              {selectedBooking && (
                <aside className="admin-card admin-detail-panel">
                  <div className="admin-card-head">
                    <h2>{t('bookingDetails')}</h2>
                    <button type="button" className="btn btn-quiet btn-sm" onClick={() => setSelectedBooking(null)} aria-label={t('closeDetails')}>
                      <X size={14} aria-hidden="true" />
                    </button>
                  </div>
                  <dl className="facts">
                    <div><dt>Ref</dt><dd><code>{selectedBooking.bookingRef}</code></dd></div>
                    <div><dt>{t('guest')}</dt><dd>{selectedBooking.guestName}</dd></div>
                    <div><dt>{t('email')}</dt><dd>{selectedBooking.guestEmail}</dd></div>
                    <div><dt>{t('phone')}</dt><dd>{selectedBooking.guestPhone}</dd></div>
                    <div><dt>{t('when')}</dt><dd>{selectedBooking.bookingDate} · {selectedBooking.bookingTime}</dd></div>
                    <div><dt>{t('party')}</dt><dd>{selectedBooking.guests}</dd></div>
                    <div><dt>{t('seating')}</dt><dd>{selectedBooking.seating}</dd></div>
                    <div><dt>{t('status')}</dt><dd><span className={`status-badge status-${selectedBooking.status || 'requested'}`}>{STATUS_LABEL[selectedBooking.status] || 'Requested'}</span></dd></div>
                  </dl>
                  {selectedBooking.notes && <p className="meta">{t('notes')}: {selectedBooking.notes}</p>}
                  <div className="actions">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => handleBookingStatus(selectedBooking.bookingRef, 'confirmed')}>
                      <Check size={14} aria-hidden="true" />
                      <span>{t('confirmBooking')}</span>
                    </button>
                    <button type="button" className="btn btn-quiet btn-sm" onClick={() => handleBookingStatus(selectedBooking.bookingRef, 'declined')}>
                      <X size={14} aria-hidden="true" />
                      <span>{t('declineBooking')}</span>
                    </button>
                  </div>
                </aside>
              )}
            </div>
          )}

          {section === 'categories' && (
            <div className="admin-split">
              <section className="admin-card">
                <div className="admin-card-head"><h1 className="h2">{t('categories')}</h1><button type="button" className="btn btn-primary btn-sm" onClick={openNewCategory}>+ {t('newCategory')}</button></div>
                <div className="admin-table">
                  {categories.map((row) => (
                    <div className="admin-table-row admin-table-row--no-thumb" key={row.id}>
                      <div>
                        <b>{row.name}</b>
                        <span className="meta">{row.nameId || '—'} · {row.id}</span>
                      </div>
                      <span className={`status-badge ${row.active ? 'status-paid' : 'status-cancelled'}`}>{row.active ? t('active') : t('inactive')}</span>
                      <div className="admin-row-actions">
                        <button type="button" className="link-button" onClick={() => setCategoryDraft(row)}>{t('edit')}</button>
                        <button type="button" className="link-button danger" onClick={() => removeCategory(row)}>{t('remove')}</button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
              <section className="admin-card">
                <h2>{categoryDraft.id ? t('editCategory') : t('newCategory')}</h2>
                <form className="admin-form" onSubmit={submitCategory}>
                  <label className="field"><span>{t('categoryId')}</span>
                    <input value={categoryDraft.id} disabled={Boolean(categoryDraft.id)} onChange={(e) => setCategoryDraft({ ...categoryDraft, id: slug(e.target.value) })} required />
                  </label>
                  <label className="field"><span>{t('categoryName')}</span>
                    <input value={categoryDraft.name} onChange={(e) => {
                      const name = e.target.value;
                      setCategoryDraft((current) => ({ ...current, name, id: current.id || slug(name) }));
                    }} required />
                  </label>
                  <label className="field"><span>{t('categoryNameId')}</span>
                    <input value={categoryDraft.nameId} onChange={(e) => setCategoryDraft({ ...categoryDraft, nameId: e.target.value })} />
                  </label>
                  <label className="field"><span>{t('sortOrder')}</span>
                    <input type="number" value={categoryDraft.sortOrder} onChange={(e) => setCategoryDraft({ ...categoryDraft, sortOrder: Number(e.target.value) })} />
                  </label>
                  <label className="check-field"><input type="checkbox" checked={categoryDraft.active} onChange={(e) => setCategoryDraft({ ...categoryDraft, active: e.target.checked })} /> {t('active')}</label>
                  <div className="actions">
                    <button type="submit" className="btn btn-primary">{t('save')}</button>
                    <button type="button" className="btn btn-quiet" onClick={openNewCategory}>{t('cancel')}</button>
                  </div>
                </form>
              </section>
            </div>
          )}

          {section === 'products' && (
            <div className="admin-split wide">
              <section className="admin-card">
                <div className="admin-card-head"><h1 className="h2">{t('products')}</h1><button type="button" className="btn btn-primary btn-sm" onClick={openNewProduct}>+ {t('newProduct')}</button></div>
                <div className="admin-table">
                  {products.map((row, index) => (
                    <div className="admin-table-row" key={row.id}>
                      <img
                        className="admin-thumb"
                        src={imageFor(row, index)}
                        alt="" width="72" height="56" loading="lazy"
                        onError={(event) => { event.currentTarget.src = imageFallbackUrl(); }}
                      />
                      <div>
                        <b>{row.name}</b>
                        <span className="meta">{row.id} · {categories.find((c) => c.id === row.category)?.name || row.category}</span>
                      </div>
                      <b className="admin-price">{fmt(row.price)}</b>
                      <span className={`status-badge ${row.active ? 'status-paid' : 'status-cancelled'}`}>{row.active ? t('active') : t('inactive')}</span>
                      <div className="admin-row-actions">
                        <button type="button" className="link-button" onClick={() => setProductDraft(row)}>{t('edit')}</button>
                        <button type="button" className="link-button danger" onClick={() => removeProduct(row)}>{t('remove')}</button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
              <section className="admin-card">
                <h2>{productDraft.id ? t('editProduct') : t('newProduct')}</h2>
                <form className="admin-form" onSubmit={submitProduct}>
                  <div className="admin-form-grid">
                    <label className="field"><span>{t('productName')}</span>
                      <input value={productDraft.name} onChange={(e) => setProductField('name', e.target.value)} required />
                    </label>
                    <label className="field"><span>{t('productId')}</span>
                      <input value={productDraft.id} disabled={Boolean(productDraft.id)} placeholder={t('autoGenerated')} onChange={(e) => setProductField('id', slug(e.target.value))} />
                    </label>
                    <label className="field"><span>{t('category')}</span>
                      <select value={productDraft.category} onChange={(e) => setProductField('category', e.target.value)} required>
                        <option value="">—</option>
                        {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </label>
                    <label className="field"><span>{t('priceEur')}</span>
                      <input type="number" min="0" step="0.01" value={productDraft.price} onChange={(e) => setProductField('price', Number(e.target.value))} required />
                    </label>
                    <label className="field admin-span-2"><span>{t('imageUrl')}</span>
                      <input value={productDraft.imageUrl} placeholder="https://…" onChange={(e) => setProductField('imageUrl', e.target.value)} />
                    </label>
                    <label className="field"><span>{t('dishType')}</span>
                      <input value={productDraft.dishType} placeholder="wagyu, tomahawk…" onChange={(e) => setProductField('dishType', e.target.value)} />
                    </label>
                    <label className="field"><span>{t('sortOrder')}</span>
                      <input type="number" value={productDraft.sortOrder} onChange={(e) => setProductField('sortOrder', Number(e.target.value))} />
                    </label>
                    <label className="field admin-span-2"><span>{t('description')}</span>
                      <textarea rows="2" value={productDraft.description} onChange={(e) => setProductField('description', e.target.value)} />
                    </label>
                    <label className="field admin-span-2"><span>{t('descriptionId')}</span>
                      <textarea rows="2" value={productDraft.descriptionId} onChange={(e) => setProductField('descriptionId', e.target.value)} />
                    </label>
                    <label className="field"><span>{t('weight')}</span><input value={productDraft.weight} onChange={(e) => setProductField('weight', e.target.value)} /></label>
                    <label className="field"><span>{t('preparation')}</span><input value={productDraft.recommendedTemp} onChange={(e) => setProductField('recommendedTemp', e.target.value)} /></label>
                    <label className="field admin-span-2"><span>{t('provenance')}</span><input value={productDraft.provenance} onChange={(e) => setProductField('provenance', e.target.value)} /></label>
                    <label className="field admin-span-2"><span>{t('ingredients')} ({t('onePerLine')})</span>
                      <textarea rows="3" value={productDraft.ingredients.join('\n')} onChange={(e) => setProductField('ingredients', splitList(e.target.value))} />
                    </label>
                    <label className="check-field"><input type="checkbox" checked={productDraft.chefRecommended} onChange={(e) => setProductField('chefRecommended', e.target.checked)} /> {t('chefsChoice')}</label>
                    <label className="check-field"><input type="checkbox" checked={productDraft.glutenFree} onChange={(e) => setProductField('glutenFree', e.target.checked)} /> {t('glutenFree')}</label>
                    <label className="check-field"><input type="checkbox" checked={productDraft.active} onChange={(e) => setProductField('active', e.target.checked)} /> {t('active')}</label>
                  </div>
                  <div className="admin-preview">
                    <img
                      src={imageFor(productDraft, products.length)}
                      alt="" width="240" height="150"
                      onError={(event) => { event.currentTarget.src = imageFallbackUrl(); }}
                    />
                    <span className="meta">{t('imagePreviewNote')}</span>
                  </div>
                  <div className="actions">
                    <button type="submit" className="btn btn-primary">{t('save')}</button>
                    <button type="button" className="btn btn-quiet" onClick={openNewProduct}>{t('cancel')}</button>
                  </div>
                </form>
              </section>
            </div>
          )}

          {section === 'settings' && (
            <section className="admin-card admin-settings">
              <div className="admin-card-head">
                <div><h1 className="h2">{t('profileSettings')}</h1><p className="lede">{t('profileLede')}</p></div>
                <span className="admin-source">{source === 'supabase' ? 'Supabase' : source === 'demo' ? t('demoData') : 'Local'}</span>
              </div>
              <form className="admin-form" onSubmit={submitProfile}>
                <div className="admin-form-grid">
                  <label className="field"><span>{t('restaurantName')}</span><input value={profileDraft.name} onChange={(e) => setProfileDraft({ ...profileDraft, name: e.target.value })} required /></label>
                  <label className="field"><span>{t('email')}</span><input type="email" value={profileDraft.email} onChange={(e) => setProfileDraft({ ...profileDraft, email: e.target.value })} /></label>
                  <label className="field admin-span-2"><span>{t('tagline')}</span><input value={profileDraft.tagline} onChange={(e) => setProfileDraft({ ...profileDraft, tagline: e.target.value })} /></label>
                  <label className="field admin-span-2"><span>{t('taglineId')}</span><input value={profileDraft.taglineId} onChange={(e) => setProfileDraft({ ...profileDraft, taglineId: e.target.value })} /></label>
                  <label className="field admin-span-2"><span>{t('address')}</span><input value={profileDraft.address} onChange={(e) => setProfileDraft({ ...profileDraft, address: e.target.value })} /></label>
                  <label className="field"><span>{t('phone')}</span><input value={profileDraft.phone} onChange={(e) => setProfileDraft({ ...profileDraft, phone: e.target.value })} /></label>
                  <label className="field"><span>{t('heroImage')}</span><input value={profileDraft.heroImage} placeholder="https://…" onChange={(e) => setProfileDraft({ ...profileDraft, heroImage: e.target.value })} /></label>
                  <label className="field admin-span-2"><span>{t('dressCode')}</span><textarea rows="2" value={profileDraft.dressCode} onChange={(e) => setProfileDraft({ ...profileDraft, dressCode: e.target.value })} /></label>
                  <label className="field admin-span-2"><span>{t('dressCodeId')}</span><textarea rows="2" value={profileDraft.dressCodeId} onChange={(e) => setProfileDraft({ ...profileDraft, dressCodeId: e.target.value })} /></label>
                </div>
                <div className="actions"><button type="submit" className="btn btn-primary">{t('saveChanges')}</button></div>
              </form>
            </section>
          )}
        </main>
      </div>

      {toast && <div className="toast admin-toast" role="status">{toast}</div>}
    </div>
  );
}

function navigateSite() {
  navigate('site');
}
