import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, ApiError, errorMessage, uuid } from '../api/client';
import type { Address, CheckoutSummary, PlacedOrder } from '../api/types';
import { Icon } from '../components/Icons';
import { Empty, ErrorBox, Loading, Spinner } from '../components/ui';
import { useCart, useToast } from '../context/AppContext';
import { date, money } from '../lib/format';
import { ItemThumb, TotalsBox } from './CartPage';

const STATES = ['Andhra Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh',
  'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Odisha', 'Punjab', 'Rajasthan', 'Tamil Nadu',
  'Telangana', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Jammu and Kashmir', 'Chandigarh', 'Puducherry'];

export function AddressForm({ initial, onSaved, onCancel }: { initial?: Address; onSaved: (a: Address) => void; onCancel?: () => void }) {
  const [f, setF] = useState({ name: initial?.name ?? '', phone: initial?.phone ?? '', line1: initial?.line1 ?? '', line2: initial?.line2 ?? '',
    city: initial?.city ?? '', state: initial?.state ?? 'Karnataka', postalCode: initial?.postalCode ?? '', isDefault: initial?.isDefault ?? false });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string | boolean) => setF({ ...f, [k]: v });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null); setErrors({});
    try {
      const a = initial ? await api.put<Address>(`/account/addresses/${initial.id}`, f) : await api.post<Address>('/account/addresses', f);
      onSaved(a);
    } catch (ex) {
      if (ex instanceof ApiError && ex.fieldErrors) setErrors(ex.fieldErrors);
      setErr(errorMessage(ex));
    } finally { setBusy(false); }
  };
  const field = (k: keyof typeof f, label: string, props: Record<string, unknown> = {}) => (
    <div className="field">
      <label htmlFor={`a-${k}`}>{label}</label>
      <input id={`a-${k}`} className="input" value={f[k] as string} onChange={(e) => set(k, e.target.value)} {...props} />
      {errors[k] && <span className="field-error">{errors[k]}</span>}
    </div>
  );
  return (
    <form onSubmit={submit} className="stack">
      <ErrorBox error={err} />
      <div className="grid grid-2" style={{ gap: 12 }}>
        {field('name', 'Full name', { required: true, autoComplete: 'name' })}
        {field('phone', 'Mobile number', { required: true, inputMode: 'numeric', maxLength: 10, autoComplete: 'tel-national' })}
      </div>
      {field('line1', 'House / flat, street', { required: true, autoComplete: 'address-line1' })}
      {field('line2', 'Area, landmark (optional)', { autoComplete: 'address-line2' })}
      <div className="grid grid-3" style={{ gap: 12 }}>
        {field('city', 'City', { required: true, autoComplete: 'address-level2' })}
        <div className="field">
          <label htmlFor="a-state">State</label>
          <select id="a-state" className="select" value={f.state} onChange={(e) => set('state', e.target.value)}>{STATES.map((s) => <option key={s}>{s}</option>)}</select>
        </div>
        {field('postalCode', 'PIN code', { required: true, inputMode: 'numeric', maxLength: 6, autoComplete: 'postal-code' })}
      </div>
      <label className="check"><input type="checkbox" checked={f.isDefault} onChange={(e) => set('isDefault', e.target.checked)} /> Make this my default address</label>
      <div className="row">
        <button className="btn btn-dark" disabled={busy}>{busy ? <Spinner /> : 'Save address'}</button>
        {onCancel && <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

const PAY = [
  { code: 'UPI', label: 'UPI', note: 'Google Pay, PhonePe, Paytm & more' },
  { code: 'CARD', label: 'Credit / Debit card', note: 'Visa, Mastercard, RuPay' },
  { code: 'NETBANKING', label: 'Net banking', note: 'All major Indian banks' },
  { code: 'WALLET', label: 'Wallets', note: 'Paytm, Amazon Pay, Mobikwik' },
  { code: 'COD', label: 'Cash on delivery', note: 'Pay when it arrives (orders up to ₹5,000)' },
];

export default function CheckoutPage() {
  const nav = useNavigate();
  const toast = useToast();
  const { refresh } = useCart();
  const [addresses, setAddresses] = useState<Address[] | null>(null);
  const [addressId, setAddressId] = useState<string>('');
  const [adding, setAdding] = useState(false);
  const [delivery, setDelivery] = useState<'STANDARD' | 'EXPRESS'>('STANDARD');
  const [promo, setPromo] = useState('');
  const [appliedPromo, setAppliedPromo] = useState('');
  const [payment, setPayment] = useState('UPI');
  const [note, setNote] = useState('');
  const [summary, setSummary] = useState<CheckoutSummary | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);
  const idemKey = useRef(uuid());

  useEffect(() => {
    api.get<Address[]>('/account/addresses').then((a) => {
      setAddresses(a);
      if (a.length) setAddressId((a.find((x) => x.isDefault) ?? a[0]).id);
      else setAdding(true);
    });
  }, []);

  const validate = useCallback(async () => {
    if (!addressId) return;
    try {
      setSummary(await api.post<CheckoutSummary>('/checkout/validate', { addressId, delivery, promoCode: appliedPromo || undefined, paymentMethod: payment }));
      setErr(null);
    } catch (e) { setErr(errorMessage(e)); }
  }, [addressId, delivery, appliedPromo, payment]);

  useEffect(() => { validate(); }, [validate]);
  useEffect(() => { idemKey.current = uuid(); }, [addressId, delivery, appliedPromo, payment]);

  const place = async () => {
    if (!summary) return;
    setPlacing(true); setErr(null);
    try {
      const o = await api.post<PlacedOrder>('/orders', { addressId, delivery, promoCode: appliedPromo || undefined, paymentMethod: payment,
        acceptedTotal: summary.totals.total, note: note || undefined }, { 'Idempotency-Key': idemKey.current });
      await refresh();
      if (o.paymentRequired) {
        const p = await api.post<{ redirectUrl: string }>('/payments', { orderNumber: o.orderNumber, method: payment }, { 'Idempotency-Key': idemKey.current });
        nav(p.redirectUrl);
      } else {
        toast('Order confirmed!');
        nav(`/orders/${o.orderNumber}?placed=1`);
      }
    } catch (e) {
      if (e instanceof ApiError && e.code === 'PRICE_CHANGED' && e.details) {
        setSummary(e.details as CheckoutSummary);
        idemKey.current = uuid();
        setErr(`${e.message}`);
      } else setErr(errorMessage(e));
    } finally { setPlacing(false); }
  };

  if (!addresses) return <Loading />;
  if (summary && summary.items.length === 0 && summary.issues.some((i) => i.code === 'EMPTY_CART')) {
    return <div className="container page"><Empty title="Your cart is empty" action={<Link className="btn btn-primary" to="/shop">Shop now</Link>} /></div>;
  }

  return (
    <div className="container page">
      <h1>Checkout</h1>
      <div className="two-col">
        <div className="stack" style={{ gap: 20 }}>
          <section className="card card-pad">
            <div className="step-title"><span className="step-num">1</span><h3 style={{ margin: 0 }}>Delivery address</h3></div>
            <div className="stack">
              {addresses.map((a) => (
                <label key={a.id} className={`addr ${a.id === addressId ? 'active' : ''}`}>
                  <input type="radio" name="addr" checked={a.id === addressId} onChange={() => setAddressId(a.id)} />
                  <div><b>{a.name}</b> · {a.phone}<div className="small muted">{a.line1}{a.line2 ? `, ${a.line2}` : ''}, {a.city}, {a.state} – {a.postalCode}</div></div>
                </label>
              ))}
              {adding ? (
                <AddressForm onSaved={(a) => { setAddresses([...addresses, a]); setAddressId(a.id); setAdding(false); }} onCancel={addresses.length ? () => setAdding(false) : undefined} />
              ) : <button className="btn btn-outline" onClick={() => setAdding(true)}>+ Add a new address</button>}
            </div>
          </section>

          <section className="card card-pad">
            <div className="step-title"><span className="step-num">2</span><h3 style={{ margin: 0 }}>Delivery speed</h3></div>
            <div className="grid grid-2" style={{ gap: 12 }}>
              {(['STANDARD', 'EXPRESS'] as const).map((d) => (
                <label key={d} className={`pay-opt ${delivery === d ? 'active' : ''}`}>
                  <input type="radio" name="del" checked={delivery === d} onChange={() => setDelivery(d)} />
                  <div><b>{d === 'STANDARD' ? 'Standard' : 'Express'}</b><div className="small muted">{d === 'STANDARD' ? 'Free over ₹999' : 'Priority courier, +₹99'}</div></div>
                </label>
              ))}
            </div>
            {summary && <p className="small mt" style={{ marginBottom: 0 }}><Icon.truck size={16} /> Estimated delivery by <b>{date(summary.expectedDeliveryDate)}</b> (includes print time)</p>}
          </section>

          <section className="card card-pad">
            <div className="step-title"><span className="step-num">3</span><h3 style={{ margin: 0 }}>Payment</h3></div>
            <div className="stack" style={{ gap: 10 }}>
              {PAY.map((p) => {
                const disabled = p.code === 'COD' && summary && !summary.codAvailable;
                return (
                  <label key={p.code} className={`pay-opt ${payment === p.code ? 'active' : ''}`} style={{ opacity: disabled ? 0.5 : 1 }}>
                    <input type="radio" name="pay" disabled={!!disabled} checked={payment === p.code} onChange={() => setPayment(p.code)} />
                    <div><b>{p.label}</b><div className="small muted">{p.note}</div></div>
                  </label>
                );
              })}
            </div>
            <p className="tiny muted mt"><Icon.lock size={14} /> Payments are processed on our payment partner's secure page. SharkBuz never stores card details.</p>
            <div className="field mt"><label htmlFor="note">Order note (optional)</label>
              <input id="note" className="input" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anything we should know?" /></div>
          </section>
        </div>

        <aside className="card card-pad sticky">
          <h3>Order summary</h3>
          {!summary ? <div className="skeleton" style={{ height: 200 }} /> : (
            <>
              <div className="stack" style={{ gap: 10, maxHeight: 260, overflow: 'auto' }}>
                {summary.items.map((i) => (
                  <div key={i.id} className="row" style={{ alignItems: 'flex-start' }}>
                    <div style={{ transform: 'scale(.6)', transformOrigin: 'top left', width: 66, height: 66 }}><ItemThumb item={i} /></div>
                    <div style={{ flex: 1 }} className="small"><b>{i.productName}</b><div className="muted">{Object.values(i.selectionLabels).join(' / ')} × {i.quantity}</div></div>
                    <span className="small">{money(i.lineTotal)}</span>
                  </div>
                ))}
              </div>
              <hr className="sep" />
              <form className="row" onSubmit={(e) => { e.preventDefault(); setAppliedPromo(promo.trim().toUpperCase()); }}>
                <input className="input" placeholder="Promo code" value={promo} onChange={(e) => setPromo(e.target.value)} aria-label="Promo code" />
                <button className="btn btn-outline">Apply</button>
              </form>
              {appliedPromo && summary.totals.promoCode && <div className="small mt" style={{ color: 'var(--success)' }}><Icon.check size={14} /> {summary.totals.promoMessage}</div>}
              {appliedPromo && !summary.totals.promoCode && <div className="small mt" style={{ color: 'var(--danger)' }}>{summary.totals.promoMessage}</div>}
              <hr className="sep" />
              <TotalsBox t={summary.totals} />
              {summary.priceChanged && <div className="alert alert-warning mt">Some prices were updated since you added them to your cart. Please review the new total.</div>}
              {summary.issues.filter((i) => i.code !== 'PROMO').map((i, n) => <div key={n} className="alert alert-error mt">{i.message}</div>)}
              <div className="mt"><ErrorBox error={err} /></div>
              <button className="btn btn-primary btn-lg btn-block mt" disabled={placing || !summary.canPlaceOrder} onClick={place}>
                {placing ? <Spinner /> : payment === 'COD' ? `Place order · ${money(summary.totals.total)}` : `Pay ${money(summary.totals.total)}`}
              </button>
              <p className="tiny muted mt center">By placing your order you agree to our terms. Personalised items can be cancelled only before printing starts.</p>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
