import { MENU_DATA } from '../data.js';
import { convertFromEur } from '../currency.js';
import { isSupabaseConfigured, supabase } from './supabase.js';

const ORDERS_KEY = 'etoile.orders';
const BOOKINGS_KEY = 'etoile.bookings';

function read(key) {
  try {
    const value = JSON.parse(window.localStorage.getItem(key) || '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function write(key, value) {
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
  return value;
}

export function makeOrderRef(date = new Date()) {
  const stamp = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `ER-${stamp}-${suffix}`;
}

export function priceItems(lines, products = MENU_DATA) {
  const menu = Array.isArray(products) ? products : MENU_DATA;
  return lines.map((line) => {
    const dish = menu.find((entry) => entry.id === line.id);
    return {
      id: line.id,
      name: dish?.name || line.id,
      qty: line.qty,
      unitPriceEur: Number(dish?.price) || 0,
      unitPriceIdr: convertFromEur(Number(dish?.price) || 0, 'IDR')
    };
  });
}

export function buildOrder({ customer, lines, displayCurrency, user, note = '', products = MENU_DATA }) {
  const items = priceItems(lines, products);
  return {
    orderRef: makeOrderRef(),
    customerName: customer.name.trim(),
    customerEmail: customer.email.trim(),
    customerPhone: customer.phone.trim(),
    userId: user?.isDemo ? null : (user?.id || null),
    userEmail: user?.email || null,
    items,
    subtotalIdr: items.reduce((sum, item) => sum + item.unitPriceIdr * item.qty, 0),
    totalEur: items.reduce((sum, item) => sum + item.unitPriceEur * item.qty, 0),
    displayCurrency,
    status: 'pending',
    paymentProvider: 'midtrans',
    midtransOrderId: null,
    notes: note.trim(),
    createdAt: new Date().toISOString()
  };
}

export function readLocalOrders() {
  return read(ORDERS_KEY).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export function saveLocalOrder(order) {
  const current = read(ORDERS_KEY).filter((entry) => entry.orderRef !== order.orderRef);
  return write(ORDERS_KEY, [order, ...current]);
}

export function writeLocalOrders(orders) {
  return write(ORDERS_KEY, Array.isArray(orders) ? orders.slice(0, 100) : []);
}

export function updateLocalOrder(orderRef, patch) {
  const next = read(ORDERS_KEY).map((order) => order.orderRef === orderRef ? { ...order, ...patch } : order);
  write(ORDERS_KEY, next);
  return next.find((order) => order.orderRef === orderRef) || null;
}

export async function updateOrderStatus(orderRef, nextStatus) {
  const validStatuses = ['pending', 'paid', 'demo-paid', 'failed', 'served', 'cancelled'];
  if (!validStatuses.includes(nextStatus)) {
    throw new Error(`Invalid order status: ${nextStatus}`);
  }
  updateLocalOrder(orderRef, { status: nextStatus });

  if (!isSupabaseConfigured || !supabase) {
    return { ok: true, supabaseSynced: false, reason: 'Supabase not configured' };
  }

  const { data, error } = await supabase
    .from('orders')
    .update({ status: nextStatus })
    .eq('order_ref', orderRef)
    .select('order_ref,status')
    .maybeSingle();

  if (error) {
    return { ok: true, supabaseSynced: false, reason: error.message };
  }
  return { ok: true, supabaseSynced: Boolean(data), row: data || null };
}

// Supabase is optional: guest checkout and the sandbox demo work without it.
export async function pushOrderToSupabase(order) {
  if (!isSupabaseConfigured || !supabase) return false;
  const { error } = await supabase.from('orders').insert({
    order_ref: order.orderRef,
    user_id: order.userId,
    customer_name: order.customerName,
    customer_email: order.customerEmail,
    customer_phone: order.customerPhone,
    items: order.items,
    subtotal_idr: order.subtotalIdr,
    display_currency: order.displayCurrency,
    status: order.status,
    payment_provider: order.paymentProvider,
    midtrans_order_id: order.midtransOrderId,
    notes: order.notes || null
  });
  if (error) {
    // The local copy still works; log once so setup issues are visible.
    console.warn('Order was not mirrored to Supabase:', error.message);
    return false;
  }
  return true;
}

export async function fetchAdminOrders() {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase.from('orders')
    .select('*').order('created_at', { ascending: false }).limit(100);
  if (error) throw error;
  return (data || []).map((row) => ({
    orderRef: row.order_ref,
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    customerPhone: row.customer_phone,
    items: row.items || [],
    subtotalIdr: row.subtotal_idr,
    displayCurrency: row.display_currency,
    status: row.status,
    paymentProvider: row.payment_provider,
    notes: row.notes,
    createdAt: row.created_at
  }));
}

export function readLocalBookings() {
  return read(BOOKINGS_KEY).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export function saveLocalBooking(booking) {
  const current = read(BOOKINGS_KEY).filter((entry) => entry.bookingRef !== booking.bookingRef);
  const next = write(BOOKINGS_KEY, [booking, ...current]);
  try {
    window.dispatchEvent(new CustomEvent('etoile:bookings-updated', { detail: booking }));
  } catch { /* ignore */ }
  return next;
}

export function writeLocalBookings(bookings) {
  return write(BOOKINGS_KEY, Array.isArray(bookings) ? bookings.slice(0, 100) : []);
}

export async function syncLocalToSupabase(user, remoteOrders = [], remoteBookings = []) {
  if (!isSupabaseConfigured || !supabase || !user || user.isDemo) {
    return { pushedOrders: 0, pushedBookings: 0 };
  }
  const remoteOrderRefs = new Set(remoteOrders.map((o) => o.orderRef));
  const remoteBookingKeys = new Set(
    remoteBookings.map((b) => b.bookingRef || `${b.guestEmail}|${b.bookingDate}|${b.bookingTime}`)
  );

  let pushedOrders = 0;
  for (const order of readLocalOrders()) {
    if (order?.orderRef && !remoteOrderRefs.has(order.orderRef)) {
      const ok = await pushOrderToSupabase(order);
      if (ok) pushedOrders += 1;
    }
  }

  let pushedBookings = 0;
  for (const booking of readLocalBookings()) {
    const key = booking?.bookingRef || `${booking?.guestEmail}|${booking?.bookingDate}|${booking?.bookingTime}`;
    const alreadyExists = remoteBookingKeys.has(key) || remoteBookings.some(
      (b) => b.guestEmail === booking.guestEmail && b.bookingDate === booking.bookingDate && b.bookingTime === booking.bookingTime
    );
    if (booking?.guestEmail && !alreadyExists) {
      const ok = await pushBookingToSupabase(booking, user);
      if (ok) pushedBookings += 1;
    }
  }

  return { pushedOrders, pushedBookings };
}

export async function pushBookingToSupabase(booking, user) {
  if (!isSupabaseConfigured || !supabase || !user || user.isDemo) return false;
  const basePayload = {
    user_id: user.id,
    guest_name: booking.guestName,
    guest_email: booking.guestEmail,
    guest_phone: booking.guestPhone,
    booking_date: booking.bookingDate,
    booking_time: booking.bookingTime,
    guests: booking.guests,
    seating: booking.seating,
    dish_id: booking.dishId,
    notes: booking.notes || null
  };
  let { error } = await supabase.from('bookings').insert({
    booking_ref: booking.bookingRef,
    ...basePayload
  });
  if (error && /booking_ref/i.test(error.message || '')) {
    ({ error } = await supabase.from('bookings').insert(basePayload));
  }
  if (error) {
    console.warn('Booking was not saved to Supabase:', error.message);
    return false;
  }
  return true;
}

export async function fetchAdminBookings() {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase.from('bookings')
    .select('*').order('created_at', { ascending: false }).limit(100);
  if (error) throw error;
  return (data || []).map((row) => ({
    id: row.id,
    bookingRef: row.booking_ref || row.id?.slice(0, 8)?.toUpperCase() || 'BOOKING',
    guestName: row.guest_name,
    guestEmail: row.guest_email,
    guestPhone: row.guest_phone,
    bookingDate: row.booking_date,
    bookingTime: row.booking_time,
    guests: row.guests,
    seating: row.seating,
    dishId: row.dish_id,
    notes: row.notes,
    status: row.status,
    createdAt: row.created_at
  }));
}

export function updateLocalBookingStatus(bookingRef, status) {
  const current = read(BOOKINGS_KEY);
  const updated = current.map((entry) => (
    entry.bookingRef === bookingRef ? { ...entry, status } : entry
  ));
  write(BOOKINGS_KEY, updated);
  try {
    window.dispatchEvent(new CustomEvent('etoile:bookings-updated', { detail: { bookingRef, status } }));
  } catch { /* ignore */ }
  return updated;
}

export async function updateBookingStatus(booking, nextStatus) {
  const validStatuses = ['requested', 'confirmed', 'declined'];
  if (!validStatuses.includes(nextStatus)) {
    throw new Error(`Invalid booking status: ${nextStatus}`);
  }
  updateLocalBookingStatus(booking.bookingRef, nextStatus);

  if (!isSupabaseConfigured || !supabase) {
    return { ok: true, supabaseSynced: false, reason: 'Supabase not configured' };
  }

  let data = null;
  let error = null;
  if (booking.id) {
    ({ data, error } = await supabase
      .from('bookings')
      .update({ status: nextStatus })
      .eq('id', booking.id)
      .select('id,status')
      .maybeSingle());
  } else {
    ({ data, error } = await supabase
      .from('bookings')
      .update({ status: nextStatus })
      .eq('booking_ref', booking.bookingRef)
      .select('id,status')
      .maybeSingle());
    if (error && /booking_ref/i.test(error.message || '')) {
      ({ data, error } = await supabase
        .from('bookings')
        .update({ status: nextStatus })
        .eq('guest_email', booking.guestEmail)
        .eq('booking_date', booking.bookingDate)
        .eq('booking_time', booking.bookingTime)
        .select('id,status')
        .maybeSingle());
    }
  }
  if (error) {
    return { ok: true, supabaseSynced: false, reason: error.message };
  }
  return { ok: true, supabaseSynced: Boolean(data), row: data || null };
}

function mapBookingRow(row) {
  return {
    id: row.id,
    bookingRef: row.booking_ref || row.id?.slice(0, 8)?.toUpperCase() || 'BOOKING',
    guestName: row.guest_name,
    guestEmail: row.guest_email,
    guestPhone: row.guest_phone,
    bookingDate: row.booking_date,
    bookingTime: row.booking_time,
    guests: row.guests,
    seating: row.seating,
    dishId: row.dish_id,
    notes: row.notes,
    status: row.status,
    createdAt: row.created_at
  };
}

export async function fetchUserBookings(user) {
  if (!user) return [];
  const email = String(user.email || '').trim().toLowerCase();
  const local = readLocalBookings().filter((b) => (
    !email || String(b.guestEmail || '').trim().toLowerCase() === email || user.isDemo
  ));
  if (!isSupabaseConfigured || !supabase || user.isDemo || !user.id) return local;

  try {
    const { data, error } = await supabase
      .from('bookings')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50);
    if (error || !Array.isArray(data)) return local;
    const remote = data.map(mapBookingRow);
    const byRef = new Map(remote.map((r) => [r.bookingRef, r]));
    for (const item of local) {
      if (!byRef.has(item.bookingRef)) byRef.set(item.bookingRef, item);
    }
    return [...byRef.values()].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  } catch {
    return local;
  }
}

export function deleteLocalBooking(bookingRef) {
  const next = write(
    BOOKINGS_KEY,
    read(BOOKINGS_KEY).filter((entry) => entry.bookingRef !== bookingRef)
  );
  try {
    window.dispatchEvent(new CustomEvent('etoile:bookings-updated', { detail: { bookingRef, deleted: true } }));
  } catch { /* ignore */ }
  return next;
}

export async function deleteBooking(booking, user) {
  deleteLocalBooking(booking.bookingRef);
  if (!isSupabaseConfigured || !supabase || !user || user.isDemo) {
    return { ok: true, supabaseSynced: false };
  }
  try {
    let error = null;
    if (booking.id) {
      ({ error } = await supabase.from('bookings').delete().eq('id', booking.id));
    } else {
      ({ error } = await supabase.from('bookings').delete().eq('booking_ref', booking.bookingRef));
      if (error && /booking_ref/i.test(error.message || '')) {
        ({ error } = await supabase
          .from('bookings')
          .delete()
          .eq('guest_email', booking.guestEmail)
          .eq('booking_date', booking.bookingDate)
          .eq('booking_time', booking.bookingTime));
      }
    }
    if (error) return { ok: true, supabaseSynced: false, reason: error.message };
    return { ok: true, supabaseSynced: true };
  } catch (err) {
    return { ok: true, supabaseSynced: false, reason: err?.message || 'Delete failed' };
  }
}

export async function updateUserBooking(booking, patch, user) {
  const next = { ...booking, ...patch };
  saveLocalBooking(next);
  if (!isSupabaseConfigured || !supabase || !user || user.isDemo) {
    return { ok: true, supabaseSynced: false, booking: next };
  }
  const payload = {
    booking_date: next.bookingDate,
    booking_time: next.bookingTime,
    guests: next.guests,
    seating: next.seating,
    notes: next.notes || null,
  };
  try {
    let error = null;
    if (booking.id) {
      ({ error } = await supabase.from('bookings').update(payload).eq('id', booking.id));
    } else {
      ({ error } = await supabase.from('bookings').update(payload).eq('booking_ref', booking.bookingRef));
      if (error && /booking_ref/i.test(error.message || '')) {
        ({ error } = await supabase
          .from('bookings')
          .update(payload)
          .eq('guest_email', booking.guestEmail)
          .eq('booking_date', booking.bookingDate)
          .eq('booking_time', booking.bookingTime));
      }
    }
    if (error) return { ok: true, supabaseSynced: false, reason: error.message, booking: next };
    return { ok: true, supabaseSynced: true, booking: next };
  } catch (err) {
    return { ok: true, supabaseSynced: false, reason: err?.message || 'Update failed', booking: next };
  }
}

export async function fetchUserOrders(user) {
  if (!user) return [];
  const email = String(user.email || '').trim().toLowerCase();
  const local = readLocalOrders().filter((o) => (
    !email || String(o.customerEmail || '').trim().toLowerCase() === email || user.isDemo
  ));
  if (!isSupabaseConfigured || !supabase || user.isDemo || !user.id) return local;
  try {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50);
    if (error || !Array.isArray(data)) return local;
    const remote = data.map((row) => ({
      orderRef: row.order_ref,
      customerName: row.customer_name,
      customerEmail: row.customer_email,
      customerPhone: row.customer_phone,
      items: row.items || [],
      subtotalIdr: row.subtotal_idr,
      displayCurrency: row.display_currency,
      status: row.status,
      paymentProvider: row.payment_provider,
      notes: row.notes,
      createdAt: row.created_at,
    }));
    const byRef = new Map(remote.map((r) => [r.orderRef, r]));
    for (const item of local) {
      if (!byRef.has(item.orderRef)) byRef.set(item.orderRef, item);
    }
    return [...byRef.values()].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  } catch {
    return local;
  }
}
