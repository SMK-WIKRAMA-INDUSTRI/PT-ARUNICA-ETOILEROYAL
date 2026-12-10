import { useEffect, useMemo, useState } from 'react';
import { readLocalBookings } from './orders.js';

const SEAT_RESET_KEY = 'etoile.seatResetAt';

export function localDateStr(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function readSeatResetAt() {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(SEAT_RESET_KEY) || '';
  } catch {
    return '';
  }
}

export function triggerManualSeatReset() {
  if (typeof window === 'undefined') return '';
  const stamp = new Date().toISOString();
  try {
    window.localStorage.setItem(SEAT_RESET_KEY, stamp);
    window.dispatchEvent(new CustomEvent('etoile:bookings-updated', { detail: { resetAt: stamp } }));
  } catch { /* ignore */ }
  return stamp;
}

export function parseGuestCount(value) {
  const match = String(value || '').match(/\d+/);
  if (!match) return 1;
  const parsed = Number(match[0]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

export function isBookingActiveForSeats(booking, now = new Date(), cutoffHour = 21, resetAt = readSeatResetAt()) {
  if (!booking) return false;
  if (booking.status === 'cancelled' || booking.status === 'declined' || booking.seatsReleased) {
    return false;
  }
  if (resetAt && booking.createdAt && String(booking.createdAt) <= String(resetAt)) {
    return false;
  }
  const today = localDateStr(now);
  const dateStr = String(booking.bookingDate || '').slice(0, 10);
  if (dateStr) {
    if (dateStr < today) return false;
    if (dateStr === today && now.getHours() >= (Number(cutoffHour) || 21)) {
      return false;
    }
  }
  return true;
}

export function computeSeatStats(totalSeatsInput, bookings = [], now = new Date(), cutoffHour = 21) {
  const totalSeats = Math.max(0, Number(totalSeatsInput) || 0);
  const resetAt = readSeatResetAt();
  const bookedSeats = (Array.isArray(bookings) ? bookings : [])
    .filter((b) => isBookingActiveForSeats(b, now, cutoffHour, resetAt))
    .reduce((sum, b) => sum + parseGuestCount(b.guests), 0);
  const remainingSeats = Math.max(0, totalSeats - bookedSeats);
  return { totalSeats, bookedSeats, remainingSeats };
}

export function useSeatStats(totalSeatsInput, externalBookings = null, cutoffHour = 21) {
  const [localBookings, setLocalBookings] = useState(() => readLocalBookings());
  const [tick, setTick] = useState(() => Date.now());

  useEffect(() => {
    const sync = () => {
      setLocalBookings(readLocalBookings());
      setTick(Date.now());
    };
    window.addEventListener('etoile:bookings-updated', sync);
    const onStorage = (e) => {
      if (e.key === 'etoile.bookings' || e.key === 'etoile.catalog.profile' || e.key === SEAT_RESET_KEY) sync();
    };
    window.addEventListener('storage', onStorage);
    const interval = setInterval(() => setTick(Date.now()), 60_000);
    return () => {
      window.removeEventListener('etoile:bookings-updated', sync);
      window.removeEventListener('storage', onStorage);
      clearInterval(interval);
    };
  }, []);

  const bookings = externalBookings ?? localBookings;
  return useMemo(
    () => computeSeatStats(totalSeatsInput, bookings, new Date(tick), cutoffHour),
    [totalSeatsInput, bookings, tick, cutoffHour]
  );
}
