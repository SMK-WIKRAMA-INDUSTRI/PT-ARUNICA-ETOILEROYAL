import { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import AuthModal from './components/AuthModal.jsx';
import { useI18n } from './i18n.jsx';
import { logUserActivity } from './lib/activityLog.js';
import { useAuth } from './lib/auth.jsx';
import { useCatalog } from './lib/catalog.jsx';
import { deleteBooking, fetchUserBookings, fetchUserOrders, updateUserBooking } from './lib/orders.js';
import { navigate } from './lib/router.js';
import { isSupabaseConfigured, supabase } from './lib/supabase.js';

const BOOKING_STATUS_LABEL = {
  ID: { confirmed: 'Accept · Diterima', requested: 'Proses · Menunggu', declined: 'Tolak · Ditolak' },
  EN: { confirmed: 'Accepted', requested: 'In Process', declined: 'Declined' },
};

const ORDER_STATUS_LABEL = {
  ID: { pending: 'Menunggu / Kasir', paid: 'Lunas', 'demo-paid': 'Demo Lunas', served: 'Selesai', cancelled: 'Dibatalkan', failed: 'Gagal' },
  EN: { pending: 'Pending / Cashier', paid: 'Paid', 'demo-paid': 'Demo Paid', served: 'Served', cancelled: 'Cancelled', failed: 'Failed' },
};

const rupiah = (value) => `Rp ${new Intl.NumberFormat('id-ID').format(Number(value) || 0)}`;

function qrPayloadFor(booking, restaurantName) {
  return [
    restaurantName || 'ÉTOILE ROYALE',
    `REF: ${booking.bookingRef}`,
    `GUEST: ${booking.guestName}`,
    `DATE: ${booking.bookingDate} ${booking.bookingTime}`,
    `PARTY: ${booking.guests}`,
    `AREA: ${booking.seating}`,
    'STATUS: ACCEPTED',
  ].join('\n');
}

export default function AccountPage() {
  const { lang, setLang, isId } = useI18n();
  const { user, isAdmin, ready: authReady, signOut } = useAuth();
  const { profile, localizeDish } = useCatalog();
  const [tab, setTab] = useState('bookings');
  const [bookings, setBookings] = useState([]);
  const [orders, setOrders] = useState([]);
  const [qrMap, setQrMap] = useState({});
  const [loading, setLoading] = useState(false);
  const [busyRef, setBusyRef] = useState('');
  const [editingRef, setEditingRef] = useState('');
  const [editDraft, setEditDraft] = useState({ bookingDate: '', bookingTime: '', guests: '', seating: '', notes: '' });
  const [authOpen, setAuthOpen] = useState(false);
  const [toast, setToast] = useState('');

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [bList, oList] = await Promise.all([fetchUserBookings(user), fetchUserOrders(user)]);
      setBookings(bList);
      setOrders(oList);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return undefined;
    loadData();
    const onUpdate = () => loadData();
    window.addEventListener('etoile:bookings-updated', onUpdate);
    const onStorage = (e) => {
      if (e.key === 'etoile.bookings' || e.key === 'etoile.orders') loadData();
    };
    window.addEventListener('storage', onStorage);

    let channel = null;
    if (isSupabaseConfigured && supabase && user.id && !user.isDemo) {
      channel = supabase
        .channel(`account-live-${user.id}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings', filter: `user_id=eq.${user.id}` }, () => loadData())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `user_id=eq.${user.id}` }, () => loadData())
        .subscribe();
    }

    return () => {
      window.removeEventListener('etoile:bookings-updated', onUpdate);
      window.removeEventListener('storage', onStorage);
      if (channel && supabase) supabase.removeChannel(channel);
    };
  }, [user, loadData]);

  useEffect(() => {
    let cancelled = false;
    const accepted = bookings.filter((b) => b.status === 'confirmed');
    if (!accepted.length) return undefined;

    (async () => {
      const next = {};
      for (const b of accepted) {
        try {
          next[b.bookingRef] = await QRCode.toDataURL(qrPayloadFor(b, profile?.name), {
            width: 180,
            margin: 1,
            color: { dark: '#11100f', light: '#ffffff' },
          });
        } catch { /* ignore */ }
      }
      if (!cancelled) setQrMap((prev) => ({ ...prev, ...next }));
    })();
    return () => { cancelled = true; };
  }, [bookings, profile?.name]);

  const startEdit = (booking) => {
    setEditingRef(booking.bookingRef);
    setEditDraft({
      bookingDate: booking.bookingDate || '',
      bookingTime: booking.bookingTime || '19:30',
      guests: booking.guests || '2 Guests',
      seating: booking.seating || 'Le Grand Salon',
      notes: booking.notes || '',
    });
  };

  const saveEdit = async (booking) => {
    setBusyRef(booking.bookingRef);
    try {
      const res = await updateUserBooking(booking, editDraft, user);
      setBookings((prev) => prev.map((b) => (b.bookingRef === booking.bookingRef ? res.booking : b)));
      setEditingRef('');
      logUserActivity({
        type: 'reservation',
        action: 'User mengubah data reservasi',
        detail: `${booking.bookingRef} · ${editDraft.bookingDate} ${editDraft.bookingTime}`,
        userEmail: user?.email,
      });
      notify(isId ? `Reservasi ${booking.bookingRef} diperbarui` : `Reservation ${booking.bookingRef} updated`);
    } finally {
      setBusyRef('');
    }
  };

  const handleDelete = async (booking) => {
    setBusyRef(booking.bookingRef);
    try {
      await deleteBooking(booking, user);
      setBookings((prev) => prev.filter((b) => b.bookingRef !== booking.bookingRef));
      logUserActivity({
        type: 'reservation',
        action: 'User menghapus reservasi',
        detail: `${booking.bookingRef}`,
        userEmail: user?.email,
      });
      notify(isId ? `Reservasi ${booking.bookingRef} dihapus` : `Reservation ${booking.bookingRef} deleted`);
    } finally {
      setBusyRef('');
    }
  };

  if (!authReady) {
    return <div className="admin-loading">{isId ? 'Memuat…' : 'Loading…'}</div>;
  }

  const bookingLabels = BOOKING_STATUS_LABEL[isId ? 'ID' : 'EN'];
  const orderLabels = ORDER_STATUS_LABEL[isId ? 'ID' : 'EN'];

  return (
    <div className="docs-page">
      <header className="docs-topbar">
        <div className="container docs-topbar-inner">
          <div className="docs-brand-group">
            <button type="button" className="btn btn-quiet btn-sm" onClick={() => navigate('site')}>
              ← {isId ? 'Kembali ke Situs' : 'Back to Site'}
            </button>
            <span className="docs-brand-label">ÉTOILE ROYALE · {isId ? 'Akun & Status' : 'My Account'}</span>
          </div>
          <div className="docs-topbar-actions" style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="btn btn-quiet btn-sm" onClick={() => setLang(lang === 'ID' ? 'EN' : 'ID')}>
              {lang === 'ID' ? 'EN' : 'ID'}
            </button>
            {isAdmin && (
              <button type="button" className="btn btn-quiet btn-sm" onClick={() => navigate('admin')}>
                Admin
              </button>
            )}
            {user && (
              <button type="button" className="btn btn-quiet btn-sm" onClick={async () => { await signOut(); navigate('site'); }}>
                {isId ? 'Keluar' : 'Sign out'}
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="container" style={{ paddingTop: '2rem', maxWidth: '960px' }}>
        {!user ? (
          <section className="admin-card" style={{ textAlign: 'center', padding: '2.5rem' }}>
            <p className="hero-eyebrow">{isId ? 'AKUN PENGGUNA' : 'USER ACCOUNT'}</p>
            <h1 className="h2">{isId ? 'Masuk untuk melihat status reservasi & pesanan' : 'Sign in to view your reservations & orders'}</h1>
            <p className="lede" style={{ margin: '0.5rem auto 1.25rem', maxWidth: '48ch' }}>
              {isId
                ? 'Pantau apakah reservasi Anda di-Accept, Proses, atau Ditolak, ubah atau hapus jadwal, serta unduh struk QR Code.'
                : 'Track whether your reservation is Accepted, In Process, or Declined, edit or delete bookings, and download your QR receipt.'}
            </p>
            <button type="button" className="btn btn-primary" onClick={() => setAuthOpen(true)}>
              {isId ? 'Masuk Sekarang' : 'Sign In'}
            </button>
            <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
          </section>
        ) : (
          <>
            <section className="docs-hero" style={{ marginBottom: '1.5rem' }}>
              <p className="eyebrow">{isId ? 'DASBOR AKUN SAYA' : 'MY ACCOUNT DASHBOARD'}</p>
              <h1>{user.full_name || user.email}</h1>
              <p className="docs-lede">{user.email}</p>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={`chip ${tab === 'bookings' ? 'is-active' : ''}`}
                  onClick={() => setTab('bookings')}
                >
                  {isId ? `Reservasi Saya (${bookings.length})` : `My Reservations (${bookings.length})`}
                </button>
                <button
                  type="button"
                  className={`chip ${tab === 'orders' ? 'is-active' : ''}`}
                  onClick={() => setTab('orders')}
                >
                  {isId ? `Pesanan & Checkout (${orders.length})` : `Orders & Checkout (${orders.length})`}
                </button>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => { navigate('site'); setTimeout(() => document.getElementById('reservations')?.scrollIntoView(), 120); }}>
                  + {isId ? 'Buat Reservasi Baru' : 'New Reservation'}
                </button>
                <button type="button" className="btn btn-quiet btn-sm" onClick={loadData} disabled={loading}>
                  {loading ? '…' : (isId ? '↻ Segarkan' : '↻ Refresh')}
                </button>
              </div>
            </section>

            {tab === 'bookings' && (
              <div className="receipt-list" style={{ maxHeight: 'none' }}>
                {bookings.length === 0 ? (
                  <p className="admin-empty">
                    {isId ? 'Belum ada reservasi pada akun ini.' : 'No reservations found for this account yet.'}
                  </p>
                ) : bookings.map((booking) => {
                  const status = booking.status || 'requested';
                  const isAccepted = status === 'confirmed';
                  const isDeclined = status === 'declined';
                  const isEditing = editingRef === booking.bookingRef;
                  const qrUrl = qrMap[booking.bookingRef];
                  const dishName = booking.dishId ? localizeDish({ id: booking.dishId, name: booking.dishId }, lang).name : '';

                  return (
                    <article key={booking.bookingRef} className={`receipt-card ${isAccepted ? 'is-accepted' : ''}`}>
                      <div className="receipt-head">
                        <div>
                          <span className="receipt-ref">{booking.bookingRef}</span>
                          <h3>{booking.guestName}</h3>
                        </div>
                        <span className={`status-badge status-${status}`}>{bookingLabels[status] || status}</span>
                      </div>

                      {isDeclined && (
                        <p className="form-error" style={{ margin: 0 }}>
                          {isId
                            ? 'Reservasi ini ditolak oleh Admin. Anda dapat mengubah jadwal atau menghapusnya.'
                            : 'This reservation was declined by Admin. You can edit the schedule or delete it.'}
                        </p>
                      )}

                      {isEditing ? (
                        <div className="admin-form-grid">
                          <label className="field">
                            <span>{isId ? 'Tanggal' : 'Date'}</span>
                            <input type="date" value={editDraft.bookingDate} onChange={(e) => setEditDraft({ ...editDraft, bookingDate: e.target.value })} />
                          </label>
                          <label className="field">
                            <span>{isId ? 'Jam' : 'Time'}</span>
                            <input value={editDraft.bookingTime} onChange={(e) => setEditDraft({ ...editDraft, bookingTime: e.target.value })} />
                          </label>
                          <label className="field">
                            <span>{isId ? 'Jumlah Tamu' : 'Guests'}</span>
                            <input value={editDraft.guests} onChange={(e) => setEditDraft({ ...editDraft, guests: e.target.value })} />
                          </label>
                          <label className="field">
                            <span>{isId ? 'Area' : 'Seating'}</span>
                            <input value={editDraft.seating} onChange={(e) => setEditDraft({ ...editDraft, seating: e.target.value })} />
                          </label>
                          <label className="field admin-span-2">
                            <span>{isId ? 'Catatan' : 'Notes'}</span>
                            <textarea rows={2} value={editDraft.notes} onChange={(e) => setEditDraft({ ...editDraft, notes: e.target.value })} />
                          </label>
                          <div className="actions admin-span-2">
                            <button type="button" className="btn btn-primary btn-sm" disabled={busyRef === booking.bookingRef} onClick={() => saveEdit(booking)}>
                              {isId ? 'Simpan Perubahan' : 'Save Changes'}
                            </button>
                            <button type="button" className="btn btn-quiet btn-sm" onClick={() => setEditingRef('')}>
                              {isId ? 'Batal' : 'Cancel'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="receipt-body">
                          <dl className="receipt-details">
                            <div><dt>{isId ? 'Tanggal & Jam' : 'Date & Time'}</dt><dd>{booking.bookingDate} · {booking.bookingTime}</dd></div>
                            <div><dt>{isId ? 'Tamu & Area' : 'Party & Seating'}</dt><dd>{booking.guests} · {booking.seating}</dd></div>
                            {dishName && <div><dt>{isId ? 'Hidangan Pilihan' : 'Selected Dish'}</dt><dd>{dishName}</dd></div>}
                            {booking.notes && <div><dt>{isId ? 'Catatan' : 'Notes'}</dt><dd>{booking.notes}</dd></div>}
                          </dl>

                          {isAccepted && (
                            <div className="receipt-qr-box">
                              {qrUrl ? (
                                <img src={qrUrl} alt={`QR ${booking.bookingRef}`} width="140" height="140" className="receipt-qr-img" />
                              ) : (
                                <span className="meta">{isId ? 'Membuat QR…' : 'Generating QR…'}</span>
                              )}
                              <span className="receipt-qr-caption">{isId ? 'Scan QR saat tiba di restoran' : 'Scan QR upon arrival'}</span>
                            </div>
                          )}
                        </div>
                      )}

                      {!isEditing && (
                        <div className="receipt-actions">
                          {isAccepted && qrUrl && (
                            <a href={qrUrl} download={`struk-${booking.bookingRef}.png`} className="btn btn-primary btn-sm">
                              {isId ? 'Unduh QR Struk' : 'Download QR'}
                            </a>
                          )}
                          {isAccepted && (
                            <button type="button" className="btn btn-quiet btn-sm" onClick={() => window.print()}>
                              {isId ? 'Cetak Struk' : 'Print Receipt'}
                            </button>
                          )}
                          <button type="button" className="btn btn-quiet btn-sm" onClick={() => startEdit(booking)}>
                            {isId ? 'Edit' : 'Edit'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-quiet btn-sm receipt-delete-btn"
                            disabled={busyRef === booking.bookingRef}
                            onClick={() => handleDelete(booking)}
                          >
                            {busyRef === booking.bookingRef ? '…' : (isId ? 'Hapus' : 'Delete')}
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}

            {tab === 'orders' && (
              <div className="receipt-list" style={{ maxHeight: 'none' }}>
                {orders.length === 0 ? (
                  <p className="admin-empty">
                    {isId ? 'Belum ada pesanan checkout pada akun ini.' : 'No orders found for this account yet.'}
                  </p>
                ) : orders.map((order) => (
                  <article key={order.orderRef} className="receipt-card">
                    <div className="receipt-head">
                      <div>
                        <span className="receipt-ref">{order.orderRef}</span>
                        <h3>{rupiah(order.subtotalIdr)}</h3>
                      </div>
                      <span className={`status-badge status-${String(order.status).replace(/[^a-z]/g, '')}`}>
                        {orderLabels[order.status] || order.status}
                      </span>
                    </div>
                    <p className="meta" style={{ margin: 0 }}>
                      {(order.items || []).map((i) => `${i.qty}× ${i.name}`).join(', ')}
                    </p>
                    <p className="meta" style={{ margin: 0 }}>
                      {new Date(order.createdAt).toLocaleString()} {order.notes ? `· ${order.notes}` : ''}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </main>

      {toast && <div className="toast admin-toast" role="status">{toast}</div>}
    </div>
  );
}
