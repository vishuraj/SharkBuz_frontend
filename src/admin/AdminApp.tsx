import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { api, errorMessage } from '../api/client';
import type { OrderDetail, OrderSummary, Page, Role } from '../api/types';
import { Icon } from '../components/Icons';
import { Badge, Empty, Loading, Modal, Pager } from '../components/ui';
import { useAuth, useToast } from '../context/AppContext';
import { date, dateTime, humanize, money } from '../lib/format';
import { ItemThumb } from '../pages/CartPage';
import { CataloguePage, CategoriesPage, PricingPage, ProductEditor } from './Catalogue';
import { PartnersPage, ProductionPage, ShipmentsPage } from './Fulfilment';
import { AuditPage, SupportAdminPage, SystemPage, UsersPage } from './System';

const NAV: { group: string; items: { to: string; label: string; icon: keyof typeof Icon; roles?: Role[] }[] }[] = [
  { group: 'Overview', items: [{ to: '/admin', label: 'Dashboard', icon: 'dashboard' }] },
  { group: 'Commerce', items: [
    { to: '/admin/orders', label: 'Orders', icon: 'orders', roles: ['ADMIN', 'PRODUCTION_MANAGER', 'SUPPORT_AGENT', 'FINANCE_OPERATOR', 'QC_OPERATOR'] },
    { to: '/admin/support', label: 'Support cases', icon: 'headset', roles: ['ADMIN', 'SUPPORT_AGENT', 'PRODUCTION_MANAGER'] },
  ] },
  { group: 'Fulfilment', items: [
    { to: '/admin/production', label: 'Production & QC', icon: 'factory', roles: ['ADMIN', 'PRODUCTION_MANAGER', 'QC_OPERATOR', 'ARTWORK_OPERATOR', 'PRINT_PARTNER'] },
    { to: '/admin/shipments', label: 'Shipments', icon: 'truck', roles: ['ADMIN', 'PRODUCTION_MANAGER', 'SUPPORT_AGENT'] },
    { to: '/admin/partners', label: 'Print partners', icon: 'users', roles: ['ADMIN', 'PRODUCTION_MANAGER', 'FINANCE_OPERATOR'] },
  ] },
  { group: 'Catalogue', items: [
    { to: '/admin/products', label: 'Products', icon: 'shirt', roles: ['ADMIN', 'CATALOGUE_MANAGER'] },
    { to: '/admin/categories', label: 'Categories & methods', icon: 'layers', roles: ['ADMIN', 'CATALOGUE_MANAGER'] },
    { to: '/admin/pricing', label: 'Pricing & promotions', icon: 'tag', roles: ['ADMIN', 'CATALOGUE_MANAGER', 'FINANCE_OPERATOR'] },
  ] },
  { group: 'System', items: [
    { to: '/admin/users', label: 'Users & roles', icon: 'users', roles: ['ADMIN', 'SYSTEM_ADMIN', 'SUPPORT_AGENT'] },
    { to: '/admin/audit', label: 'Audit trail', icon: 'shield', roles: ['ADMIN', 'SYSTEM_ADMIN', 'FINANCE_OPERATOR'] },
    { to: '/admin/system', label: 'Reports & events', icon: 'file', roles: ['ADMIN', 'SYSTEM_ADMIN', 'FINANCE_OPERATOR'] },
  ] },
];

export default function AdminApp() {
  const { has, user } = useAuth();
  return (
    <div className="admin">
      <nav className="admin-nav" aria-label="Operations">
        <div className="small" style={{ padding: '0 12px 8px', color: '#fff' }}><b>Operations portal</b><div className="tiny" style={{ color: '#7c93b2' }}>{user?.roles.map(humanize).join(', ')}</div></div>
        {NAV.map((g) => {
          const items = g.items.filter((i) => !i.roles || has(...i.roles));
          if (!items.length) return null;
          return (
            <div key={g.group}>
              <div className="group">{g.group}</div>
              {items.map((i) => {
                const C = Icon[i.icon];
                return <NavLink key={i.to} to={i.to} end={i.to === '/admin'}><C size={18} /> {i.label}</NavLink>;
              })}
            </div>
          );
        })}
        <div className="group">Storefront</div>
        <Link to="/"><Icon.arrow size={18} /> View store</Link>
      </nav>
      <div className="admin-main">
        <Routes>
          <Route index element={<Dashboard />} />
          <Route path="orders" element={<OrdersAdmin />} />
          <Route path="orders/:orderNumber" element={<OrderAdminDetail />} />
          <Route path="production" element={<ProductionPage />} />
          <Route path="shipments" element={<ShipmentsPage />} />
          <Route path="partners" element={<PartnersPage />} />
          <Route path="products" element={<CataloguePage />} />
          <Route path="products/:id" element={<ProductEditor />} />
          <Route path="categories" element={<CategoriesPage />} />
          <Route path="pricing" element={<PricingPage />} />
          <Route path="support" element={<SupportAdminPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="audit" element={<AuditPage />} />
          <Route path="system" element={<SystemPage />} />
        </Routes>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ dashboard

interface Dash {
  ordersToday: number; ordersThisMonth: number; revenueToday: number; revenueThisMonth: number; pendingProduction: number;
  exceptions: number; slaBreaches: number; openCases: number; deadLetters: number; ordersByStatus: Record<string, number>;
  series: { date: string; revenue: number; orders: number }[]; recentOrders: OrderSummary[];
}

function Dashboard() {
  const [d, setD] = useState<Dash | null>(null);
  const { has } = useAuth();
  const nav = useNavigate();
  useEffect(() => { api.get<Dash>('/admin/dashboard').then(setD); }, []);
  if (!d) return <Loading />;
  const max = Math.max(1, ...d.series.map((s) => Number(s.revenue)));
  const canOrders = has('ADMIN', 'PRODUCTION_MANAGER', 'SUPPORT_AGENT', 'FINANCE_OPERATOR', 'QC_OPERATOR');
  return (
    <>
      <div className="row between mb"><div><h1 style={{ marginBottom: 2 }}>Dashboard</h1><span className="muted small">Live view of orders, production and exceptions</span></div></div>
      <div className="grid grid-4">
        {[
          ['Revenue today', money(d.revenueToday)], ['Revenue this month', money(d.revenueThisMonth)],
          ['Orders today', d.ordersToday], ['Orders this month', d.ordersThisMonth],
          ['Pending production jobs', d.pendingProduction], ['Exceptions', d.exceptions],
          ['Late vs. promised date', d.slaBreaches], ['Open support cases', d.openCases],
        ].map(([l, v]) => (
          <div key={l as string} className="card kpi"><div className="l">{l}</div><div className="v">{v}</div></div>
        ))}
      </div>
      <div className="grid mt-lg" style={{ gridTemplateColumns: '2fr 1fr' }}>
        <div className="card card-pad">
          <h3>Revenue · last 14 days</h3>
          <div className="chart" role="img" aria-label="Daily revenue chart">
            {d.series.map((s) => (
              <div key={s.date} className="col" title={`${s.date}: ${money(s.revenue)} · ${s.orders} orders`}>
                <div className="b" style={{ height: `${(Number(s.revenue) / max) * 100}%` }} />
                <span className="x">{s.date.slice(8)}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="card card-pad">
          <h3>Orders by status</h3>
          <div className="stack" style={{ gap: 6 }}>
            {Object.entries(d.ordersByStatus).filter(([, n]) => n > 0).map(([s, n]) => (
              <div key={s} className="row between small"><Badge status={s} /><b>{n}</b></div>
            ))}
            {Object.values(d.ordersByStatus).every((n) => n === 0) && <span className="muted small">No orders yet</span>}
          </div>
          {d.deadLetters > 0 && <div className="alert alert-error mt small">{d.deadLetters} background events failed — see Reports & events.</div>}
        </div>
      </div>
      {canOrders && (
        <div className="card mt-lg">
          <div className="card-pad row between" style={{ paddingBottom: 0 }}><h3>Recent orders</h3><Link to="/admin/orders" className="small">View all</Link></div>
          <OrdersTable rows={d.recentOrders} onOpen={(n) => nav(`/admin/orders/${n}`)} />
        </div>
      )}
    </>
  );
}

function OrdersTable({ rows, onOpen }: { rows: OrderSummary[]; onOpen: (n: string) => void }) {
  if (!rows.length) return <Empty title="No orders found" />;
  return (
    <div className="table-wrap">
      <table className="table">
        <thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th><th>Payment</th><th>Placed</th></tr></thead>
        <tbody>
          {rows.map((o) => (
            <tr key={o.id} className="clickable" onClick={() => onOpen(o.orderNumber)}>
              <td><b>{o.orderNumber}</b></td><td>{o.customerName}<div className="tiny muted">{o.customerEmail}</div></td>
              <td>{o.itemCount}</td><td>{money(o.total)}</td><td><Badge status={o.status} /></td>
              <td><Badge status={o.paymentStatus} /><div className="tiny muted">{o.paymentMethod}</div></td><td>{dateTime(o.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ------------------------------------------------------------------ orders

const ORDER_STATUSES = ['PENDING_PAYMENT', 'PAYMENT_FAILED', 'PAID', 'ACCEPTED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'ON_HOLD', 'CANCELLED', 'REFUND_PENDING', 'REFUNDED'];
const PAY_STATUSES = ['INITIATED', 'PENDING', 'CAPTURED', 'FAILED', 'COD_PENDING', 'COD_COLLECTED', 'PARTIALLY_REFUNDED', 'REFUNDED', 'CANCELLED'];

function OrdersAdmin() {
  const nav = useNavigate();
  const [f, setF] = useState({ q: '', status: '', paymentStatus: '', from: '', to: '' });
  const [page, setPage] = useState(0);
  const [data, setData] = useState<Page<OrderSummary> | null>(null);
  const load = useCallback(() => {
    const qs = new URLSearchParams({ page: String(page) });
    Object.entries(f).forEach(([k, v]) => v && qs.set(k, v));
    api.get<Page<OrderSummary>>(`/admin/orders?${qs}`).then(setData);
  }, [f, page]);
  useEffect(() => { load(); }, [load]);
  return (
    <>
      <h1>Orders</h1>
      <div className="card card-pad mb row wrap">
        <input className="input" style={{ maxWidth: 240 }} placeholder="Order #, customer, email" value={f.q} onChange={(e) => { setPage(0); setF({ ...f, q: e.target.value }); }} />
        <select className="select" style={{ maxWidth: 190 }} value={f.status} onChange={(e) => { setPage(0); setF({ ...f, status: e.target.value }); }}>
          <option value="">All statuses</option>{ORDER_STATUSES.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}</select>
        <select className="select" style={{ maxWidth: 190 }} value={f.paymentStatus} onChange={(e) => { setPage(0); setF({ ...f, paymentStatus: e.target.value }); }}>
          <option value="">All payments</option>{PAY_STATUSES.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}</select>
        <input type="date" className="input" style={{ maxWidth: 160 }} value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} aria-label="From date" />
        <input type="date" className="input" style={{ maxWidth: 160 }} value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} aria-label="To date" />
      </div>
      <div className="card">{!data ? <Loading /> : <OrdersTable rows={data.content} onOpen={(n) => nav(`/admin/orders/${n}`)} />}</div>
      {data && <Pager page={data.page} totalPages={data.totalPages} onPage={setPage} />}
    </>
  );
}

function OrderAdminDetail() {
  const { orderNumber = '' } = useParams();
  const toast = useToast();
  const { has } = useAuth();
  const [o, setO] = useState<OrderDetail | null>(null);
  const [modal, setModal] = useState<'status' | 'refund' | 'note' | null>(null);
  const [form, setForm] = useState({ status: '', note: '', amount: '', reason: '', customerVisible: false });
  const load = useCallback(() => api.get<OrderDetail>(`/admin/orders/${orderNumber}`).then(setO), [orderNumber]);
  useEffect(() => { load(); }, [load]);
  if (!o) return <Loading />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      if (modal === 'status') setO(await api.post<OrderDetail>(`/admin/orders/${orderNumber}/status`, { status: form.status, note: form.note }));
      if (modal === 'refund') setO(await api.post<OrderDetail>(`/admin/orders/${orderNumber}/refund`, { amount: form.amount ? Number(form.amount) : null, reason: form.reason }));
      if (modal === 'note') setO(await api.post<OrderDetail>(`/admin/orders/${orderNumber}/notes`, { note: form.note, customerVisible: form.customerVisible }));
      toast('Order updated');
      setModal(null);
    } catch (ex) { toast(errorMessage(ex), 'error'); }
  };
  const canRefund = has('ADMIN', 'FINANCE_OPERATOR') && ['CAPTURED', 'PARTIALLY_REFUNDED', 'COD_COLLECTED'].includes(o.paymentStatus);
  const manual = o.nextStatuses.filter((s) => !['PAID', 'REFUND_PENDING', 'REFUNDED'].includes(s));

  return (
    <>
      <nav className="breadcrumb"><Link to="/admin/orders">Orders</Link>/<span>{o.orderNumber}</span></nav>
      <div className="row between wrap mb">
        <div><h1 style={{ marginBottom: 2 }}>{o.orderNumber}</h1><span className="small muted">{o.customerName} · {o.customerEmail} · {dateTime(o.createdAt)} · rules v{o.ruleVersion}</span></div>
        <div className="row wrap">
          <Badge status={o.status} /><Badge status={o.paymentStatus} />
          {has('ADMIN', 'PRODUCTION_MANAGER', 'SUPPORT_AGENT') && manual.length > 0 && <button className="btn btn-outline btn-sm" onClick={() => { setForm({ ...form, status: manual[0], note: '' }); setModal('status'); }}>Change status</button>}
          {canRefund && <button className="btn btn-outline btn-sm" onClick={() => { setForm({ ...form, amount: '', reason: '' }); setModal('refund'); }}>Refund</button>}
          <button className="btn btn-outline btn-sm" onClick={() => { setForm({ ...form, note: '', customerVisible: false }); setModal('note'); }}>Add note</button>
        </div>
      </div>
      <div className="two-col">
        <div className="stack" style={{ gap: 18 }}>
          <div className="card">
            {o.items.map((i) => (
              <div key={i.id} className="cart-item">
                <ItemThumb item={i} />
                <div className="small stack" style={{ gap: 4 }}>
                  <b>{i.productName}</b><span className="muted">{i.sku} · {Object.values(i.labels).join(' / ')}</span>
                  <span>Method: <b>{i.printMethodCode}</b> — <span className="muted">{i.recommendationReason}</span></span>
                  <span>Qty {i.quantity} × {money(i.unitPrice)}{i.designVersionId && <span className="tiny muted"> · design version {i.designVersionId.slice(0, 8)}</span>}</span>
                  {i.productionStatus && <span><Badge status={i.productionStatus} /></span>}
                </div>
                <b>{money(i.lineTotal)}</b>
              </div>
            ))}
          </div>
          <div className="card card-pad">
            <h3>Production jobs</h3>
            {o.jobs.length === 0 ? <span className="muted small">No jobs yet (created after payment capture).</span> : (
              <table className="table"><thead><tr><th>Item</th><th>Partner</th><th>Ref</th><th>Method</th><th>Status</th><th>Note</th></tr></thead>
                <tbody>{o.jobs.map((j) => <tr key={j.id} style={{ opacity: j.superseded ? 0.5 : 1 }}><td>{j.productName}{j.reprintOf && <div className="tiny muted">reprint</div>}</td>
                  <td>{j.partnerName ?? '—'}</td><td className="tiny">{j.externalJobRef}</td><td>{j.methodCode}</td><td><Badge status={j.status} /></td><td className="tiny">{j.lastNote}</td></tr>)}</tbody></table>
            )}
          </div>
          <div className="card card-pad">
            <h3>Timeline</h3>
            <div className="timeline">
              {[...o.timeline].reverse().map((e, n) => (
                <div key={n} className="tl-item"><b className="small">{e.message}</b>{!e.customerVisible && <span className="badge tone-neutral" style={{ marginLeft: 6 }}>internal</span>}
                  <div className="tiny muted">{dateTime(e.createdAt)} · {e.actor}</div></div>
              ))}
            </div>
          </div>
        </div>
        <aside className="stack sticky" style={{ gap: 18 }}>
          <div className="card card-pad small">
            <h3>Totals</h3>
            <div className="lines">
              <div className="line"><span>Subtotal</span><span>{money(o.subtotal)}</span></div>
              <div className="line"><span>Discount {o.promoCode}</span><span>−{money(o.discount)}</span></div>
              <div className="line"><span>GST</span><span>{money(o.tax)}</span></div>
              <div className="line"><span>Shipping</span><span>{money(o.shipping)}</span></div>
              <div className="line"><span>COD fee</span><span>{money(o.codFee)}</span></div>
              <div className="line total"><span>Total</span><span>{money(o.total)}</span></div>
              <div className="line"><span>Refunded</span><span>{money(o.refundedAmount)}</span></div>
            </div>
          </div>
          <div className="card card-pad small">
            <h3>Payments</h3>
            {o.payments.length === 0 ? <span className="muted">{o.paymentMethod === 'COD' ? 'Cash on delivery' : 'No payment attempts'}</span> :
              o.payments.map((p, n) => <div key={n} className="row between"><span className="tiny">{String(p.providerRef)}</span><Badge status={String(p.status)} /></div>)}
            {o.refunds.map((r, n) => <div key={n} className="row between mt"><span>Refund {money(Number(r.amount))}</span><span className="tiny muted">{String(r.reason)}</span></div>)}
          </div>
          <div className="card card-pad small">
            <h3>Ship to</h3>
            <p style={{ margin: 0 }}>{o.address.name} · {o.address.phone}<br />{o.address.line1}, {o.address.city}, {o.address.state} {o.address.postalCode}</p>
            {o.tracking && <p className="mt" style={{ marginBottom: 0 }}>AWB <b>{o.tracking.awb}</b> <Badge status={o.tracking.status} /></p>}
            {o.expectedDeliveryDate && <p className="tiny muted mt">Promised by {date(o.expectedDeliveryDate)}</p>}
            {o.customerNote && <div className="alert alert-info mt">Customer note: {o.customerNote}</div>}
          </div>
        </aside>
      </div>

      {modal && (
        <Modal title={{ status: 'Change order status', refund: 'Issue refund', note: 'Add note' }[modal]} onClose={() => setModal(null)}>
          <form className="stack" onSubmit={submit}>
            {modal === 'status' && (
              <>
                <div className="field"><label>New status</label><select className="select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  {manual.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}</select></div>
                <div className="field"><label>Message to customer (optional)</label><input className="input" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></div>
              </>
            )}
            {modal === 'refund' && (
              <>
                <div className="field"><label>Amount (leave blank for full refundable amount: {money(o.total - o.refundedAmount)})</label>
                  <input className="input" type="number" step="0.01" min="0" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div>
                <div className="field"><label>Reason</label><input className="input" required value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></div>
              </>
            )}
            {modal === 'note' && (
              <>
                <div className="field"><label>Note</label><textarea className="textarea" required value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></div>
                <label className="check"><input type="checkbox" checked={form.customerVisible} onChange={(e) => setForm({ ...form, customerVisible: e.target.checked })} /> Visible to customer</label>
              </>
            )}
            <button className="btn btn-dark">Confirm</button>
          </form>
        </Modal>
      )}
    </>
  );
}
