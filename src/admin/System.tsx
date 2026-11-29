import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, errorMessage } from '../api/client';
import type { Page, Role, SupportCase, User } from '../api/types';
import { Badge, Empty, Loading, Modal, Pager } from '../components/ui';
import { useAuth, useToast } from '../context/AppContext';
import { dateTime, humanize } from '../lib/format';

// ------------------------------------------------------------------ support

export function SupportAdminPage() {
  const toast = useToast();
  const [status, setStatus] = useState('');
  const [data, setData] = useState<Page<SupportCase> | null>(null);
  const [open, setOpen] = useState<SupportCase | null>(null);
  const [reply, setReply] = useState('');
  const [internal, setInternal] = useState(false);
  const load = () => api.get<Page<SupportCase>>(`/admin/support/cases${status ? `?status=${status}` : ''}`).then(setData);
  useEffect(() => { load(); }, [status]); // eslint-disable-line react-hooks/exhaustive-deps
  const patch = async (body: Record<string, unknown>) => {
    if (!open) return;
    try { setOpen(await api.patch<SupportCase>(`/admin/support/cases/${open.id}`, body)); load(); } catch (e) { toast(errorMessage(e), 'error'); }
  };
  const send = async () => {
    if (!open || !reply.trim()) return;
    setOpen(await api.post<SupportCase>(`/support/cases/${open.id}/messages`, { message: reply, internal }));
    setReply(''); load();
  };
  return (
    <>
      <div className="row between mb"><h1 style={{ margin: 0 }}>Support cases</h1>
        <select className="select" style={{ maxWidth: 220 }} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All</option>{['OPEN', 'IN_PROGRESS', 'WAITING_ON_CUSTOMER', 'RESOLVED', 'CLOSED'].map((s) => <option key={s} value={s}>{humanize(s)}</option>)}</select></div>
      {!data ? <Loading /> : data.content.length === 0 ? <Empty title="No cases" /> : (
        <div className="card table-wrap"><table className="table"><thead><tr><th>Case</th><th>Subject</th><th>Customer</th><th>Order</th><th>Priority</th><th>Status</th><th>Owner</th><th>Updated</th></tr></thead>
          <tbody>{data.content.map((c) => (
            <tr key={c.id} className="clickable" onClick={() => setOpen(c)}><td><b>{c.caseNumber}</b>{c.systemGenerated && <div className="tiny muted">auto</div>}</td><td>{c.subject}</td>
              <td className="small">{c.customerEmail}</td><td>{c.orderNumber ?? '—'}</td><td><Badge status={c.priority} /></td><td><Badge status={c.status} /></td>
              <td className="small">{c.assignedToEmail ?? '—'}</td><td className="small">{dateTime(c.updatedAt)}</td></tr>
          ))}</tbody></table></div>
      )}
      {data && <Pager page={data.page} totalPages={data.totalPages} onPage={() => {}} />}
      {open && (
        <Modal wide title={`${open.caseNumber} · ${open.subject}`} onClose={() => setOpen(null)}>
          <div className="row wrap mb">
            <select className="select" style={{ width: 210 }} value={open.status} onChange={(e) => patch({ status: e.target.value })}>
              {['OPEN', 'IN_PROGRESS', 'WAITING_ON_CUSTOMER', 'RESOLVED', 'CLOSED'].map((s) => <option key={s} value={s}>{humanize(s)}</option>)}</select>
            <select className="select" style={{ width: 150 }} value={open.priority} onChange={(e) => patch({ priority: e.target.value })}>
              {['LOW', 'MEDIUM', 'HIGH', 'URGENT'].map((s) => <option key={s} value={s}>{humanize(s)}</option>)}</select>
            <button className="btn btn-outline btn-sm" onClick={() => patch({ assignToMe: true })}>Assign to me</button>
            {open.orderNumber && <Link className="btn btn-ghost btn-sm" to={`/admin/orders/${open.orderNumber}`}>Order {open.orderNumber}</Link>}
          </div>
          <div className="stack">
            {open.messages.map((m, i) => (
              <div key={i} className="card card-pad" style={{ padding: 12, background: m.internal ? '#fffbeb' : m.staff ? '#f0fdfa' : '#fff' }}>
                <div className="row between"><b className="small">{m.authorName}{m.internal && ' · internal note'}</b><span className="tiny muted">{dateTime(m.createdAt)}</span></div>
                <p className="small" style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap' }}>{m.body}</p>
              </div>
            ))}
          </div>
          <div className="stack mt">
            <textarea className="textarea" placeholder="Reply to customer or add an internal note" value={reply} onChange={(e) => setReply(e.target.value)} />
            <div className="row"><label className="check"><input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} /> Internal note (not visible to customer)</label>
              <span className="spacer" /><button className="btn btn-dark" onClick={send}>Send</button></div>
            <div className="field"><label>Resolution summary</label>
              <input className="input" defaultValue={open.resolution ?? ''} onBlur={(e) => e.target.value !== (open.resolution ?? '') && patch({ resolution: e.target.value })} /></div>
          </div>
        </Modal>
      )}
    </>
  );
}

// ------------------------------------------------------------------ users

const ROLES: Role[] = ['CUSTOMER', 'ADMIN', 'CATALOGUE_MANAGER', 'ARTWORK_OPERATOR', 'PRODUCTION_MANAGER', 'PRINT_PARTNER', 'QC_OPERATOR', 'SUPPORT_AGENT', 'FINANCE_OPERATOR', 'SYSTEM_ADMIN'];

export function UsersPage() {
  const toast = useToast();
  const { has } = useAuth();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const [data, setData] = useState<Page<User> | null>(null);
  const [edit, setEdit] = useState<User | null>(null);
  const [partners, setPartners] = useState<{ id: string; name: string }[]>([]);
  const [partnerId, setPartnerId] = useState('');
  const load = () => api.get<Page<User>>(`/admin/users?q=${encodeURIComponent(q)}&page=${page}`).then(setData);
  useEffect(() => { load(); }, [q, page]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (has('ADMIN')) api.get<{ id: string; name: string }[]>('/admin/partners').then(setPartners).catch(() => {}); }, [has]);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!edit) return;
    try {
      await api.put(`/admin/users/${edit.id}/roles`, { roles: edit.roles, status: edit.status, partnerId: edit.roles.includes('PRINT_PARTNER') ? partnerId || null : null });
      toast('User updated'); setEdit(null); load();
    } catch (ex) { toast(errorMessage(ex), 'error'); }
  };
  const canEdit = has('ADMIN', 'SYSTEM_ADMIN');
  return (
    <>
      <h1>Users & roles</h1>
      <div className="card card-pad mb"><input className="input" style={{ maxWidth: 320 }} placeholder="Search by name or email" value={q} onChange={(e) => { setPage(0); setQ(e.target.value); }} /></div>
      {!data ? <Loading /> : (
        <div className="card table-wrap"><table className="table"><thead><tr><th>Name</th><th>Email</th><th>Roles</th><th>Status</th><th>Joined</th><th>Last login</th><th></th></tr></thead>
          <tbody>{data.content.map((u) => (
            <tr key={u.id}><td><b>{u.fullName}</b></td><td className="small">{u.email}</td><td><div className="row wrap" style={{ gap: 4 }}>{u.roles.map((r) => <span key={r} className="badge tone-info">{humanize(r)}</span>)}</div></td>
              <td><Badge status={u.status} /></td><td className="small">{dateTime(u.createdAt)}</td><td className="small">{dateTime(u.lastLoginAt)}</td>
              <td>{canEdit && <button className="btn btn-outline btn-sm" onClick={() => { setEdit(u); setPartnerId(''); }}>Edit</button>}</td></tr>
          ))}</tbody></table></div>
      )}
      {data && <Pager page={data.page} totalPages={data.totalPages} onPage={setPage} />}
      {edit && <Modal title={`Roles · ${edit.fullName}`} onClose={() => setEdit(null)}>
        <form className="stack" onSubmit={save}>
          <div className="chips">{ROLES.map((r) => {
            const on = edit.roles.includes(r);
            return <button type="button" key={r} className={`chip ${on ? 'active' : ''}`} onClick={() => setEdit({ ...edit, roles: on ? edit.roles.filter((x) => x !== r) : [...edit.roles, r] })}>{humanize(r)}</button>;
          })}</div>
          {edit.roles.includes('PRINT_PARTNER') && <div className="field"><label>Partner account</label><select className="select" value={partnerId} onChange={(e) => setPartnerId(e.target.value)}>
            <option value="">Select partner…</option>{partners.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>}
          <div className="field"><label>Account status</label><select className="select" value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}><option>ACTIVE</option><option>DISABLED</option></select></div>
          <p className="tiny muted">Role changes are recorded in the audit trail and take effect at the user's next sign-in.</p>
          <button className="btn btn-dark" disabled={!edit.roles.length}>Save</button>
        </form></Modal>}
    </>
  );
}

// ------------------------------------------------------------------ audit

interface AuditRow { id: string; actorEmail?: string; action: string; entityType: string; entityId?: string; beforeJson?: string; afterJson?: string; createdAt: string }

export function AuditPage() {
  const [type, setType] = useState('');
  const [page, setPage] = useState(0);
  const [data, setData] = useState<Page<AuditRow> | null>(null);
  const [open, setOpen] = useState<AuditRow | null>(null);
  useEffect(() => { api.get<Page<AuditRow>>(`/admin/audit-logs?page=${page}${type ? `&entityType=${type}` : ''}`).then(setData); }, [type, page]);
  return (
    <>
      <div className="row between mb"><h1 style={{ margin: 0 }}>Audit trail</h1>
        <select className="select" style={{ maxWidth: 220 }} value={type} onChange={(e) => { setPage(0); setType(e.target.value); }}>
          <option value="">All entities</option>{['Order', 'Product', 'Category', 'PricingSettings', 'Promotion', 'User', 'ProductionJob', 'Partner', 'SupportCase', 'Report'].map((t) => <option key={t}>{t}</option>)}</select></div>
      {!data ? <Loading /> : (
        <div className="card table-wrap"><table className="table"><thead><tr><th>When</th><th>Actor</th><th>Action</th><th>Entity</th><th>Change</th></tr></thead>
          <tbody>{data.content.map((a) => (
            <tr key={a.id} className="clickable" onClick={() => setOpen(a)}><td className="small">{dateTime(a.createdAt)}</td><td className="small">{a.actorEmail ?? 'system'}</td>
              <td><b className="small">{humanize(a.action)}</b></td><td className="small">{a.entityType} <span className="tiny muted">{a.entityId?.slice(0, 18)}</span></td>
              <td className="tiny muted" style={{ maxWidth: 280, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.beforeJson ? `${a.beforeJson} → ` : ''}{a.afterJson}</td></tr>
          ))}</tbody></table></div>
      )}
      {data && <Pager page={data.page} totalPages={data.totalPages} onPage={setPage} />}
      {open && <Modal wide title={humanize(open.action)} onClose={() => setOpen(null)}>
        <div className="grid grid-2"><div><b className="small">Before</b><pre className="json">{pretty(open.beforeJson)}</pre></div><div><b className="small">After</b><pre className="json">{pretty(open.afterJson)}</pre></div></div>
      </Modal>}
    </>
  );
}

const pretty = (s?: string) => {
  if (!s) return '—';
  try { return JSON.stringify(JSON.parse(s), null, 2); } catch { return s; }
};

// ------------------------------------------------------------------ reports + outbox

interface OutboxRow { id: string; aggregateType: string; aggregateId: string; eventType: string; status: string; attempts: number; lastError?: string; createdAt: string }

export function SystemPage() {
  const toast = useToast();
  const { has } = useAuth();
  const today = new Date().toISOString().slice(0, 10);
  const monthStart = today.slice(0, 8) + '01';
  const [range, setRange] = useState({ from: monthStart, to: today });
  const [status, setStatus] = useState('DEAD');
  const [events, setEvents] = useState<OutboxRow[] | null>(null);
  const loadEvents = () => api.get<OutboxRow[]>(`/admin/outbox?status=${status}`).then(setEvents).catch(() => setEvents([]));
  useEffect(() => { if (has('ADMIN', 'SYSTEM_ADMIN')) loadEvents(); }, [status]); // eslint-disable-line react-hooks/exhaustive-deps
  const exportCsv = async () => {
    try { await api.download(`/admin/reports/orders.csv?from=${range.from}&to=${range.to}`, `sharkbuz-orders-${range.from}-to-${range.to}.csv`); }
    catch (e) { toast(errorMessage(e), 'error'); }
  };
  const replay = async (id: string) => { await api.post(`/admin/outbox/${id}/replay`); toast('Event queued for replay'); loadEvents(); };
  return (
    <>
      <h1>Reports & background events</h1>
      {has('ADMIN', 'FINANCE_OPERATOR') && (
        <div className="card card-pad">
          <h3>Orders & finance export</h3>
          <p className="small muted">CSV with order status, payment, GST, shipping, discounts and refunds. Exports are recorded in the audit trail.</p>
          <div className="row wrap">
            <input type="date" className="input" style={{ maxWidth: 170 }} value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} aria-label="From" />
            <input type="date" className="input" style={{ maxWidth: 170 }} value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} aria-label="To" />
            <button className="btn btn-dark" onClick={exportCsv}>Download CSV</button>
          </div>
        </div>
      )}
      {has('ADMIN', 'SYSTEM_ADMIN') && (
        <div className="card card-pad mt">
          <div className="row between"><h3 style={{ margin: 0 }}>Outbox events</h3>
            <select className="select" style={{ maxWidth: 180 }} value={status} onChange={(e) => setStatus(e.target.value)}><option value="DEAD">Dead-letter</option><option value="PENDING">Pending</option><option value="PUBLISHED">Published</option></select></div>
          <p className="small muted">Payments, production and shipping steps are processed asynchronously with retries. Events that exhaust retries land in the dead-letter queue for replay.</p>
          {!events ? <Loading /> : events.length === 0 ? <p className="small muted">No events in this state.</p> : (
            <table className="table"><thead><tr><th>Event</th><th>Aggregate</th><th>Attempts</th><th>Error</th><th>Created</th><th></th></tr></thead>
              <tbody>{events.map((e) => <tr key={e.id}><td><b className="small">{e.eventType}</b></td><td className="tiny">{e.aggregateType} {e.aggregateId.slice(0, 8)}</td><td>{e.attempts}</td>
                <td className="tiny muted">{e.lastError}</td><td className="small">{dateTime(e.createdAt)}</td><td>{e.status === 'DEAD' && <button className="btn btn-outline btn-sm" onClick={() => replay(e.id)}>Replay</button>}</td></tr>)}</tbody></table>
          )}
        </div>
      )}
      <div className="card card-pad mt small">
        <h3>API & integrations</h3>
        <p className="muted" style={{ margin: 0 }}>OpenAPI documentation is available at <a href="/swagger-ui.html" target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>/swagger-ui.html</a>.
          Payment, partner and courier webhooks are HMAC-signed and processed idempotently.</p>
      </div>
    </>
  );
}
