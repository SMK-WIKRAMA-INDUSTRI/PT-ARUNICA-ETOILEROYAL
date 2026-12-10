import { useEffect, useMemo, useState } from 'react';
import { readLocalBookings } from './orders.js';

export function parseGuestCount(value) {
  const match = String(value || '').match(/\d+/);
  if (!match) return 1;
  const parsed = Number(match[0]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

export function computeSeatStats(totalSeatsInput, bookings = []) {
  const totalSeats = Math.max(0, Number(totalSeatsInput) || 0);
  const bookedSeats = (Array.isArray(bookings) ? bookings : [])
    .filter((b) => b && b.status !== 'cancelled' && b.status !== 'declined')
    .reduce((sum, b) => sum + parseGuestCount(b.guests), 0);
  const remainingSeats = Math.max(0, totalSeats - bookedSeats);
  return { totalSeats, bookedSeats, remainingSeats };
}

export function useSeatStats(totalSeatsInput, externalBookings = null) {
  const [localBookings, setLocalBookings] = useState(() => readLocalBookings());

  useEffect(() => {
    const sync = () => setLocalBookings(readLocalBookings());
    window.addEventListener('etoile:bookings-updated', sync);
    const onStorage = (e) => {
      if (e.key === 'etoile.bookings' || e.key === 'etoile.catalog.profile') sync();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('etoile:bookings-updated', sync);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const bookings = externalBookings ?? localBookings;
  return useMemo(() => computeSeatStats(totalSeatsInput, bookings), [totalSeatsInput, bookings]);
}
