import { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import Dialog from './Dialog.jsx';
import { useI18n } from '../i18n.jsx';
import { useCatalog } from '../lib/catalog.jsx';
import { logUserActivity } from '../lib/activityLog.js';
import { deleteBooking, fetchUserBookings } from '../lib/orders.js';
import { isSupabaseConfigured, supabase } from '../lib/supabase.js';

const STATUS_TEXT = {
  ID: { confirmed: 'Accept · Diterima', requested: 'Proses', declined: 'Tolak · Ditolak' },
  EN: { confirmed: 'Accepted', requested: 'In Process', declined: 'Declined' },
};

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

export default function AccountModal({ open, onClose, user, lang, restaurant, onDeleted }) {
  const { isId } = useI18n();
  const { localizeDish } = useCatalog();
  const [bookings, setBookings] = useState([]);
  const [qrMap, setQrMap] = useState({});
  const [loading, setLoading] = useState(false);
  const [busyRef, setBusyRef] = useState('');

  const refresh = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const list = await fetchUserBookings(user);
      setBookings(list);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!open || !user) return undefined;
    refresh();
    const onUpdate = () => refresh();
    window.addEventListener('etoile:bookings-updated', onUpdate);
    const onStorage = (e) => {
      if (e.key === 'etoile.bookings') refresh();
    };
    window.addEventListener('storage', onStorage);

    let channel = null;
    if (isSupabaseConfigured && supabase && user.id && !user.isDemo) {
      channel = supabase
        .channel(`user-bookings-${user.id}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings', filter: `user_id=eq.${user.id}` }, () => refresh())
        .subscribe();
    }

    return () => {
      window.removeEventListener('etoile:bookings-updated', onUpdate);
      window.removeEventListener('storage', onStorage);
      if (channel && supabase) supabase.removeChannel(channel);
    };
  }, [open, user, refresh]);

  useEffect(() => {
    let cancelled = false;
    const accepted = bookings.filter((b) => b.status === 'confirmed');
    if (!accepted.length) return undefined;

    (async () => {
      const next = {};
      for (const b of accepted) {
        try {
          next[b.bookingRef] = await QRCode.toDataURL(qrPayloadFor(b, restaurant?.name), {
            width: 180,
            margin: 1,
            color: { dark: '#11100f', light: '#ffffff' },
          });
        } catch {
          /* ignore QR error */
        }
      }
      if (!cancelled) setQrMap((prev) => ({ ...prev, ...next }));
    })();

    return () => { cancelled = true; };
  }, [bookings, restaurant?.name]);

  const handleDelete = async (booking) => {
    setBusyRef(booking.bookingRef);
    try {
      await deleteBooking(booking, user);
      setBookings((prev) => prev.filter((b) => b.bookingRef !== booking.bookingRef));
      logUserActivity({
        type: 'reservation',
        action: 'User menghapus struk/reservasi',
        detail: `${booking.bookingRef} · ${booking.bookingDate}`,
        userEmail: user?.email,
      });
      onDeleted?.(booking);
    } finally {
      setBusyRef('');
    }
  };

  if (!user) return null;

  const labels = STATUS_TEXT[isId ? 'ID' : 'EN'];

  return (
    <Dialog open={open} onClose={onClose} labelledBy="account-modal-title" className="modal modal-wide account-modal">
      <p className="hero-eyebrow">{isId ? 'AKUN & STRUK RESERVASI' : 'ACCOUNT & RESERVATION RECEIPTS'}</p>
      <h2 id="account-modal-title" className="dialog-title">{user.full_name || user.email}</h2>
      <p className="modal-copy">
        {user.email} · {isId ? 'Reservasi yang sudah di-Accept otomatis menampilkan struk & QR Code untuk di-scan saat kedatangan.' : 'Accepted reservations automatically show a digital receipt & scannable QR Code upon arrival.'}
      </p>

      <div className="account-modal-bar">
        <span className="meta">
          {isId ? `Total reservasi: ${bookings.length}` : `Total reservations: ${bookings.length}`}
        </span>
        <button type="button" className="btn btn-quiet btn-sm" onClick={refresh} disabled={loading}>
          {loading ? '…' : (isId ? '↻ Segarkan' : '↻ Refresh')}
        </button>
      </div>

      {bookings.length === 0 ? (
        <p className="admin-empty">
          {isId ? 'Belum ada reservasi di akun ini.' : 'No reservations found for this account yet.'}
        </p>
      ) : (
        <div className="receipt-list">
          {bookings.map((booking) => {
            const status = booking.status || 'requested';
            const isAccepted = status === 'confirmed';
            const qrUrl = qrMap[booking.bookingRef];
            const dishName = booking.dishId ? localizeDish({ id: booking.dishId, name: booking.dishId }, lang).name : '';

            return (
              <article key={booking.bookingRef} className={`receipt-card ${isAccepted ? 'is-accepted' : ''}`}>
                <div className="receipt-head">
                  <div>
                    <span className="receipt-ref">{booking.bookingRef}</span>
                    <h3>{booking.guestName}</h3>
                  </div>
                  <span className={`status-badge status-${status}`}>{labels[status] || status}</span>
                </div>

                <div className="receipt-body">
                  <dl className="receipt-details">
                    <div>
                      <dt>{isId ? 'Tanggal & Jam' : 'Date & Time'}</dt>
                      <dd>{booking.bookingDate} · {booking.bookingTime}</dd>
                    </div>
                    <div>
                      <dt>{isId ? 'Tamu & Area' : 'Party & Seating'}</dt>
                      <dd>{booking.guests} · {booking.seating}</dd>
                    </div>
                    {dishName && (
                      <div>
                        <dt>{isId ? 'Hidangan Pilihan' : 'Selected Dish'}</dt>
                        <dd>{dishName}</dd>
                      </div>
                    )}
                    {booking.notes && (
                      <div>
                        <dt>{isId ? 'Catatan' : 'Notes'}</dt>
                        <dd>{booking.notes}</dd>
                      </div>
                    )}
                  </dl>

                  {isAccepted && (
                    <div className="receipt-qr-box">
                      {qrUrl ? (
                        <img
                          src={qrUrl}
                          alt={`QR ${booking.bookingRef}`}
                          width="140"
                          height="140"
                          className="receipt-qr-img"
                        />
                      ) : (
                        <span className="meta">{isId ? 'Membuat QR…' : 'Generating QR…'}</span>
                      )}
                      <span className="receipt-qr-caption">
                        {isId ? 'Scan QR saat tiba di restoran' : 'Scan QR upon arrival'}
                      </span>
                    </div>
                  )}
                </div>

                <div className="receipt-actions">
                  {isAccepted && qrUrl && (
                    <a
                      href={qrUrl}
                      download={`struk-${booking.bookingRef}.png`}
                      className="btn btn-primary btn-sm"
                    >
                      {isId ? 'Unduh QR Struk' : 'Download QR'}
                    </a>
                  )}
                  {isAccepted && (
                    <button type="button" className="btn btn-quiet btn-sm" onClick={() => window.print()}>
                      {isId ? 'Cetak Struk' : 'Print Receipt'}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-quiet btn-sm receipt-delete-btn"
                    disabled={busyRef === booking.bookingRef}
                    onClick={() => handleDelete(booking)}
                  >
                    {busyRef === booking.bookingRef ? '…' : (isId ? 'Hapus' : 'Delete')}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </Dialog>
  );
}
