import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import AuthModal from '../components/AuthModal.jsx';
import { imageFallbackUrl, imageFor } from '../foodImages.js';
import { useI18n } from '../i18n.jsx';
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

const STATUS_LABEL = {
  pending: 'Pending', paid: 'Paid', 'demo-paid': 'Demo paid', failed: 'Failed',
  served: 'Served', cancelled: 'Cancelled', requested: 'Proses',
  confirmed: 'Accept', declined: 'Tolak'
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
  const [orderFilter, setOrderFilter] = useState('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [updatingOrderRef, setUpdatingOrderRef] = useState('');
  const [bookings, setBookings] = useState([]);
  const [updatingBookingRef, setUpdatingBookingRef] = useState('');
  const [qrTableNo, setQrTableNo] = useState('1');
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
    Promise.allSettled([fetchAdminOrders(), fetchAdminBookings(), loadActivityLogs(120)]).then(async ([remoteOrders, remoteBookings, logs]) => {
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

  const navItems = useMemo(() => [
    { id: 'overview', label: t('dashboard'), icon: '▦' },
    { id: 'orders', label: t('ordersTab'), icon: '▤' },
    { id: 'bookings', label: t('bookingsTab'), icon: '◫' },
    { id: 'activity', label: lang === 'ID' ? 'Aktivitas User' : 'User Activity', icon: '◉' },
    { id: 'categories', label: t('categories'), icon: '◈' },
    { id: 'products', label: t('products'), icon: '◇' },
    { id: 'settings', label: t('profileSettings'), icon: '⚙' }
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
        ? (lang === 'ID' ? `Order ${order.orderRef} → ${label} (Supabase)` : `${order.orderRef} → ${label} (Supabase)`)
        : `${order.orderRef} → ${label}`);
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
    notify(lang === 'ID' ? `Total kursi direset ke ${seatStats.totalSeats} kursi tersedia` : `Seats reset to ${seatStats.totalSeats} available`);
  };

  const renderOrders = (limit, list = orders) => {
    const rows = limit ? list.slice(0, limit) : list;
    const orderActions = [
      { status: 'paid', label: lang === 'ID' ? 'Lunas' : 'Paid' },
      { status: 'served', label: lang === 'ID' ? 'Selesai' : 'Served' },
      { status: 'cancelled', label: lang === 'ID' ? 'Batal' : 'Cancel' },
    ];
    return (
      <div className="admin-list">
        {rows.length ? rows.map((order) => {
          const busy = updatingOrderRef === order.orderRef;
          return (
            <article className="admin-row" key={order.orderRef}>
              <div className="admin-row-main">
                <b>{order.orderRef}</b>
                <span className="meta">{order.customerName} · {order.customerEmail}{order.notes ? ` · ${order.notes}` : ''}</span>
                <span className="meta">{new Date(order.createdAt).toLocaleString()}</span>
                <span className="meta">{(order.items || []).map((item) => `${item.qty}× ${item.name}`).join(', ')}</span>
              </div>
              <div className="admin-row-side">
                <b>{rupiah(order.subtotalIdr)}</b>
                <span className={`status-badge status-${String(order.status).replace(/[^a-z]/g, '')}`}>{STATUS_LABEL[order.status] || order.status}</span>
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
        }) : <p className="admin-empty">{t('noOrders')}</p>}
      </div>
    );
  };

  const changeBookingStatus = async (booking, nextStatus) => {
    if (!booking?.bookingRef || booking.status === nextStatus) return;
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
        notify(lang === 'ID' ? `Status ${booking.bookingRef} → ${label} (tersimpan di Supabase)` : `${booking.bookingRef} → ${label} (saved to Supabase)`);
      } else if (result.reason && result.reason !== 'Supabase not configured') {
        notify(lang === 'ID' ? `Tersimpan lokal (${label}), Supabase: ${result.reason}` : `Saved locally (${label}), Supabase: ${result.reason}`);
      } else {
        notify(`${booking.bookingRef} → ${label}`);
      }
    } catch (error) {
      notify(error.message);
    } finally {
      setUpdatingBookingRef('');
    }
  };

  const renderBookings = (limit) => {
    const rows = limit ? bookings.slice(0, limit) : bookings;
    const actions = [
      { status: 'confirmed', label: 'Accept' },
      { status: 'requested', label: 'Proses' },
      { status: 'declined', label: 'Tolak' },
    ];
    return (
      <div className="admin-list">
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
                <span className={`status-badge status-${currentStatus}`}>{STATUS_LABEL[currentStatus] || 'Proses'}</span>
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
        }) : <p className="admin-empty">{t('noBookings')}</p>}
      </div>
    );
  };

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
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={section === item.id ? 'is-active' : ''}
              aria-current={section === item.id ? 'page' : undefined}
              onClick={() => { setSection(item.id); setMobileNavOpen(false); }}
            >
              <span aria-hidden="true">{item.icon}</span>{item.label}
            </button>
          ))}
        </nav>
        <div className="admin-sidebar-foot">
          <span className="meta">{t('signedInAs')}<br /><b>{user?.email}</b></span>
          <button type="button" className="btn btn-quiet btn-sm btn-wide" onClick={navigateSite}>{t('backToSite')}</button>
          <button type="button" className="btn btn-quiet btn-sm btn-wide" onClick={async () => { await signOut(); navigate('site'); }}>{t('signOut')}</button>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <button type="button" className="btn btn-quiet btn-sm admin-menu-toggle" aria-expanded={mobileNavOpen} onClick={() => setMobileNavOpen(!mobileNavOpen)}>
            {mobileNavOpen ? t('close') : t('menuButton')}
          </button>
          <div className="admin-topbar-title">
            <span className="hero-eyebrow">{t('adminBadge')} CONSOLE</span>
            <b>{navItems.find((item) => item.id === section)?.label}</b>
          </div>
          <div className="admin-topbar-actions">
            <span className="admin-source" title={t('storageSource')}>
              {isSupabaseConfigured && user && !user.isDemo ? 'Supabase ↔ Local' : source === 'supabase' ? 'Supabase' : source === 'demo' ? t('demoData') : 'Local'}
            </span>
            <button type="button" className="btn btn-quiet btn-sm" onClick={() => load(true)}>
              {loading ? '…' : `↻ ${lang === 'ID' ? 'Sinkronkan' : t('refresh')}`}
            </button>
          </div>
        </header>

        <main className="admin-content">
          {(syncError || remoteError) && <p className="notice admin-notice">{syncError || remoteError}</p>}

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
                <div className="admin-stat"><span>{lang === 'ID' ? 'Sisa Kursi' : 'Available Seats'}</span><b>{seatStats.remainingSeats} / {seatStats.totalSeats}</b></div>
                <div className="admin-stat"><span>{t('products')}</span><b>{products.length}</b></div>
                <div className="admin-stat"><span>{t('categories')}</span><b>{categories.length}</b></div>
              </div>
              <div className="admin-columns">
                <section className="admin-card">
                  <div className="admin-card-head"><h2>{t('recentOrders')}</h2><button type="button" className="link-button" onClick={() => setSection('orders')}>{t('viewAll')} →</button></div>
                  {renderOrders(3)}
                </section>
                <section className="admin-card">
                  <div className="admin-card-head"><h2>{t('recentBookings')}</h2><button type="button" className="link-button" onClick={() => setSection('bookings')}>{t('viewAll')} →</button></div>
                  {renderBookings(3)}
                </section>
              </div>
              <section className="admin-card">
                <div className="admin-card-head">
                  <h2>{lang === 'ID' ? 'Aktivitas User Terbaru' : 'Recent User Activity'}</h2>
                  <button type="button" className="link-button" onClick={() => setSection('activity')}>{t('viewAll')} →</button>
                </div>
                {activities.length ? (
                  <div className="admin-table">
                    {activities.slice(0, 5).map((item) => (
                      <div className="admin-table-row" key={item.id}>
                        <div>
                          <b>{item.action}</b>
                          <span className="meta">{item.userEmail || 'Guest'} · {item.detail || item.path}</span>
                        </div>
                        <span className="status-badge">{item.type}</span>
                        <span className="meta">{new Date(item.createdAt).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="meta">{lang === 'ID' ? 'Belum ada aktivitas tercatat.' : 'No user activity recorded yet.'}</p>
                )}
              </section>
              <div className="admin-card">
                <h2>{t('quickActions')}</h2>
                <div className="actions">
                  <button type="button" className="btn btn-primary" onClick={() => setSection('products')}>+ {t('newProduct')}</button>
                  <button type="button" className="btn btn-quiet" onClick={() => setSection('categories')}>+ {t('newCategory')}</button>
                  <button type="button" className="btn btn-quiet" onClick={() => setSection('settings')}>{t('editProfile')}</button>
                  <button type="button" className="btn btn-quiet" onClick={handleManualSeatReset}>
                    {lang === 'ID' ? '↻ Reset Kursi Manual' : '↻ Reset Seats'}
                  </button>
                </div>
              </div>
            </>
          )}

          {section === 'orders' && (
            <>
              <section className="admin-card admin-qr-card">
                <div className="admin-card-head">
                  <div>
                    <h2 className="h2">{lang === 'ID' ? 'QR Code Pesan Meja' : 'Table QR Order Generator'}</h2>
                    <p className="lede">
                      {lang === 'ID'
                        ? 'Cetak atau scan QR ini di meja restoran agar tamu bisa langsung pesan makanan.'
                        : 'Print or scan this table QR so dine-in guests can order immediately.'}
                    </p>
                  </div>
                </div>
                <div className="admin-qr-body">
                  <div className="admin-qr-controls">
                    <label className="field">
                      <span>{lang === 'ID' ? 'Nomor / Label Meja' : 'Table Number / Label'}</span>
                      <input value={qrTableNo} onChange={(e) => setQrTableNo(e.target.value)} placeholder="1" />
                    </label>
                    <p className="meta"><code>{tableOrderLink}</code></p>
                    <div className="actions">
                      {tableQrUrl && (
                        <a href={tableQrUrl} download={`qr-meja-${qrTableNo || '1'}.png`} className="btn btn-primary btn-sm">
                          {lang === 'ID' ? 'Unduh QR Meja' : 'Download Table QR'}
                        </a>
                      )}
                      <a href={tableOrderLink} target="_blank" rel="noreferrer" className="btn btn-quiet btn-sm">
                        {lang === 'ID' ? 'Buka Link Meja ↗' : 'Open Table Link ↗'}
                      </a>
                    </div>
                  </div>
                  {tableQrUrl && (
                    <div className="receipt-qr-box">
                      <img src={tableQrUrl} alt={`QR Meja ${qrTableNo}`} width="160" height="160" className="receipt-qr-img" />
                      <span className="receipt-qr-caption">{lang === 'ID' ? `Meja #${qrTableNo || '1'} · Scan & Pesan` : `Table #${qrTableNo || '1'} · Scan & Order`}</span>
                    </div>
                  )}
                </div>
              </section>
              <section className="admin-card">
                <div className="admin-card-head">
                  <h1 className="h2">{t('ordersTab')}</h1>
                  <button type="button" className="btn btn-quiet btn-sm" onClick={() => load(true)}>{t('refresh')}</button>
                </div>
                <div className="actions" style={{ marginBottom: '1rem', flexWrap: 'wrap' }}>
                  {['all', 'pending', 'paid', 'demo-paid', 'served', 'cancelled'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      className={`chip ${orderFilter === st ? 'is-active' : ''}`}
                      onClick={() => setOrderFilter(st)}
                    >
                      {st === 'all' ? (lang === 'ID' ? 'Semua' : 'All') : (STATUS_LABEL[st] || st)}
                    </button>
                  ))}
                  <input
                    type="search"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder={lang === 'ID' ? 'Cari nama / order / meja…' : 'Search name / ref / table…'}
                    style={{ maxWidth: '240px' }}
                  />
                </div>
                {renderOrders(null, orders.filter((o) => {
                  if (orderFilter !== 'all' && o.status !== orderFilter) return false;
                  const q = orderSearch.trim().toLowerCase();
                  if (!q) return true;
                  return `${o.orderRef} ${o.customerName} ${o.customerEmail} ${o.notes || ''}`.toLowerCase().includes(q);
                }))}
              </section>
            </>
          )}

          {section === 'bookings' && (
            <section className="admin-card">
              <div className="admin-card-head">
                <div>
                  <h1 className="h2">{t('bookingsTab')}</h1>
                  <p className="meta">
                    {lang === 'ID'
                      ? `Kursi aktif: ${seatStats.bookedSeats} terpesan · Sisa ${seatStats.remainingSeats}/${seatStats.totalSeats} (reset otomatis jam ${String(profile.seatResetHour ?? 21).padStart(2, '0')}:00 & hari berikutnya)`
                      : `Seats: ${seatStats.bookedSeats} booked · ${seatStats.remainingSeats}/${seatStats.totalSeats} left (auto-resets after ${String(profile.seatResetHour ?? 21).padStart(2, '0')}:00 & next day)`}
                  </p>
                </div>
                <div className="actions">
                  <button type="button" className="btn btn-quiet btn-sm" onClick={handleManualSeatReset}>
                    {lang === 'ID' ? '↻ Reset Kursi Manual' : '↻ Reset Seats'}
                  </button>
                  <button type="button" className="btn btn-quiet btn-sm" onClick={() => load(true)}>{t('refresh')}</button>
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
            const filterTypes = ['all', 'chat', 'voice_call', 'cart', 'checkout', 'auth', 'docs_view'];
            return (
              <section className="admin-card">
                <div className="admin-card-head">
                  <h1 className="h2">{lang === 'ID' ? 'Log Aktivitas User' : 'User Activity Log'}</h1>
                  <div className="actions">
                    <button type="button" className="btn btn-quiet btn-sm" onClick={load}>{t('refresh')}</button>
                    <button
                      type="button"
                      className="btn btn-quiet btn-sm"
                      onClick={() => { clearLocalActivityLogs(); load(); }}
                    >
                      {lang === 'ID' ? 'Bersihkan Log Lokal' : 'Clear Local Log'}
                    </button>
                  </div>
                </div>
                <div className="actions" style={{ marginBottom: '1rem', flexWrap: 'wrap' }}>
                  {filterTypes.map((ft) => (
                    <button
                      key={ft}
                      type="button"
                      className={`chip ${activityFilter === ft ? 'is-active' : ''}`}
                      onClick={() => setActivityFilter(ft)}
                    >
                      {ft === 'all' ? (lang === 'ID' ? 'Semua' : 'All') : ft}
                    </button>
                  ))}
                  <input
                    type="search"
                    value={activitySearch}
                    onChange={(e) => setActivitySearch(e.target.value)}
                    placeholder={lang === 'ID' ? 'Cari user / aktivitas…' : 'Search user / activity…'}
                    style={{ maxWidth: '240px' }}
                  />
                </div>
                {filtered.length ? (
                  <div className="admin-table">
                    {filtered.map((item) => (
                      <div className="admin-table-row" key={item.id}>
                        <div>
                          <b>{item.action}</b>
                          <span className="meta">
                            {item.userEmail || 'Guest'} · {item.path || '/'} {item.detail ? `· ${item.detail}` : ''}
                          </span>
                        </div>
                        <span className="status-badge">{item.type}</span>
                        <span className="meta">{new Date(item.createdAt).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="meta">{lang === 'ID' ? 'Tidak ada aktivitas yang cocok.' : 'No matching activity found.'}</p>
                )}
              </section>
            );
          })()}

          {section === 'categories' && (
            <div className="admin-split">
              <section className="admin-card">
                <div className="admin-card-head"><h1 className="h2">{t('categories')}</h1><button type="button" className="btn btn-primary btn-sm" onClick={openNewCategory}>+ {t('newCategory')}</button></div>
                <div className="admin-table">
                  {categories.map((row) => (
                    <div className="admin-table-row" key={row.id}>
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
                  <label className="field">
                    <span>{lang === 'ID' ? 'Jumlah Total Kursi' : 'Total Seats'} ({lang === 'ID' ? `Terpesan ${seatStats.bookedSeats} · Sisa ${seatStats.remainingSeats}` : `Booked ${seatStats.bookedSeats} · Left ${seatStats.remainingSeats}`})</span>
                    <input
                      type="number"
                      min="0"
                      value={profileDraft.totalSeats ?? 60}
                      onChange={(e) => setProfileDraft({ ...profileDraft, totalSeats: Math.max(0, Number(e.target.value) || 0) })}
                    />
                  </label>
                  <label className="field">
                    <span>{lang === 'ID' ? 'Batas Jam Reset Kursi (0–23)' : 'Daily Seat Reset Hour (0–23)'}</span>
                    <input
                      type="number"
                      min="0"
                      max="23"
                      value={profileDraft.seatResetHour ?? 21}
                      onChange={(e) => setProfileDraft({ ...profileDraft, seatResetHour: Math.min(23, Math.max(0, Number(e.target.value) || 0)) })}
                    />
                  </label>
                  <label className="field admin-span-2"><span>{t('heroImage')}</span><input value={profileDraft.heroImage} placeholder="https://…" onChange={(e) => setProfileDraft({ ...profileDraft, heroImage: e.target.value })} /></label>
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
