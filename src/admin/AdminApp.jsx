import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import AuthModal from '../components/AuthModal.jsx';
import { imageFallbackUrl, imageFor } from '../foodImages.js';
import { useI18n } from '../i18n.jsx';
import { ADMIN_DICT } from './adminI18n.js';
import { useAuth } from '../lib/auth.jsx';
import { useCatalog } from '../lib/catalog.jsx';
import {
  fetchAdminBookings,
  fetchAdminOrders,
  readLocalBookings,
  readLocalOrders,
  syncLocalToSupabase,
  updateBookingStatus,
  updateOrderStatus,
  writeLocalBookings,
  writeLocalOrders
} from '../lib/orders.js';
import { navigate } from '../lib/router.js';
import { isSupabaseConfigured, supabase } from '../lib/supabase.js';
import { clearLocalActivityLogs, loadActivityLogs, logUserActivity } from '../lib/activityLog.js';
import { triggerManualSeatReset, useSeatStats } from '../lib/seats.js';
import AdminCharts from './AdminCharts.jsx';
import {
  IconActivity,
  IconArrowRight,
  IconBookings,
  IconCategories,
  IconCheckCircle,
  IconChevronLeft,
  IconClock,
  IconClose,
  IconCrown,
  IconDashboard,
  IconDownload,
  IconExternalLink,
  IconGlobe,
  IconLogOut,
  IconMenu,
  IconOrders,
  IconPlus,
  IconProducts,
  IconReset,
  IconRevenue,
  IconSearch,
  IconSeats,
  IconSettings,
  IconSync,
} from './AdminIcons.jsx';

const STATUS_LABEL = {
  pending: 'Menunggu', paid: 'Lunas', 'demo-paid': 'Demo Lunas', failed: 'Gagal',
  served: 'Disajikan', cancelled: 'Batal', requested: 'Proses',
  confirmed: 'Terima', declined: 'Tolak'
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
  const { t, fmt, lang, setLang } = useI18n();
  const a = ADMIN_DICT[lang === 'EN' ? 'EN' : 'ID'] || ADMIN_DICT.ID;
  const { user, isAdmin, ready: authReady, signOut } = useAuth();
  const catalog = useCatalog();
  const {
    profile, categories, products, source, syncError, ready: catalogReady,
    saveProfile, saveCategory, deleteCategory, saveProduct, deleteProduct,
    localizeDish, makeId
  } = catalog;

  const [section, setSection] = useState('overview');
  const [orders, setOrders] = useState([]);
  const [orderFilter, setOrderFilter] = useState('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [updatingOrderRef, setUpdatingOrderRef] = useState('');
  const [bookings, setBookings] = useState([]);
  const [updatingBookingRef, setUpdatingBookingRef] = useState('');
  const [qrTableNo, setQrTableNo] = useState('1');
  const [seatsPerTable, setSeatsPerTable] = useState(4);
  const [tableQrUrl, setTableQrUrl] = useState('');
  const [activities, setActivities] = useState([]);
  const [activityFilter, setActivityFilter] = useState('all');
  const [activitySearch, setActivitySearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [remoteError, setRemoteError] = useState('');
  const [toast, setToast] = useState('');
  const toastTimer = useRef(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [categoryDraft, setCategoryDraft] = useState(blankCategory);
  const [productDraft, setProductDraft] = useState(blankProduct);
  const [profileDraft, setProfileDraft] = useState(profile);

  useEffect(() => { setProfileDraft(profile); }, [profile]);

  const tableOrderLink = useMemo(() => {
    const clean = String(qrTableNo || '1').trim() || '1';
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://ptarunica-etoile.vercel.app';
    return `${origin}/?table=${encodeURIComponent(clean)}`;
  }, [qrTableNo]);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(tableOrderLink, {
      width: 220,
      margin: 1,
      color: { dark: '#11100f', light: '#ffffff' }
    }).then((url) => {
      if (!cancelled) setTableQrUrl(url);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [tableOrderLink]);

  const notify = useCallback((message) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 3600);
  }, []);

  const load = useCallback((syncUp = false) => {
    setLoading(true);
    setRemoteError('');
    Promise.allSettled([fetchAdminOrders(), fetchAdminBookings(), loadActivityLogs(500)]).then(async ([remoteOrders, remoteBookings, logs]) => {
      if (remoteOrders.status === 'rejected') setRemoteError(remoteOrders.reason?.message || 'Failed to load orders from Supabase.');
      else if (remoteBookings.status === 'rejected') setRemoteError(remoteBookings.reason?.message || 'Failed to load bookings from Supabase.');

      const remoteOrdersList = remoteOrders.status === 'fulfilled' ? remoteOrders.value : [];
      const remoteBookingsList = remoteBookings.status === 'fulfilled' ? remoteBookings.value : [];

      if (syncUp && user && !user.isDemo && isSupabaseConfigured) {
        const { pushedOrders, pushedBookings } = await syncLocalToSupabase(user, remoteOrdersList, remoteBookingsList);
        if (pushedOrders || pushedBookings) {
          notify(lang === 'ID'
            ? `Sinkronisasi selesai: +${pushedOrders} order, +${pushedBookings} booking ke Supabase`
            : `Synced +${pushedOrders} orders, +${pushedBookings} bookings to Supabase`);
        }
      }

      const mergedOrders = mergeLocal(remoteOrdersList, readLocalOrders(), 'orderRef');
      const mergedBookings = mergeLocal(remoteBookingsList, readLocalBookings(), 'bookingRef');
      setOrders(mergedOrders);
      setBookings(mergedBookings);
      writeLocalOrders(mergedOrders);
      writeLocalBookings(mergedBookings);
      setActivities(logs.status === 'fulfilled' ? logs.value : []);
      setLoading(false);
    });
  }, [user, lang, notify]);

  useEffect(() => {
    if (!isAdmin) return undefined;
    load(true);

    const onBookingsUpdated = () => load(false);
    const onActivitiesUpdated = () => loadActivityLogs(120).then(setActivities);
    const onStorage = (event) => {
      if (event.key === 'etoile.bookings' || event.key === 'etoile.orders') load(false);
      if (event.key === 'etoile.activities') onActivitiesUpdated();
    };
    window.addEventListener('etoile:bookings-updated', onBookingsUpdated);
    window.addEventListener('etoile:activities-updated', onActivitiesUpdated);
    window.addEventListener('storage', onStorage);

    let channel = null;
    if (isSupabaseConfigured && supabase) {
      channel = supabase
        .channel('admin-live-sync')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => load(false))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => load(false))
        .subscribe();
    }

    return () => {
      window.removeEventListener('etoile:bookings-updated', onBookingsUpdated);
      window.removeEventListener('etoile:activities-updated', onActivitiesUpdated);
      window.removeEventListener('storage', onStorage);
      if (channel && supabase) supabase.removeChannel(channel);
    };
  }, [isAdmin, load]);

  const paidOrders = orders.filter((order) => ['paid', 'demo-paid', 'served'].includes(order.status));
  const revenue = paidOrders.reduce((sum, order) => sum + (Number(order.subtotalIdr) || 0), 0);
  const pendingOrders = orders.filter((order) => order.status === 'pending').length;
  const seatStats = useSeatStats(profile.totalSeats, bookings, profile.seatResetHour ?? 21);

  const [recentOrderTab, setRecentOrderTab] = useState('all');
  const [recentBookingTab, setRecentBookingTab] = useState('all');

  const navGroups = useMemo(() => [
    {
      title: a.navGroupOperations,
      items: [
        { id: 'overview', label: a.navOverview, Icon: IconDashboard },
        { id: 'orders', label: a.navOrders, Icon: IconOrders, badge: pendingOrders > 0 ? pendingOrders : orders.length, badgeTone: pendingOrders > 0 ? 'alert' : 'neutral' },
        { id: 'bookings', label: a.navBookings, Icon: IconBookings, badge: bookings.length },
        { id: 'activity', label: a.navActivity, Icon: IconActivity, badge: activities.length },
      ],
    },
    {
      title: a.navGroupCatalog,
      items: [
        { id: 'categories', label: a.navCategories, Icon: IconCategories, badge: categories.length },
        { id: 'products', label: a.navProducts, Icon: IconProducts, badge: products.length },
      ],
    },
    {
      title: a.navGroupSystem,
      items: [
        { id: 'settings', label: a.navSettings, Icon: IconSettings },
      ],
    },
  ], [a, pendingOrders, orders.length, bookings.length, activities.length, categories.length, products.length]);

  const navItems = useMemo(() => navGroups.flatMap((g) => g.items), [navGroups]);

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
      notify(a.saved);
    } catch (error) { notify(error.message); }
  };

  const submitCategory = async (event) => {
    event.preventDefault();
    try {
      await saveCategory(categoryDraft);
      notify(a.saved);
      openNewCategory();
    } catch (error) { notify(error.message); }
  };

  const removeCategory = async (row) => {
    const displayName = lang === 'ID' ? (row.nameId || row.name) : row.name;
    if (!window.confirm(`${a.deleteConfirm} ${displayName}?`)) return;
    try {
      await deleteCategory(row.id);
      if (categoryDraft.id === row.id) openNewCategory();
      notify(a.deleted);
    } catch (error) { notify(error.message); }
  };

  const submitProduct = async (event) => {
    event.preventDefault();
    try {
      const id = productDraft.id || makeId(productDraft.name, products);
      await saveProduct({ ...productDraft, id });
      notify(a.saved);
      openNewProduct();
    } catch (error) { notify(error.message); }
  };

  const removeProduct = async (row) => {
    const displayName = localizeDish(row, lang).name;
    if (!window.confirm(`${a.deleteConfirm} ${displayName}?`)) return;
    try {
      await deleteProduct(row.id);
      if (productDraft.id === row.id) openNewProduct();
      notify(a.deleted);
    } catch (error) { notify(error.message); }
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
            <button type="button" className="btn btn-primary" onClick={() => setAuthOpen(true)}>{t('signIn')}</button>
            <button type="button" className="btn btn-quiet" onClick={() => navigate('site')}>{t('backToSite')}</button>
          </div>
        </div>
        <AuthModal open={authOpen} reason={t('adminGateReason')} onClose={() => setAuthOpen(false)} />
      </div>
    );
  }

  const changeOrderStatus = async (order, nextStatus) => {
    if (!order?.orderRef || order.status === nextStatus) return;
    if (nextStatus === 'cancelled' && !window.confirm(`Batalkan pesanan ${order.orderRef}?`)) return;
    setUpdatingOrderRef(order.orderRef);
    try {
      const result = await updateOrderStatus(order.orderRef, nextStatus);
      setOrders((prev) => prev.map((o) => (
        o.orderRef === order.orderRef ? { ...o, status: nextStatus } : o
      )));
      const label = STATUS_LABEL[nextStatus] || nextStatus;
      logUserActivity({
        type: 'checkout',
        action: `Admin mengubah status order (${label})`,
        detail: `${order.orderRef} · ${order.customerName}`,
        userEmail: user?.email || 'Admin',
      });
      notify(result.supabaseSynced
        ? `Pesanan ${order.orderRef} → ${label} (tersimpan di Supabase)`
        : `Pesanan ${order.orderRef} → ${label}`);
    } catch (error) {
      notify(error.message);
    } finally {
      setUpdatingOrderRef('');
    }
  };

  const handleManualSeatReset = () => {
    triggerManualSeatReset();
    logUserActivity({
      type: 'reservation',
      action: 'Admin mereset kapasitas kursi secara manual',
      detail: `Kursi kembali ke ${seatStats.totalSeats}`,
      userEmail: user?.email || 'Admin',
    });
    notify(`${a.seatsResetToast} ${seatStats.totalSeats} ${a.seatsResetSuffix}`);
  };

  const renderSkeletonRows = () => (
    <div className="admin-list">
      {[0, 1, 2].map((idx) => (
        <div key={idx} className="admin-skeleton-row" aria-hidden="true" />
      ))}
    </div>
  );

  const renderOrders = (limit, list = orders) => {
    const rows = limit ? list.slice(0, limit) : list;
    const orderActions = [
      { status: 'paid', label: a.actPaid },
      { status: 'served', label: a.actServed },
      { status: 'cancelled', label: a.actCancel },
    ];
    if (loading && !rows.length) return renderSkeletonRows();
    return (
      <div className="admin-list">
        <div className="admin-list-sticky-head">
          <span>{a.colOrdersLeft}</span>
          <span>{a.colOrdersRight}</span>
        </div>
        {rows.length ? rows.map((order) => {
          const busy = updatingOrderRef === order.orderRef;
          return (
            <article className="admin-row" key={order.orderRef}>
              <div className="admin-row-main">
                <b>{order.orderRef} · {order.customerName}</b>
                <span className="meta">{order.customerEmail}{order.notes ? ` · ${order.notes}` : ''}</span>
                <span className="meta">{new Date(order.createdAt).toLocaleString(lang === 'ID' ? 'id-ID' : 'en-GB')}</span>
                <span className="meta">{(order.items || []).map((item) => `${item.qty}× ${item.name}`).join(', ')}</span>
              </div>
              <div className="admin-row-side">
                <div className="admin-row-meta">
                  <b>{rupiah(order.subtotalIdr)}</b>
                  <span className={`status-badge status-${String(order.status).replace(/[^a-z]/g, '')}`}>{a.statuses[order.status] || STATUS_LABEL[order.status] || order.status}</span>
                </div>
                <div className="admin-row-actions">
                  {orderActions.map((act) => (
                    <button
                      key={act.status}
                      type="button"
                      className={`btn btn-sm ${order.status === act.status ? 'btn-primary' : 'btn-quiet'}`}
                      disabled={busy || order.status === act.status}
                      onClick={() => changeOrderStatus(order, act.status)}
                    >
                      {act.label}
                    </button>
                  ))}
                </div>
              </div>
            </article>
          );
        }) : <p className="admin-empty">{a.noOrders}</p>}
      </div>
    );
  };

  const changeBookingStatus = async (booking, nextStatus) => {
    if (!booking?.bookingRef || booking.status === nextStatus) return;
    if (nextStatus === 'declined' && !window.confirm(`${a.confirmDeclineBooking} ${booking.guestName} (${booking.bookingRef})?`)) return;
    setUpdatingBookingRef(booking.bookingRef);
    try {
      const result = await updateBookingStatus(booking, nextStatus);
      setBookings((prev) => prev.map((b) => (
        b.bookingRef === booking.bookingRef ? { ...b, status: nextStatus } : b
      )));
      const label = STATUS_LABEL[nextStatus] || nextStatus;
      logUserActivity({
        type: 'reservation',
        action: `Admin mengubah status booking (${label})`,
        detail: `${booking.bookingRef} · ${booking.guestName}`,
        userEmail: user?.email || 'Admin',
      });
      if (result.supabaseSynced) {
        notify(`Status ${booking.bookingRef} → ${label} (tersimpan di Supabase)`);
      } else if (result.reason && result.reason !== 'Supabase not configured') {
        notify(`Tersimpan lokal (${label}), Supabase: ${result.reason}`);
      } else {
        notify(`${booking.bookingRef} → ${label}`);
      }
    } catch (error) {
      notify(error.message);
    } finally {
      setUpdatingBookingRef('');
    }
  };

  const renderBookings = (limit, list = bookings) => {
    const rows = limit ? list.slice(0, limit) : list;
    const actions = [
      { status: 'confirmed', label: a.actAccept },
      { status: 'requested', label: a.actProcess },
      { status: 'declined', label: a.actDecline },
    ];
    if (loading && !rows.length) return renderSkeletonRows();
    return (
      <div className="admin-list">
        <div className="admin-list-sticky-head">
          <span>{a.colBookingsLeft}</span>
          <span>{a.colBookingsRight}</span>
        </div>
        {rows.length ? rows.map((booking) => {
          const currentStatus = booking.status || 'requested';
          const busy = updatingBookingRef === booking.bookingRef;
          return (
            <article className="admin-row" key={booking.bookingRef}>
              <div className="admin-row-main">
                <b>{booking.guestName}</b>
                <span className="meta">{booking.guestEmail} · {booking.guestPhone}</span>
                <span className="meta">{booking.bookingDate} · {booking.bookingTime} · {booking.guests}</span>
                <span className="meta">{booking.seating}{booking.dishId ? ` · ${localizeDish({ id: booking.dishId, name: booking.dishId }, lang).name}` : ''}</span>
              </div>
              <div className="admin-row-side">
                <span className={`status-badge status-${currentStatus}`}>{a.statuses[currentStatus] || STATUS_LABEL[currentStatus] || a.inProcess}</span>
                <div className="admin-row-actions">
                  {actions.map((act) => (
                    <button
                      key={act.status}
                      type="button"
                      className={`btn btn-sm ${currentStatus === act.status ? 'btn-primary' : 'btn-quiet'}`}
                      disabled={busy || currentStatus === act.status}
                      onClick={() => changeBookingStatus(booking, act.status)}
                    >
                      {act.label}
                    </button>
                  ))}
                </div>
              </div>
            </article>
          );
        }) : <p className="admin-empty">{a.noBookings}</p>}
      </div>
    );
  };

  const userInitial = String(user?.email || 'A').trim().charAt(0).toUpperCase() || 'A';

  return (
    <div className={`admin-shell ${sidebarCollapsed ? 'is-collapsed' : ''}`}>
      {mobileNavOpen && (
        <button
          type="button"
          className="admin-sidebar-backdrop"
          aria-label={a.close}
          onClick={() => setMobileNavOpen(false)}
        />
      )}
      <aside className={`admin-sidebar ${mobileNavOpen ? 'is-open' : ''} ${sidebarCollapsed ? 'is-collapsed' : ''}`}>
        <div className="admin-brand">
          <span className="admin-brand-mark" aria-hidden="true">
            <IconCrown size={18} />
          </span>
          <span className="admin-brand-text">
            <b>{profile.name}</b>
            <small>{t('adminBadge')} · {a.navOverview}</small>
          </span>
          <button
            type="button"
            className="admin-sidebar-toggle"
            aria-label={sidebarCollapsed ? a.expandSidebar : a.collapseSidebar}
            title={sidebarCollapsed ? a.expandSidebar : a.collapseSidebar}
            onClick={() => setSidebarCollapsed((c) => !c)}
          >
            <IconChevronLeft size={15} rotated={sidebarCollapsed} />
          </button>
        </div>

        <nav aria-label={a.navOverview} className="admin-nav">
          {navGroups.map((group) => (
            <div className="admin-nav-group" key={group.title}>
              <span className="admin-nav-group-label">{group.title}</span>
              <div className="admin-nav-items">
                {group.items.map((item) => {
                  const IconComp = item.Icon;
                  const active = section === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`admin-nav-btn ${active ? 'is-active' : ''}`}
                      aria-current={active ? 'page' : undefined}
                      title={sidebarCollapsed ? item.label : undefined}
                      onClick={() => { setSection(item.id); setMobileNavOpen(false); }}
                    >
                      <span className="admin-nav-icon" aria-hidden="true">
                        <IconComp size={16} />
                      </span>
                      <span className="admin-nav-label">{item.label}</span>
                      {typeof item.badge === 'number' && (
                        <span className={`admin-nav-badge ${item.badgeTone === 'alert' ? 'is-alert' : ''}`}>
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="admin-sidebar-foot">
          <div className="admin-user-card" title={user?.email || ''}>
            <span className="admin-user-avatar" aria-hidden="true">
              {userInitial}
              <span className="admin-user-dot" />
            </span>
            <div className="admin-user-meta">
              <b>{user?.email}</b>
              <small>{a.adminRoleBadge}</small>
            </div>
          </div>
          <div className="admin-foot-actions">
            <button
              type="button"
              className="btn btn-quiet btn-sm admin-foot-btn"
              title={a.backToSite}
              onClick={navigateSite}
            >
              <IconGlobe size={15} />
              <span className="admin-foot-label">{a.backToSite}</span>
            </button>
            <button
              type="button"
              className="btn btn-quiet btn-sm admin-foot-btn"
              title={a.signOut}
              onClick={async () => { await signOut(); navigate('site'); }}
            >
              <IconLogOut size={15} />
              <span className="admin-foot-label">{a.signOut}</span>
            </button>
          </div>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <button type="button" className="btn btn-quiet btn-sm admin-menu-toggle" aria-expanded={mobileNavOpen} onClick={() => setMobileNavOpen(!mobileNavOpen)}>
            {mobileNavOpen ? <IconClose size={15} /> : <IconMenu size={15} />}
            <span>{mobileNavOpen ? a.close : a.menu}</span>
          </button>
          <div className="admin-topbar-title">
            <span className="hero-eyebrow">{a.consoleEyebrow}</span>
            <b>{navItems.find((item) => item.id === section)?.label}</b>
          </div>
          <div className="admin-topbar-actions">
            <div className="lang-currency-controls admin-lang-switch" role="group" aria-label="Language">
              <button type="button" className={`lc-btn ${lang === 'ID' ? 'is-active' : ''}`} onClick={() => setLang('ID')}>ID</button>
              <button type="button" className={`lc-btn ${lang === 'EN' ? 'is-active' : ''}`} onClick={() => setLang('EN')}>EN</button>
            </div>
            <span className="admin-source" title="Data Source">
              {isSupabaseConfigured && user && !user.isDemo ? a.supabaseLocal : source === 'supabase' ? 'Supabase' : a.localOnly}
            </span>
            <button type="button" className={`btn btn-quiet btn-sm admin-sync-btn ${loading ? 'is-loading' : ''}`} onClick={() => load(true)} disabled={loading}>
              <IconSync size={14} className={`admin-sync-icon ${loading ? 'is-spinning' : ''}`} />
              <span>{loading ? a.syncing : a.sync}</span>
            </button>
          </div>
        </header>

        <main className="admin-content">
          {(syncError || remoteError) && <p className="notice admin-notice">{syncError || remoteError}</p>}

          <div className="admin-panel-enter" key={section}>
          {section === 'overview' && (() => {
            const recentFilteredOrders = orders.filter((o) => {
              if (recentOrderTab === 'pending') return o.status === 'pending';
              if (recentOrderTab === 'done') return ['paid', 'demo-paid', 'served'].includes(o.status);
              return true;
            });
            const recentFilteredBookings = bookings.filter((b) => {
              if (recentBookingTab === 'proses') return !b.status || b.status === 'requested';
              if (recentBookingTab === 'terima') return b.status === 'confirmed';
              return true;
            });
            return (
            <>
              <div className="admin-page-head">
                <div>
                  <p className="hero-eyebrow">{a.overviewEyebrow}</p>
                  <h1 className="h2">{a.dashboardTitle}</h1>
                  <p className="lede">{a.dashboardLede}</p>
                </div>
              </div>
              <div className="admin-stat-grid">
                <button type="button" className="admin-stat is-clickable" onClick={() => { setOrderFilter('all'); setSection('orders'); }}>
                  <span className="admin-stat-head"><span>{a.statRevenue}</span><span className="admin-stat-icon"><IconRevenue size={15} /></span></span>
                  <b>{rupiah(revenue)}</b>
                </button>
                <button type="button" className="admin-stat is-clickable" onClick={() => { setOrderFilter('paid'); setSection('orders'); }}>
                  <span className="admin-stat-head"><span>{a.statPaidOrders}</span><span className="admin-stat-icon"><IconCheckCircle size={15} /></span></span>
                  <b>{paidOrders.length}</b>
                </button>
                <button type="button" className="admin-stat is-clickable" onClick={() => { setOrderFilter('pending'); setSection('orders'); }}>
                  <span className="admin-stat-head"><span>{a.statPendingOrders}</span><span className="admin-stat-icon"><IconClock size={15} /></span></span>
                  <b>{pendingOrders}</b>
                </button>
                <button type="button" className="admin-stat is-clickable" onClick={() => setSection('bookings')}>
                  <span className="admin-stat-head"><span>{a.statBookings}</span><span className="admin-stat-icon"><IconBookings size={15} /></span></span>
                  <b>{bookings.length}</b>
                </button>
                <button type="button" className="admin-stat is-clickable" onClick={() => setSection('bookings')}>
                  <span className="admin-stat-head"><span>{a.statSeats}</span><span className="admin-stat-icon"><IconSeats size={15} /></span></span>
                  <b>{seatStats.remainingSeats} / {seatStats.totalSeats} {a.seatsUnit}</b>
                </button>
                <button type="button" className="admin-stat is-clickable" onClick={() => setSection('products')}>
                  <span className="admin-stat-head"><span>{a.statCatalog}</span><span className="admin-stat-icon"><IconProducts size={15} /></span></span>
                  <b>{products.length} / {categories.length}</b>
                </button>
              </div>

              <AdminCharts orders={orders} bookings={bookings} seatStats={seatStats} />

              <div className="admin-columns">
                <section className="admin-card">
                  <div className="admin-card-head">
                    <h2>{a.recentOrders}</h2>
                    <button type="button" className="link-button admin-inline-btn" onClick={() => setSection('orders')}><span>{a.viewAll}</span><IconArrowRight size={14} /></button>
                  </div>
                  <div className="admin-filter-chips">
                    {[['all', a.all], ['pending', a.pending], ['done', a.done]].map(([id, label]) => (
                      <button key={id} type="button" className={`chip ${recentOrderTab === id ? 'is-active' : ''}`} onClick={() => setRecentOrderTab(id)}>{label}</button>
                    ))}
                  </div>
                  {renderOrders(5, recentFilteredOrders)}
                </section>
                <section className="admin-card">
                  <div className="admin-card-head">
                    <h2>{a.recentBookings}</h2>
                    <button type="button" className="link-button admin-inline-btn" onClick={() => setSection('bookings')}><span>{a.viewAll}</span><IconArrowRight size={14} /></button>
                  </div>
                  <div className="admin-filter-chips">
                    {[['all', a.all], ['proses', a.inProcess], ['terima', a.accepted]].map(([id, label]) => (
                      <button key={id} type="button" className={`chip ${recentBookingTab === id ? 'is-active' : ''}`} onClick={() => setRecentBookingTab(id)}>{label}</button>
                    ))}
                  </div>
                  {renderBookings(5, recentFilteredBookings)}
                </section>
              </div>
              <section className="admin-card">
                <div className="admin-card-head">
                  <h2>{a.recentActivity}</h2>
                  <button type="button" className="link-button admin-inline-btn" onClick={() => setSection('activity')}><span>{a.viewAll}</span><IconArrowRight size={14} /></button>
                </div>
                {activities.length ? (
                  <div className="admin-table">
                    {activities.slice(0, 5).map((item) => (
                      <div className="admin-activity-row" key={item.id}>
                        <div className="admin-row-main">
                          <b>{item.action}</b>
                          <span className="meta">{item.userEmail || a.guestLabel} · {item.detail || item.path || '/'}</span>
                        </div>
                        <span className="status-badge">{a.activityTypes[item.type] || item.type}</span>
                        <span className="meta admin-row-time">{new Date(item.createdAt).toLocaleString(lang === 'ID' ? 'id-ID' : 'en-GB')}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="meta">{a.noActivity}</p>
                )}
              </section>
              <div className="admin-card">
                <h2>{a.quickActions}</h2>
                <div className="actions">
                  <button type="button" className="btn btn-primary admin-inline-btn" onClick={() => setSection('products')}><IconPlus size={15} /><span>{a.newProduct}</span></button>
                  <button type="button" className="btn btn-quiet admin-inline-btn" onClick={() => setSection('categories')}><IconPlus size={15} /><span>{a.newCategory}</span></button>
                  <button type="button" className="btn btn-quiet admin-inline-btn" onClick={() => setSection('settings')}><IconSettings size={15} /><span>{a.editProfile}</span></button>
                  <button type="button" className="btn btn-quiet admin-inline-btn" onClick={handleManualSeatReset}><IconReset size={15} /><span>{a.resetSeatsManual}</span></button>
                </div>
              </div>
            </>
            );
          })()}

          {section === 'orders' && (() => {
            const tableCount = Math.max(1, Math.ceil((seatStats.totalSeats || 60) / Math.max(1, seatsPerTable)));
            const generatedTables = Array.from({ length: tableCount }, (_, i) => String(i + 1));
            const q = orderSearch.trim().toLowerCase();
            const filteredOrders = orders.filter((o) => {
              if (orderFilter !== 'all' && o.status !== orderFilter) return false;
              if (!q) return true;
              const itemsText = (o.items || []).map((item) => item.name).join(' ');
              const statusText = `${o.status || ''} ${a.statuses[o.status] || ''}`;
              const searchable = `${o.orderRef} ${o.customerName} ${o.customerEmail} ${o.notes || ''} ${o.tableNo || ''} ${o.subtotalIdr || ''} ${statusText} ${itemsText}`.toLowerCase();
              return searchable.includes(q);
            });
            return (
            <>
              <section className="admin-card admin-qr-card">
                <div className="admin-card-head">
                  <div>
                    <h2 className="h2">{a.tableQrTitle}</h2>
                    <p className="lede">{a.tableQrLede}</p>
                  </div>
                  <span className="admin-source">
                    {seatStats.totalSeats} {a.seatsUnit} → {tableCount} {a.tablesUnit}
                  </span>
                </div>
                <div className="admin-qr-body">
                  <div className="admin-qr-controls">
                    <div className="admin-qr-inputs">
                      <label className="field">
                        <span>{a.tableLabel}</span>
                        <input value={qrTableNo} onChange={(e) => setQrTableNo(e.target.value)} placeholder="1" />
                      </label>
                      <label className="field">
                        <span>{a.seatsPerTable}</span>
                        <select value={seatsPerTable} onChange={(e) => setSeatsPerTable(Number(e.target.value) || 4)}>
                          {[2, 4, 6, 8].map((n) => (
                            <option key={n} value={n}>{n} {a.seatsUnit}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <div className="admin-table-chips" role="group" aria-label={a.autoTablesNote}>
                      {generatedTables.map((num) => (
                        <button
                          key={num}
                          type="button"
                          className={`chip ${String(qrTableNo).trim() === num ? 'is-active' : ''}`}
                          onClick={() => setQrTableNo(num)}
                        >
                          {a.tablePrefix} #{num}
                        </button>
                      ))}
                    </div>
                    <p className="meta"><code>{tableOrderLink}</code></p>
                    <div className="actions">
                      {tableQrUrl && (
                        <a href={tableQrUrl} download={`qr-meja-${qrTableNo || '1'}.png`} className="btn btn-primary btn-sm admin-inline-btn">
                          <IconDownload size={14} />
                          <span>{a.downloadQr}</span>
                        </a>
                      )}
                      <a href={tableOrderLink} target="_blank" rel="noreferrer" className="btn btn-quiet btn-sm admin-inline-btn">
                        <span>{a.openTableLink}</span>
                        <IconExternalLink size={14} />
                      </a>
                    </div>
                  </div>
                  {tableQrUrl && (
                    <div className="receipt-qr-box">
                      <img src={tableQrUrl} alt={`QR ${a.tablePrefix} ${qrTableNo}`} width="160" height="160" className="receipt-qr-img" />
                      <span className="receipt-qr-caption">{a.tablePrefix} #{qrTableNo || '1'} · {a.scanOrderCaption}</span>
                    </div>
                  )}
                </div>
              </section>
              <section className="admin-card">
                <div className="admin-card-head">
                  <div>
                    <h1 className="h2">{a.navOrders}</h1>
                    <p className="meta">{a.showingCount} {filteredOrders.length} {a.ofCount} {orders.length} {a.ordersUnit}</p>
                  </div>
                  <button type="button" className="btn btn-quiet btn-sm" onClick={() => load(true)}>{a.refresh}</button>
                </div>
                <div className="admin-toolbar">
                  <div className="admin-filter-chips" style={{ marginBottom: 0 }}>
                    {['all', 'pending', 'paid', 'demo-paid', 'served', 'cancelled'].map((st) => (
                      <button
                        key={st}
                        type="button"
                        className={`chip ${orderFilter === st ? 'is-active' : ''}`}
                        onClick={() => setOrderFilter(st)}
                      >
                        {st === 'all' ? a.all : (a.statuses[st] || STATUS_LABEL[st] || st)}
                      </button>
                    ))}
                  </div>
                  <div className="admin-search-box">
                    <span className="admin-search-icon" aria-hidden="true"><IconSearch size={15} /></span>
                    <input
                      type="search"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder={a.searchOrders}
                      aria-label={a.searchOrders}
                    />
                    {orderSearch && (
                      <button type="button" className="admin-search-clear" onClick={() => setOrderSearch('')} aria-label={a.clearSearch}><IconClose size={12} /></button>
                    )}
                  </div>
                </div>
                {renderOrders(null, filteredOrders)}
              </section>
            </>
            );
          })()}

          {section === 'bookings' && (
            <section className="admin-card">
              <div className="admin-card-head">
                <div>
                  <h1 className="h2">{a.navBookings}</h1>
                  <p className="meta">
                    {lang === 'ID'
                      ? `Kursi aktif: ${seatStats.bookedSeats} terpesan · Sisa ${seatStats.remainingSeats}/${seatStats.totalSeats} (reset otomatis jam ${String(profile.seatResetHour ?? 21).padStart(2, '0')}:00 & hari berikutnya)`
                      : `Seats: ${seatStats.bookedSeats} booked · ${seatStats.remainingSeats}/${seatStats.totalSeats} left (auto-resets after ${String(profile.seatResetHour ?? 21).padStart(2, '0')}:00 & next day)`}
                  </p>
                </div>
                <div className="actions">
                  <button type="button" className="btn btn-quiet btn-sm admin-inline-btn" onClick={handleManualSeatReset}>
                    <IconReset size={14} />
                    <span>{a.resetSeatsManual}</span>
                  </button>
                  <button type="button" className="btn btn-quiet btn-sm" onClick={() => load(true)}>{a.refresh}</button>
                </div>
              </div>
              {renderBookings()}
            </section>
          )}

          {section === 'activity' && (() => {
            const q = activitySearch.trim().toLowerCase();
            const filtered = activities.filter((item) => {
              if (activityFilter !== 'all' && item.type !== activityFilter) return false;
              if (!q) return true;
              return `${item.action} ${item.detail} ${item.userEmail} ${item.type}`.toLowerCase().includes(q);
            });
            const filterTypes = ['all', 'chat', 'voice_call', 'cart', 'checkout', 'auth', 'docs_view', 'reservation'];
            return (
              <section className="admin-card">
                <div className="admin-card-head">
                  <div>
                    <h1 className="h2">{a.userActivityLog}</h1>
                    <p className="meta">{a.showingCount} {filtered.length} {a.ofCount} {activities.length} {a.activitiesUnit}</p>
                  </div>
                  <div className="actions">
                    <button type="button" className="btn btn-quiet btn-sm" onClick={() => load(true)}>{a.refresh}</button>
                    <button
                      type="button"
                      className="btn btn-quiet btn-sm"
                      onClick={() => { clearLocalActivityLogs(); load(); }}
                    >
                      {a.clearLocalLog}
                    </button>
                  </div>
                </div>
                <div className="admin-toolbar">
                  <div className="admin-filter-chips" style={{ marginBottom: 0 }}>
                    {filterTypes.map((ft) => (
                      <button
                        key={ft}
                        type="button"
                        className={`chip ${activityFilter === ft ? 'is-active' : ''}`}
                        onClick={() => setActivityFilter(ft)}
                      >
                        {a.activityTypes[ft] || ft}
                      </button>
                    ))}
                  </div>
                  <div className="admin-search-box">
                    <span className="admin-search-icon" aria-hidden="true"><IconSearch size={15} /></span>
                    <input
                      type="search"
                      value={activitySearch}
                      onChange={(e) => setActivitySearch(e.target.value)}
                      placeholder={a.searchActivity}
                      aria-label={a.searchActivity}
                    />
                    {activitySearch && (
                      <button type="button" className="admin-search-clear" onClick={() => setActivitySearch('')} aria-label={a.clearSearch}><IconClose size={12} /></button>
                    )}
                  </div>
                </div>
                {filtered.length ? (
                  <div className="admin-table">
                    {filtered.map((item) => (
                      <div className="admin-activity-row" key={item.id}>
                        <div className="admin-row-main">
                          <b>{item.action}</b>
                          <span className="meta">
                            {item.userEmail || a.guestLabel} · {item.path || '/'} {item.detail ? `· ${item.detail}` : ''}
                          </span>
                        </div>
                        <span className="status-badge">{a.activityTypes[item.type] || item.type}</span>
                        <span className="meta admin-row-time">{new Date(item.createdAt).toLocaleString(lang === 'ID' ? 'id-ID' : 'en-GB')}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="meta">{a.noMatchingActivity}</p>
                )}
              </section>
            );
          })()}

          {section === 'categories' && (
            <div className="admin-split admin-split-balanced">
              <section className="admin-card">
                <div className="admin-card-head">
                  <h1 className="h2">{a.categories}</h1>
                  <button type="button" className="btn btn-primary btn-sm admin-inline-btn" onClick={openNewCategory}><IconPlus size={14} /><span>{a.newCategory}</span></button>
                </div>
                <div className="admin-table">
                  {categories.map((row) => {
                    const primaryName = lang === 'ID' ? (row.nameId || row.name) : row.name;
                    const secondaryName = lang === 'ID' ? row.name : row.nameId;
                    return (
                      <div className="admin-category-row" key={row.id}>
                        <div className="admin-row-main">
                          <b>{primaryName}</b>
                          <span className="meta">{secondaryName || '—'} · {row.id}</span>
                        </div>
                        <span className={`status-badge ${row.active ? 'status-paid' : 'status-cancelled'}`}>{row.active ? a.active : a.inactive}</span>
                        <div className="admin-row-actions">
                          <button type="button" className="link-button" onClick={() => setCategoryDraft(row)}>{a.edit}</button>
                          <button type="button" className="link-button danger" onClick={() => removeCategory(row)}>{a.remove}</button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
              <section className="admin-card">
                <h2>{categoryDraft.id ? a.editCategory : a.newCategory}</h2>
                <form className="admin-form" onSubmit={submitCategory}>
                  <label className="field"><span>{a.categoryId}</span>
                    <input value={categoryDraft.id} disabled={Boolean(categoryDraft.id)} onChange={(e) => setCategoryDraft({ ...categoryDraft, id: slug(e.target.value) })} required />
                  </label>
                  <label className="field"><span>{a.categoryNameEn}</span>
                    <input value={categoryDraft.name} onChange={(e) => {
                      const name = e.target.value;
                      setCategoryDraft((current) => ({ ...current, name, id: current.id || slug(name) }));
                    }} required />
                  </label>
                  <label className="field"><span>{a.categoryNameId}</span>
                    <input value={categoryDraft.nameId} onChange={(e) => setCategoryDraft({ ...categoryDraft, nameId: e.target.value })} />
                  </label>
                  <label className="field"><span>{a.sortOrder}</span>
                    <input type="number" value={categoryDraft.sortOrder} onChange={(e) => setCategoryDraft({ ...categoryDraft, sortOrder: Number(e.target.value) })} />
                  </label>
                  <label className="check-field"><input type="checkbox" checked={categoryDraft.active} onChange={(e) => setCategoryDraft({ ...categoryDraft, active: e.target.checked })} /> {a.active}</label>
                  <div className="actions">
                    <button type="submit" className="btn btn-primary">{a.save}</button>
                    <button type="button" className="btn btn-quiet" onClick={openNewCategory}>{a.cancel}</button>
                  </div>
                </form>
              </section>
            </div>
          )}

          {section === 'products' && (
            <div className="admin-split wide">
              <section className="admin-card">
                <div className="admin-card-head">
                  <h1 className="h2">{a.products}</h1>
                  <button type="button" className="btn btn-primary btn-sm admin-inline-btn" onClick={openNewProduct}><IconPlus size={14} /><span>{a.newProduct}</span></button>
                </div>
                <div className="admin-table">
                  {products.map((row, index) => {
                    const cat = categories.find((c) => c.id === row.category);
                    const catName = cat ? (lang === 'ID' ? (cat.nameId || cat.name) : cat.name) : row.category;
                    const dishTitle = localizeDish(row, lang).name;
                    return (
                      <div className="admin-product-row" key={row.id}>
                        <img
                          className="admin-thumb"
                          src={imageFor(row, index)}
                          alt="" width="72" height="56" loading="lazy"
                          onError={(event) => { event.currentTarget.src = imageFallbackUrl(); }}
                        />
                        <div className="admin-row-main">
                          <b>{dishTitle}</b>
                          <span className="meta">{row.id} · {catName}</span>
                        </div>
                        <b className="admin-price">{fmt(row.price)}</b>
                        <span className={`status-badge ${row.active ? 'status-paid' : 'status-cancelled'}`}>{row.active ? a.active : a.inactive}</span>
                        <div className="admin-row-actions">
                          <button type="button" className="link-button" onClick={() => setProductDraft(row)}>{a.edit}</button>
                          <button type="button" className="link-button danger" onClick={() => removeProduct(row)}>{a.remove}</button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
              <section className="admin-card">
                <h2>{productDraft.id ? a.editProduct : a.newProduct}</h2>
                <form className="admin-form" onSubmit={submitProduct}>
                  <div className="admin-form-grid">
                    <label className="field"><span>{a.productName}</span>
                      <input value={productDraft.name} onChange={(e) => setProductField('name', e.target.value)} required />
                    </label>
                    <label className="field"><span>{a.productId}</span>
                      <input value={productDraft.id} disabled={Boolean(productDraft.id)} placeholder={a.autoGenerated} onChange={(e) => setProductField('id', slug(e.target.value))} />
                    </label>
                    <label className="field"><span>{a.category}</span>
                      <select value={productDraft.category} onChange={(e) => setProductField('category', e.target.value)} required>
                        <option value="">—</option>
                        {categories.map((c) => <option key={c.id} value={c.id}>{lang === 'ID' ? (c.nameId || c.name) : c.name}</option>)}
                      </select>
                    </label>
                    <label className="field"><span>{a.priceEur}</span>
                      <input type="number" min="0" step="0.01" value={productDraft.price} onChange={(e) => setProductField('price', Number(e.target.value))} required />
                    </label>
                    <label className="field admin-span-2"><span>{a.imageUrl}</span>
                      <input value={productDraft.imageUrl} placeholder="https://…" onChange={(e) => setProductField('imageUrl', e.target.value)} />
                    </label>
                    <label className="field"><span>{a.dishType}</span>
                      <input value={productDraft.dishType} placeholder="wagyu, tomahawk…" onChange={(e) => setProductField('dishType', e.target.value)} />
                    </label>
                    <label className="field"><span>{a.sortOrder}</span>
                      <input type="number" value={productDraft.sortOrder} onChange={(e) => setProductField('sortOrder', Number(e.target.value))} />
                    </label>
                    <label className="field admin-span-2"><span>{a.descriptionEn}</span>
                      <textarea rows="2" value={productDraft.description} onChange={(e) => setProductField('description', e.target.value)} />
                    </label>
                    <label className="field admin-span-2"><span>{a.descriptionId}</span>
                      <textarea rows="2" value={productDraft.descriptionId} onChange={(e) => setProductField('descriptionId', e.target.value)} />
                    </label>
                    <label className="field"><span>{a.weight}</span><input value={productDraft.weight} onChange={(e) => setProductField('weight', e.target.value)} /></label>
                    <label className="field"><span>{a.preparation}</span><input value={productDraft.recommendedTemp} onChange={(e) => setProductField('recommendedTemp', e.target.value)} /></label>
                    <label className="field admin-span-2"><span>{a.provenance}</span><input value={productDraft.provenance} onChange={(e) => setProductField('provenance', e.target.value)} /></label>
                    <label className="field admin-span-2"><span>{a.ingredients} ({a.onePerLine})</span>
                      <textarea rows="3" value={productDraft.ingredients.join('\n')} onChange={(e) => setProductField('ingredients', splitList(e.target.value))} />
                    </label>
                    <label className="check-field"><input type="checkbox" checked={productDraft.chefRecommended} onChange={(e) => setProductField('chefRecommended', e.target.checked)} /> {a.chefsChoice}</label>
                    <label className="check-field"><input type="checkbox" checked={productDraft.glutenFree} onChange={(e) => setProductField('glutenFree', e.target.checked)} /> {a.glutenFree}</label>
                    <label className="check-field"><input type="checkbox" checked={productDraft.active} onChange={(e) => setProductField('active', e.target.checked)} /> {a.active}</label>
                  </div>
                  <div className="admin-preview">
                    <img
                      src={imageFor(productDraft, products.length)}
                      alt="" width="240" height="150"
                      onError={(event) => { event.currentTarget.src = imageFallbackUrl(); }}
                    />
                    <span className="meta">{a.imagePreviewNote}</span>
                  </div>
                  <div className="actions">
                    <button type="submit" className="btn btn-primary">{a.save}</button>
                    <button type="button" className="btn btn-quiet" onClick={openNewProduct}>{a.cancel}</button>
                  </div>
                </form>
              </section>
            </div>
          )}

          {section === 'settings' && (
            <section className="admin-card admin-settings">
              <div className="admin-card-head">
                <div><h1 className="h2">{a.profileSettings}</h1><p className="lede">{a.profileLede}</p></div>
                <span className="admin-source">{source === 'supabase' ? 'Supabase' : source === 'demo' ? t('demoData') : a.localOnly}</span>
              </div>
              <form className="admin-form" onSubmit={submitProfile}>
                <div className="admin-form-grid">
                  <label className="field"><span>{a.restaurantName}</span><input value={profileDraft.name} onChange={(e) => setProfileDraft({ ...profileDraft, name: e.target.value })} required /></label>
                  <label className="field"><span>{a.email}</span><input type="email" value={profileDraft.email} onChange={(e) => setProfileDraft({ ...profileDraft, email: e.target.value })} /></label>
                  <label className="field admin-span-2"><span>{a.taglineEn}</span><input value={profileDraft.tagline} onChange={(e) => setProfileDraft({ ...profileDraft, tagline: e.target.value })} /></label>
                  <label className="field admin-span-2"><span>{a.taglineId}</span><input value={profileDraft.taglineId} onChange={(e) => setProfileDraft({ ...profileDraft, taglineId: e.target.value })} /></label>
                  <label className="field admin-span-2"><span>{a.address}</span><input value={profileDraft.address} onChange={(e) => setProfileDraft({ ...profileDraft, address: e.target.value })} /></label>
                  <label className="field"><span>{a.phone}</span><input value={profileDraft.phone} onChange={(e) => setProfileDraft({ ...profileDraft, phone: e.target.value })} /></label>
                  <label className="field">
                    <span>{a.totalSeats} ({a.booked} {seatStats.bookedSeats} · {a.left} {seatStats.remainingSeats})</span>
                    <input
                      type="number"
                      min="0"
                      value={profileDraft.totalSeats ?? 60}
                      onChange={(e) => setProfileDraft({ ...profileDraft, totalSeats: Math.max(0, Number(e.target.value) || 0) })}
                    />
                  </label>
                  <label className="field">
                    <span>{a.seatResetHour}</span>
                    <input
                      type="number"
                      min="0"
                      max="23"
                      value={profileDraft.seatResetHour ?? 21}
                      onChange={(e) => setProfileDraft({ ...profileDraft, seatResetHour: Math.min(23, Math.max(0, Number(e.target.value) || 0)) })}
                    />
                  </label>
                  <label className="field admin-span-2"><span>{a.heroImage}</span><input value={profileDraft.heroImage} placeholder="https://…" onChange={(e) => setProfileDraft({ ...profileDraft, heroImage: e.target.value })} /></label>
                  <label className="field admin-span-2"><span>{a.dressCodeEn}</span><textarea rows="2" value={profileDraft.dressCode} onChange={(e) => setProfileDraft({ ...profileDraft, dressCode: e.target.value })} /></label>
                  <label className="field admin-span-2"><span>{a.dressCodeId}</span><textarea rows="2" value={profileDraft.dressCodeId} onChange={(e) => setProfileDraft({ ...profileDraft, dressCodeId: e.target.value })} /></label>
                </div>
                <div className="actions"><button type="submit" className="btn btn-primary">{a.saveChanges}</button></div>
              </form>
            </section>
          )}
          </div>
        </main>
      </div>

      {toast && <div className="toast admin-toast" role="status">{toast}</div>}
    </div>
  );
}

function navigateSite() {
  navigate('site');
}
