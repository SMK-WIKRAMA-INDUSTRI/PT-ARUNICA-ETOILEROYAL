import { useMemo, useState } from 'react';
import { useI18n } from '../i18n.jsx';

const rupiahShort = (v) => {
  const n = Number(v) || 0;
  if (n >= 1_000_000) return `Rp ${(n / 1_000_000).toFixed(1).replace('.0', '')}jt`;
  if (n >= 1_000) return `Rp ${Math.round(n / 1_000)}rb`;
  return `Rp ${n}`;
};

const rupiah = (v) => `Rp ${new Intl.NumberFormat('id-ID').format(Number(v) || 0)}`;

const DAY_NAMES = {
  ID: ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'],
  EN: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
};

export default function AdminCharts({ orders = [], bookings = [], seatStats }) {
  const { isId } = useI18n();
  const [hoveredDay, setHoveredDay] = useState(null);
  const dayNames = DAY_NAMES[isId ? 'ID' : 'EN'];

  const dailySeries = useMemo(() => {
    const days = [];
    const today = new Date();
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      days.push({
        iso,
        label: dayNames[d.getDay()],
        revenue: 0,
        count: 0,
      });
    }
    const byIso = new Map(days.map((d) => [d.iso, d]));
    for (const order of orders) {
      if (order.status === 'cancelled' || order.status === 'failed') continue;
      const iso = String(order.createdAt || '').slice(0, 10);
      const bucket = byIso.get(iso);
      if (bucket) {
        bucket.revenue += Number(order.subtotalIdr) || 0;
        bucket.count += 1;
      }
    }
    return days;
  }, [orders, dayNames]);

  const maxRev = Math.max(1, ...dailySeries.map((d) => d.revenue));
  const totalWeekRev = dailySeries.reduce((s, d) => s + d.revenue, 0);
  const totalWeekOrders = dailySeries.reduce((s, d) => s + d.count, 0);

  const bookingCounts = useMemo(() => {
    let proses = 0;
    let terima = 0;
    let tolak = 0;
    for (const b of bookings) {
      if (b.status === 'confirmed') terima += 1;
      else if (b.status === 'declined') tolak += 1;
      else proses += 1;
    }
    return { proses, terima, tolak, total: bookings.length || 1 };
  }, [bookings]);

  const totalSeats = Math.max(1, seatStats.totalSeats || 60);
  const occupiedPct = Math.min(100, Math.round((seatStats.bookedSeats / totalSeats) * 100));
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference - (occupiedPct / 100) * circumference;

  return (
    <div className="admin-charts-grid">
      <section className="admin-card admin-chart-card">
        <div className="admin-card-head">
          <div>
            <h2>{isId ? 'Tren Pendapatan & Pesanan (7 Hari)' : 'Revenue & Orders Trend (7 Days)'}</h2>
            <p className="meta">
              {hoveredDay
                ? `${hoveredDay.label} (${hoveredDay.iso}): ${rupiah(hoveredDay.revenue)} · ${hoveredDay.count} ${isId ? 'pesanan' : 'orders'}`
                : `${isId ? 'Total 7 hari' : '7-day total'}: ${rupiah(totalWeekRev)} · ${totalWeekOrders} ${isId ? 'pesanan' : 'orders'}`}
            </p>
          </div>
          <span className="admin-chart-pill">{rupiahShort(maxRev)} {isId ? 'maks' : 'max'}</span>
        </div>
        <div className="admin-bar-chart" role="img" aria-label="Grafik tren pendapatan 7 hari terakhir">
          {dailySeries.map((day) => {
            const pct = day.revenue > 0 ? Math.max(10, Math.round((day.revenue / maxRev) * 100)) : 4;
            const active = hoveredDay?.iso === day.iso;
            return (
              <div
                key={day.iso}
                className={`admin-bar-col ${active ? 'is-active' : ''}`}
                onMouseEnter={() => setHoveredDay(day)}
                onMouseLeave={() => setHoveredDay(null)}
              >
                <span className="admin-bar-val">{day.count > 0 ? `${day.count}` : ''}</span>
                <div className="admin-bar-track">
                  <div className="admin-bar-fill" style={{ height: `${pct}%` }} />
                </div>
                <span className="admin-bar-label">{day.label}</span>
              </div>
            );
          })}
        </div>
      </section>

      <section className="admin-card admin-chart-card">
        <div className="admin-card-head">
          <div>
            <h2>{isId ? 'Okupansi Kursi & Status Booking' : 'Seat Occupancy & Booking Status'}</h2>
            <p className="meta">
              {isId
                ? `${seatStats.bookedSeats} terpesan · ${seatStats.remainingSeats} tersedia dari ${seatStats.totalSeats} kursi`
                : `${seatStats.bookedSeats} booked · ${seatStats.remainingSeats} available of ${seatStats.totalSeats} seats`}
            </p>
          </div>
        </div>
        <div className="admin-occupancy-body">
          <div className="admin-donut-wrap">
            <svg viewBox="0 0 100 100" className="admin-donut" aria-hidden="true">
              <circle cx="50" cy="50" r={radius} className="admin-donut-bg" />
              <circle
                cx="50"
                cy="50"
                r={radius}
                className="admin-donut-fill"
                strokeDasharray={circumference}
                strokeDashoffset={strokeOffset}
              />
            </svg>
            <div className="admin-donut-center">
              <b>{occupiedPct}%</b>
              <span>{isId ? 'Terisi' : 'Occupied'}</span>
            </div>
          </div>
          <div className="admin-status-bars">
            <div className="admin-status-bar-row">
              <div><span>{isId ? 'Terima' : 'Accepted'}</span><b>{bookingCounts.terima}</b></div>
              <div className="admin-progress"><i className="is-ok" style={{ width: `${Math.round((bookingCounts.terima / bookingCounts.total) * 100)}%` }} /></div>
            </div>
            <div className="admin-status-bar-row">
              <div><span>{isId ? 'Proses' : 'In Process'}</span><b>{bookingCounts.proses}</b></div>
              <div className="admin-progress"><i className="is-warn" style={{ width: `${Math.round((bookingCounts.proses / bookingCounts.total) * 100)}%` }} /></div>
            </div>
            <div className="admin-status-bar-row">
              <div><span>{isId ? 'Tolak' : 'Declined'}</span><b>{bookingCounts.tolak}</b></div>
              <div className="admin-progress"><i className="is-bad" style={{ width: `${Math.round((bookingCounts.tolak / bookingCounts.total) * 100)}%` }} /></div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
