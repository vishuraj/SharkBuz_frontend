import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, errorMessage, uuid } from '../api/client';
import type { OrderDetail, OrderSummary, Page } from '../api/types';
import { Icon } from '../components/Icons';
import { Badge, Empty, ErrorBox, Loading, Modal, Pager, Spinner } from '../components/ui';
import { useToast } from '../context/AppContext';
import { date, dateTime, money } from '../lib/format';
import { ItemThumb } from './CartPage';

export function OrdersPage() {
  const [page, setPage] = useState(0);
  const [data, setData] = useState<Page<OrderSummary> | null>(null);
  useEffect(() => { api.get<Page<OrderSummary>>(`/orders?page=${page}`).then(setData); }, [page]);
  if (!data) return <Loading />;
  return (
    <div className="container page">
      <h1>My orders</h1>
      {data.content.length === 0 ? (
        <Empty icon={<Icon.orders size={30} />} title="No orders yet" text="Your custom creations will show up here."
          action={<Link className="btn btn-primary" to="/studio/classic-crew-neck-t-shirt">Design your first tee</Link>} />
      ) : (
        <div className="stack">
          {data.content.map((o) => (
            <Link key={o.id} to={`/orders/${o.orderNumber}`} className="card card-pad row wrap" style={{ gap: 18 }}>
              <ItemThumb item={{ previewUrl: o.previewUrl, mockupType: o.mockupType ?? 'tshirt', colorHex: o.colorHex ?? '#fff', productName: o.firstProduct ?? '' }} />
              <div style={{ flex: 1, minWidth: 200 }}>
                <div className="row wrap"><b>{o.orderNumber}</b><Badge status={o.status} /></div>
                <div className="small muted">{o.firstProduct}{o.itemCount > 1 ? ` + more (${o.itemCount} pcs)` : ` · ${o.itemCount} pc`}</div>
                <div className="small muted">Placed {date(o.createdAt)}{o.expectedDeliveryDate && o.status !== 'DELIVERED' ? ` · Arrives by ${date(o.expectedDeliveryDate)}` : ''}</div>
              </div>
              <div style={{ textAlign: 'right' }}><div className="price">{money(o.total)}</div><span className="tiny muted">{o.paymentMethod}</span></div>
            </Link>
          ))}
          <Pager page={data.page} totalPages={data.totalPages} onPage={setPage} />
        </div>
      )}
    </div>
  );
}

const FLOW = ['PENDING_PAYMENT', 'ACCEPTED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED'];
const FLOW_LABEL = ['Placed', 'Confirmed', 'Printing', 'Packed', 'Shipped', 'Delivered'];

export function OrderProgress({ status }: { status: string }) {
  const norm = status === 'PAID' ? 'ACCEPTED' : status;
  const idx = FLOW.indexOf(norm);
  const pct = idx < 0 ? 0 : (idx / (FLOW.length - 1)) * 88;
  return (
    <div className="progress" aria-label={`Order progress: ${status}`}>
      <div className="bar" style={{ width: `${pct}%` }} />
      {FLOW_LABEL.map((l, i) => (
        <div key={l} className={`pstep ${idx >= i ? 'done' : ''}`}>
          <span className="c">{idx >= i ? <Icon.check size={16} /> : i + 1}</span>{l}
        </div>
      ))}
    </div>
  );
}

export function OrderDetailPage() {
  const { orderNumber = '' } = useParams();
  const [params] = useSearchParams();
  const toast = useToast();
  const nav = useNavigate();
  const [o, setO] = useState<OrderDetail | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api.get<OrderDetail>(`/orders/${orderNumber}`).then(setO).catch((e) => setErr(errorMessage(e))), [orderNumber]);
  useEffect(() => { load(); }, [load]);
  // Payment confirmation arrives asynchronously via webhook - poll briefly after redirect.
  useEffect(() => {
    if (!o || params.get('payment') !== 'success' || o.status !== 'PENDING_PAYMENT') return;
    const t = setTimeout(load, 1500);
    return () => clearTimeout(t);
  }, [o, params, load]);

  if (err) return <div className="container page"><ErrorBox error={err} /></div>;
  if (!o) return <Loading />;

  const retryPay = async () => {
    setBusy(true);
    try {
      const p = await api.post<{ redirectUrl: string }>('/payments', { orderNumber: o.orderNumber, method: o.paymentMethod }, { 'Idempotency-Key': uuid() });
      nav(p.redirectUrl);
    } catch (e) { toast(errorMessage(e), 'error'); setBusy(false); }
  };
  const cancel = async () => {
    setBusy(true);
    try {
      setO(await api.post<OrderDetail>(`/orders/${o.orderNumber}/cancel`, { reason }));
      setCancelOpen(false);
      toast('Order cancelled', 'info');
    } catch (e) { toast(errorMessage(e), 'error'); } finally { setBusy(false); }
  };

  const justPaid = params.get('payment') === 'success';
  const placed = params.get('placed') === '1';

  return (
    <div className="container page">
      <nav className="breadcrumb"><Link to="/orders">My orders</Link>/<span>{o.orderNumber}</span></nav>
      {(justPaid || placed) && ['PAID', 'ACCEPTED', 'IN_PRODUCTION'].includes(o.status) && (
        <div className="alert alert-success mb"><Icon.check size={18} /><div><b>Thank you! Your order is confirmed.</b> We've emailed your confirmation and will keep you updated at every step.</div></div>
      )}
      {justPaid && o.status === 'PENDING_PAYMENT' && <div className="alert alert-info mb"><Spinner /> Confirming your payment with the bank…</div>}
      {o.status === 'PAYMENT_FAILED' && <div className="alert alert-error mb"><Icon.alert size={18} /> Your payment didn't go through. No money was taken — you can try again.</div>}

      <div className="row between wrap mb">
        <div><h1 style={{ marginBottom: 4 }}>Order {o.orderNumber}</h1><span className="muted small">Placed {dateTime(o.createdAt)}</span></div>
        <div className="row wrap">
          <Badge status={o.status} />
          <Badge status={o.paymentStatus} label={`Payment: ${o.paymentStatus.replace(/_/g, ' ').toLowerCase()}`} />
          {o.canPay && <button className="btn btn-primary" disabled={busy} onClick={retryPay}>Pay {money(o.total)}</button>}
          {o.canCancel && <button className="btn btn-outline" onClick={() => setCancelOpen(true)}>Cancel order</button>}
          <Link className="btn btn-ghost" to={`/account/support?order=${o.orderNumber}`}><Icon.headset size={18} /> Get help</Link>
        </div>
      </div>

      {!['CANCELLED', 'REFUNDED', 'REFUND_PENDING', 'PAYMENT_FAILED', 'ON_HOLD'].includes(o.status) && <div className="card card-pad mb"><OrderProgress status={o.status} />
        {o.expectedDeliveryDate && o.status !== 'DELIVERED' && <p className="small center" style={{ margin: 0 }}><Icon.truck size={16} /> Expected delivery by <b>{date(o.expectedDeliveryDate)}</b></p>}</div>}

      <div className="two-col">
        <div className="stack" style={{ gap: 20 }}>
          <div className="card">
            {o.items.map((i) => (
              <div key={i.id} className="cart-item">
                <ItemThumb item={i} />
                <div className="stack" style={{ gap: 4 }}>
                  <b>{i.productName}</b>
                  <span className="small muted">{Object.entries(i.labels).map(([k, v]) => `${k}: ${v}`).join(' · ')}</span>
                  {i.printMethodLabel && <span className="small"><Icon.sparkle size={14} /> {i.printMethodLabel}</span>}
                  {i.productionStatus && <span><Badge status={i.productionStatus} /></span>}
                  <span className="tiny muted">Qty {i.quantity} × {money(i.unitPrice)} + GST {i.taxRate}%</span>
                </div>
                <div className="price">{money(i.lineTotal)}</div>
              </div>
            ))}
          </div>

          {o.tracking && (
            <div className="card card-pad">
              <div className="row between mb"><h3 style={{ margin: 0 }}>Shipment</h3><Badge status={o.tracking.status} /></div>
              <p className="small">{o.tracking.provider} · AWB <b>{o.tracking.awb}</b> · {o.tracking.service}</p>
              <div className="timeline">
                {[...o.tracking.events].reverse().map((e, n) => (
                  <div key={n} className="tl-item"><b className="small">{e.description}</b><div className="tiny muted">{dateTime(e.time)}{e.location && e.location !== 'null' ? ` · ${e.location}` : ''}</div></div>
                ))}
              </div>
            </div>
          )}

          <div className="card card-pad">
            <h3>Order timeline</h3>
            <div className="timeline">
              {[...o.timeline].reverse().map((e, n) => (
                <div key={n} className="tl-item"><b className="small">{e.message}</b><div className="tiny muted">{dateTime(e.createdAt)}</div></div>
              ))}
            </div>
          </div>
        </div>

        <aside className="stack sticky" style={{ gap: 20 }}>
          <div className="card card-pad">
            <h3>Payment summary</h3>
            <div className="lines">
              <div className="line"><span>Items</span><span>{money(o.subtotal)}</span></div>
              {o.discount > 0 && <div className="line neg"><span>Promo {o.promoCode}</span><span>−{money(o.discount)}</span></div>}
              <div className="line"><span>GST</span><span>{money(o.tax)}</span></div>
              <div className="line"><span>Shipping ({o.delivery?.toLowerCase()})</span><span>{o.shipping > 0 ? money(o.shipping) : 'Free'}</span></div>
              {o.codFee > 0 && <div className="line"><span>COD fee</span><span>{money(o.codFee)}</span></div>}
              <div className="line total"><span>Total</span><span>{money(o.total)}</span></div>
              {o.refundedAmount > 0 && <div className="line neg"><span>Refunded</span><span>{money(o.refundedAmount)}</span></div>}
            </div>
            <p className="tiny muted mt" style={{ marginBottom: 0 }}>Paid via {o.paymentMethod}</p>
          </div>
          <div className="card card-pad">
            <h3>Delivering to</h3>
            <p className="small" style={{ margin: 0 }}><b>{o.address.name}</b> · {o.address.phone}<br />{o.address.line1}{o.address.line2 ? `, ${o.address.line2}` : ''}<br />{o.address.city}, {o.address.state} – {o.address.postalCode}</p>
          </div>
          {o.cancelReason && <div className="alert alert-info">Cancellation reason: {o.cancelReason}</div>}
        </aside>
      </div>

      {cancelOpen && (
        <Modal title="Cancel this order?" onClose={() => setCancelOpen(false)}>
          <p>Your order hasn't gone to print yet, so you can cancel it. {o.paymentStatus === 'CAPTURED' && 'A full refund will be issued to your original payment method.'}</p>
          <div className="field"><label htmlFor="reason">Reason (optional)</label>
            <select id="reason" className="select" value={reason} onChange={(e) => setReason(e.target.value)}>
              <option value="">Select a reason</option><option>Changed my mind</option><option>Want to change the design</option>
              <option>Ordered by mistake</option><option>Delivery time too long</option><option>Other</option>
            </select></div>
          <div className="row mt"><button className="btn btn-danger" disabled={busy} onClick={cancel}>{busy ? <Spinner /> : 'Yes, cancel order'}</button>
            <button className="btn btn-ghost" onClick={() => setCancelOpen(false)}>Keep order</button></div>
        </Modal>
      )}
    </div>
  );
}
