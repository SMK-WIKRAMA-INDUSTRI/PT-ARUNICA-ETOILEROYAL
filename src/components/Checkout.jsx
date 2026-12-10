import { useEffect, useState } from 'react';
import { useI18n } from '../i18n.jsx';
import { useAuth } from '../lib/auth.jsx';
import { useCart } from '../lib/cart.jsx';
import { useCatalog } from '../lib/catalog.jsx';
import { logUserActivity } from '../lib/activityLog.js';
import { buildOrder, pushOrderToSupabase, saveLocalOrder, updateLocalOrder } from '../lib/orders.js';
import { confirmPayment, createPayment, getPaymentConfig, loadSnap } from '../lib/payment.js';
import Dialog from './Dialog.jsx';

export default function Checkout({ open, onClose, onOrderComplete, tableNumber = '', onTableChange }) {
  const { t, fmt, lang, currency } = useI18n();
  const isId = lang === 'ID';
  const { user } = useAuth();
  const { lines, subtotalEur, clear } = useCart();
  const { products, localizeDish } = useCatalog();
  const [orderMode, setOrderMode] = useState(tableNumber || !user ? 'dinein' : 'online');
  const [tableInput, setTableInput] = useState(tableNumber || '');
  const [customer, setCustomer] = useState({ name: '', email: '', phone: '' });
  const [notes, setNotes] = useState('');
  const [config, setConfig] = useState({ available: false, enabled: false, clientKey: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    if (!open) return;
    setError('');
    setSuccess(null);
    if (tableNumber) {
      setOrderMode('dinein');
      setTableInput(tableNumber);
    } else if (!user) {
      setOrderMode('dinein');
    }
    getPaymentConfig().then(setConfig);
    setCustomer((current) => ({
      name: current.name || user?.full_name || '',
      email: current.email || user?.email || '',
      phone: current.phone || ''
    }));
  }, [open, tableNumber, user?.full_name, user?.email]);

  const setField = (key) => (event) => setCustomer((current) => ({ ...current, [key]: event.target.value }));

  const record = (order, patch) => {
    const updated = { ...order, ...patch };
    saveLocalOrder(updated);
    setSuccess(updated);
    clear();
    onOrderComplete?.(updated);
  };

  const pay = async () => {
    setError('');
    if (!lines.length) { setError(t('cartEmpty')); return; }

    const isDineIn = orderMode === 'dinein';
    const cleanTable = String(tableInput || '').trim();
    if (isDineIn) {
      if (!customer.name.trim() || !cleanTable) {
        setError(isId ? 'Mohon isi nama dan nomor meja.' : 'Please enter your name and table number.');
        return;
      }
      onTableChange?.(cleanTable);
    } else if (!customer.name.trim() || !customer.email.trim() || !customer.phone.trim()) {
      setError(t('checkoutFillRequired'));
      return;
    }

    const effectiveCustomer = isDineIn
      ? {
          name: customer.name.trim(),
          email: customer.email.trim() || `meja-${cleanTable.replace(/[^a-z0-9]/gi, '') || 'guest'}@dinein.etoile.local`,
          phone: customer.phone.trim() || '-',
        }
      : customer;
    const effectiveNote = isDineIn
      ? `[Meja #${cleanTable}${user ? '' : ' · Offline/Guest'}] ${notes.trim()}`.trim()
      : notes;

    setBusy(true);
    try {
      const order = {
        ...buildOrder({ customer: effectiveCustomer, lines, displayCurrency: currency, user, note: effectiveNote, products }),
        paymentProvider: isDineIn ? 'cashier-dinein' : 'midtrans',
      };
      saveLocalOrder(order);
      await pushOrderToSupabase(order);

      if (isDineIn) {
        logUserActivity({
          type: 'checkout',
          action: `Pesanan meja offline (Meja #${cleanTable})`,
          detail: `${order.orderRef} · ${order.items.length} item`,
          userEmail: effectiveCustomer.email,
        });
        record(order, {
          status: 'pending',
          paymentProvider: 'cashier-dinein',
          tableNumber: cleanTable,
        });
        return;
      }

      if (!config.enabled) {
        // Sandbox simulation: no keys, no external call. Clearly labelled as demo.
        await confirmPayment(order.orderRef).catch(() => ({ demo: true }));
        record(order, { status: 'demo-paid', paymentProvider: 'midtrans-demo', midtransOrderId: `DEMO-${order.orderRef}` });
        return;
      }

      const payment = await createPayment({
        orderRef: order.orderRef,
        items: order.items.map(({ id, qty }) => ({ id, qty })),
        amountIdr: order.subtotalIdr,
        customer
      });
      updateLocalOrder(order.orderRef, { midtransOrderId: payment.orderId });
      const snap = await loadSnap(payment.clientKey || config.clientKey);

      setBusy(false);
      snap.pay(payment.snapToken, {
        onSuccess: async (result) => {
          let status = 'paid';
          try {
            const verified = await confirmPayment(order.orderRef);
            if (verified.verified === false && verified.status === 'pending') status = 'pending';
          } catch { /* Snap success still counts for the demo session */ }
          record(order, { status, midtransOrderId: result?.order_id || payment.orderId, paymentResult: result?.transaction_status || 'settlement' });
        },
        onPending: (result) => record(order, { status: 'pending', midtransOrderId: result?.order_id || payment.orderId }),
        onError: (result) => {
          updateLocalOrder(order.orderRef, { status: 'failed', midtransOrderId: result?.order_id || payment.orderId });
          setError(t('paymentFailed'));
        },
        onClose: () => setBusy(false)
      });
      return;
    } catch (err) {
      setError(err?.message || t('paymentFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} titleId="checkout-title" className="checkout-dialog">
      {success ? (
        <div className="checkout-success">
          <span className="success-mark" aria-hidden="true">✓</span>
          <p className="hero-eyebrow">{t('orderPlaced')}</p>
          <h2 id="checkout-title" className="dialog-title">
            {success.status === 'demo-paid' ? t('demoPaidTitle') : success.status === 'paid' ? t('paidTitle') : t('pendingTitle')}
          </h2>
          <p className="modal-copy">
            {success.status === 'demo-paid' ? t('demoPaidNote') : success.status === 'paid' ? t('paidNote') : t('pendingNote')}
          </p>
          <dl className="facts success-facts">
            <div><dt>{t('orderRef')}</dt><dd><code>{success.orderRef}</code></dd></div>
            {success.tableNumber && <div><dt>{isId ? 'Nomor Meja' : 'Table'}</dt><dd>#{success.tableNumber}</dd></div>}
            <div><dt>{t('total')}</dt><dd>{fmt(success.totalEur ?? success.subtotalIdr / 17500)}</dd></div>
            <div><dt>{t('status')}</dt><dd>{success.paymentProvider === 'cashier-dinein' ? (isId ? 'Bayar di Kasir' : 'Pay at Cashier') : success.status}</dd></div>
          </dl>
          <button type="button" className="btn btn-primary btn-wide btn-pill" onClick={onClose}>{t('done')}</button>
        </div>
      ) : (
        <>
          <p className="hero-eyebrow">{orderMode === 'dinein' ? (isId ? 'PESAN DI MEJA' : 'DINE-IN ORDER') : t('secureCheckout')}</p>
          <h2 id="checkout-title" className="dialog-title">{orderMode === 'dinein' ? (isId ? 'Pesan langsung dari meja.' : 'Order right from your table.') : t('checkoutTitle')}</h2>
          <p className="modal-copy">{orderMode === 'dinein' ? (isId ? 'Masukkan nama & nomor meja, pesanan langsung diteruskan ke dapur dan kasir.' : 'Enter your name & table number to send your order to the kitchen and cashier.') : t('checkoutSubtitle')}</p>

          <div className="checkout-mode-tabs" role="tablist" aria-label={isId ? 'Metode pesan' : 'Order mode'}>
            <button
              type="button"
              role="tab"
              aria-selected={orderMode === 'dinein'}
              className={`chip ${orderMode === 'dinein' ? 'is-active' : ''}`}
              onClick={() => setOrderMode('dinein')}
            >
              {isId ? 'Pesan Meja / Kasir' : 'Table / Cashier'}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={orderMode === 'online'}
              className={`chip ${orderMode === 'online' ? 'is-active' : ''}`}
              onClick={() => setOrderMode('online')}
            >
              {isId ? 'Bayar Online' : 'Pay Online'}
            </button>
          </div>

          <h3 className="checkout-section-title">{t('contactDetails')}</h3>
          <div className="checkout-fields">
            <div className="field">
              <label htmlFor="co-name">{t('fullName')}</label>
              <input id="co-name" autoComplete="name" value={customer.name} onChange={setField('name')} placeholder={t('yourName')} />
            </div>
            {orderMode === 'dinein' ? (
              <div className="field">
                <label htmlFor="co-table">{isId ? 'Nomor Meja' : 'Table Number'}</label>
                <input id="co-table" value={tableInput} onChange={(e) => setTableInput(e.target.value)} placeholder={isId ? 'Contoh: 5 atau VIP-1' : 'e.g. 5 or VIP-1'} />
              </div>
            ) : (
              <>
                <div className="field">
                  <label htmlFor="co-email">{t('email')}</label>
                  <input id="co-email" type="email" autoComplete="email" value={customer.email} onChange={setField('email')} placeholder="email@example.com" />
                </div>
                <div className="field">
                  <label htmlFor="co-phone">{t('phone')}</label>
                  <input id="co-phone" type="tel" autoComplete="tel" value={customer.phone} onChange={setField('phone')} placeholder="+62 …" />
                </div>
              </>
            )}
          </div>
          <div className="field">
            <label htmlFor="co-notes">{t('orderNotes')}</label>
            <textarea id="co-notes" rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder={t('orderNotesPlaceholder')} />
          </div>

          <h3 className="checkout-section-title">{t('orderSummary')}</h3>
          <div className="checkout-lines">
            {lines.map((line) => {
              const dish = localizeDish(line.dish, lang, currency);
              return (
                <div className="checkout-line" key={line.id}>
                  <span>{dish.name} <small>× {line.qty}</small></span>
                  <b>{fmt(line.unitPriceEur * line.qty)}</b>
                </div>
              );
            })}
          </div>
          <div className="checkout-total"><span>{t('total')}</span><strong>{fmt(subtotalEur)}</strong></div>
          <p className="meta">{t('paymentNote')}</p>

          {!config.enabled && <p className="notice">{t('demoPaymentNote')}</p>}
          {error && <p className="form-error" role="alert">{error}</p>}

          <button type="button" className="btn btn-primary btn-wide btn-pill checkout-pay" onClick={pay} disabled={busy || !lines.length}>
            {busy
              ? t('processing')
              : orderMode === 'dinein'
                ? (isId ? 'Kirim Pesanan Meja (Bayar di Kasir)' : 'Place Table Order (Pay at Cashier)')
                : config.enabled
                  ? t('payWithMidtrans')
                  : t('runDemoPayment')}
          </button>
          <button type="button" className="btn btn-quiet btn-wide" onClick={onClose}>{t('backToCart')}</button>
        </>
      )}
    </Dialog>
  );
}
