import { FormEvent, useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes, useSearchParams } from 'react-router-dom';
import { api, errorMessage } from '../api/client';
import type { Address, DesignView, Notification, SupportCase, User } from '../api/types';
import { Icon } from '../components/Icons';
import { Badge, Empty, ErrorBox, Loading, Modal, Spinner } from '../components/ui';
import { useAuth, useToast } from '../context/AppContext';
import { date, dateTime } from '../lib/format';
import { mockupUrl } from '../lib/mockups';
import { AddressForm } from './CheckoutPage';

function Profile() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [f, setF] = useState({ fullName: user!.fullName, mobile: user!.mobile ?? '', marketingConsent: user!.marketingConsent });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [err, setErr] = useState<string | null>(null);
  const save = async (e: FormEvent) => {
    e.preventDefault(); setErr(null);
    try { setUser(await api.put<User>('/account/me', f)); toast('Profile updated'); } catch (ex) { setErr(errorMessage(ex)); }
  };
  const changePw = async (e: FormEvent) => {
    e.preventDefault();
    try { await api.post('/account/change-password', pw); toast('Password changed'); setPw({ currentPassword: '', newPassword: '' }); }
    catch (ex) { toast(errorMessage(ex), 'error'); }
  };
  return (
    <div className="grid grid-2">
      <form className="card card-pad stack" onSubmit={save}>
        <h3>Profile</h3>
        <ErrorBox error={err} />
        <div className="field"><label>Email</label><input className="input" value={user!.email} disabled /></div>
        <div className="field"><label htmlFor="fn">Full name</label><input id="fn" className="input" value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} /></div>
        <div className="field"><label htmlFor="mb">Mobile</label><input id="mb" className="input" value={f.mobile} maxLength={10} onChange={(e) => setF({ ...f, mobile: e.target.value })} /></div>
        <label className="check"><input type="checkbox" checked={f.marketingConsent} onChange={(e) => setF({ ...f, marketingConsent: e.target.checked })} /> Receive offers and product news</label>
        <button className="btn btn-dark">Save changes</button>
      </form>
      <form className="card card-pad stack" onSubmit={changePw}>
        <h3>Change password</h3>
        <div className="field"><label htmlFor="cp">Current password</label><input id="cp" type="password" className="input" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} /></div>
        <div className="field"><label htmlFor="npw">New password</label><input id="npw" type="password" className="input" autoComplete="new-password" minLength={8} value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} /></div>
        <button className="btn btn-outline">Update password</button>
        <p className="tiny muted">Member since {date(user!.createdAt)}. To request deletion of your data, contact support.</p>
      </form>
    </div>
  );
}

function Addresses() {
  const [list, setList] = useState<Address[] | null>(null);
  const [edit, setEdit] = useState<Address | 'new' | null>(null);
  const load = () => api.get<Address[]>('/account/addresses').then(setList);
  useEffect(() => { load(); }, []);
  if (!list) return <Loading />;
  return (
    <div>
      <div className="row between mb"><h3 style={{ margin: 0 }}>Saved addresses</h3><button className="btn btn-dark btn-sm" onClick={() => setEdit('new')}>+ Add address</button></div>
      {list.length === 0 ? <Empty title="No saved addresses" /> : (
        <div className="grid grid-2">
          {list.map((a) => (
            <div key={a.id} className="card card-pad">
              <div className="row between"><b>{a.name}</b>{a.isDefault && <span className="badge tone-success">Default</span>}</div>
              <p className="small muted">{a.line1}{a.line2 ? `, ${a.line2}` : ''}<br />{a.city}, {a.state} – {a.postalCode}<br />{a.phone}</p>
              <div className="row"><button className="btn btn-outline btn-sm" onClick={() => setEdit(a)}>Edit</button>
                <button className="btn btn-ghost btn-sm" onClick={async () => { await api.del(`/account/addresses/${a.id}`); load(); }}>Delete</button></div>
            </div>
          ))}
        </div>
      )}
      {edit && <Modal title={edit === 'new' ? 'Add address' : 'Edit address'} onClose={() => setEdit(null)}>
        <AddressForm initial={edit === 'new' ? undefined : edit} onSaved={() => { setEdit(null); load(); }} onCancel={() => setEdit(null)} /></Modal>}
    </div>
  );
}

function Designs() {
  const [list, setList] = useState<DesignView[] | null>(null);
  const load = () => api.get<DesignView[]>('/designs').then(setList);
  useEffect(() => { load(); }, []);
  if (!list) return <Loading />;
  if (!list.length) return <Empty icon={<Icon.palette size={30} />} title="No saved designs yet" text="Designs you save in the studio appear here."
    action={<Link className="btn btn-primary" to="/studio/classic-crew-neck-t-shirt">Open design studio</Link>} />;
  return (
    <div className="product-grid">
      {list.map((d) => (
        <div key={d.id} className="pcard">
          <div className="pcard-media"><img src={d.previewUrl ?? mockupUrl(d.mockupType)} alt={d.name} /></div>
          <div className="pcard-body">
            <b>{d.name}</b>
            <span className="tiny muted">{d.productName} · v{d.versionNo ?? 0} · {date(d.updatedAt)}</span>
            {d.validationStatus && <span><Badge status={d.validationStatus} /></span>}
            <div className="row mt" style={{ marginTop: 8 }}>
              <Link to={`/studio/${d.productSlug}?design=${d.id}`} className="btn btn-primary btn-sm">Edit & order</Link>
              <button className="btn btn-ghost btn-sm" onClick={async () => { await api.del(`/designs/${d.id}`); load(); }}>Delete</button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function Support() {
  const [params] = useSearchParams();
  const toast = useToast();
  const [list, setList] = useState<SupportCase[] | null>(null);
  const [open, setOpen] = useState<SupportCase | null>(null);
  const [creating, setCreating] = useState(!!params.get('order'));
  const [f, setF] = useState({ subject: '', category: 'ORDER', orderNumber: params.get('order') ?? '', message: '' });
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () => api.get<SupportCase[]>('/support/cases').then(setList);
  useEffect(() => { load(); }, []);
  const create = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true);
    try { await api.post('/support/cases', f); toast("Request submitted — we'll reply within 24 hours"); setCreating(false); load(); }
    catch (ex) { toast(errorMessage(ex), 'error'); } finally { setBusy(false); }
  };
  const send = async () => {
    if (!open || !reply.trim()) return;
    setOpen(await api.post<SupportCase>(`/support/cases/${open.id}/messages`, { message: reply }));
    setReply(''); load();
  };
  if (!list) return <Loading />;
  return (
    <div>
      <div className="row between mb"><h3 style={{ margin: 0 }}>Help & support</h3><button className="btn btn-dark btn-sm" onClick={() => setCreating(true)}>New request</button></div>
      {list.length === 0 ? <Empty icon={<Icon.headset size={30} />} title="No support requests" text="Questions about an order, a design or bulk pricing? We're here to help." /> : (
        <div className="card table-wrap"><table className="table"><thead><tr><th>Case</th><th>Subject</th><th>Order</th><th>Status</th><th>Updated</th></tr></thead>
          <tbody>{list.map((c) => (
            <tr key={c.id} className="clickable" onClick={() => setOpen(c)}><td>{c.caseNumber}</td><td>{c.subject}</td><td>{c.orderNumber ?? '—'}</td><td><Badge status={c.status} /></td><td>{dateTime(c.updatedAt)}</td></tr>
          ))}</tbody></table></div>
      )}
      {creating && (
        <Modal title="How can we help?" onClose={() => setCreating(false)}>
          <form className="stack" onSubmit={create}>
            <div className="grid grid-2" style={{ gap: 12 }}>
              <div className="field"><label htmlFor="cat">Topic</label><select id="cat" className="select" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
                <option value="ORDER">Order status</option><option value="DAMAGED">Damaged / misprinted item</option><option value="WRONG_ITEM">Wrong item</option>
                <option value="DESIGN">Design help</option><option value="BULK">Bulk / corporate order</option><option value="GENERAL">Something else</option></select></div>
              <div className="field"><label htmlFor="on">Order number (optional)</label><input id="on" className="input" value={f.orderNumber} onChange={(e) => setF({ ...f, orderNumber: e.target.value })} /></div>
            </div>
            <div className="field"><label htmlFor="sub">Subject</label><input id="sub" required maxLength={160} className="input" value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} /></div>
            <div className="field"><label htmlFor="msg">Message</label><textarea id="msg" required maxLength={3000} className="textarea" value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></div>
            <button className="btn btn-primary" disabled={busy}>{busy ? <Spinner /> : 'Submit request'}</button>
          </form>
        </Modal>
      )}
      {open && (
        <Modal title={`${open.caseNumber} · ${open.subject}`} onClose={() => setOpen(null)}>
          <div className="row mb"><Badge status={open.status} />{open.orderNumber && <Link className="small" to={`/orders/${open.orderNumber}`}>Order {open.orderNumber}</Link>}</div>
          <div className="stack">
            {open.messages.map((m, i) => (
              <div key={i} className="card card-pad" style={{ padding: 12, background: m.staff ? '#f0fdfa' : '#fff' }}>
                <div className="row between"><b className="small">{m.authorName}</b><span className="tiny muted">{dateTime(m.createdAt)}</span></div>
                <p className="small" style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap' }}>{m.body}</p>
              </div>
            ))}
          </div>
          {!['CLOSED'].includes(open.status) && <div className="stack mt"><textarea className="textarea" value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Write a reply…" />
            <button className="btn btn-dark" onClick={send}>Send reply</button></div>}
        </Modal>
      )}
    </div>
  );
}

function Notifications() {
  const [data, setData] = useState<{ unread: number; items: Notification[] } | null>(null);
  useEffect(() => { api.get<{ unread: number; items: Notification[] }>('/account/notifications').then((d) => { setData(d); if (d.unread) api.post('/account/notifications/read'); }); }, []);
  if (!data) return <Loading />;
  if (!data.items.length) return <Empty icon={<Icon.bell size={30} />} title="No notifications" />;
  return (
    <div className="card">
      {data.items.map((n) => (
        <div key={n.id} style={{ padding: 16, borderBottom: '1px solid var(--line)', background: n.readAt ? '#fff' : '#f0fdfa' }}>
          <div className="row between"><b className="small">{n.subject}</b><span className="tiny muted">{dateTime(n.createdAt)}</span></div>
          <div className="small muted">{n.body}</div>
        </div>
      ))}
    </div>
  );
}

export default function AccountPage() {
  const { user } = useAuth();
  return (
    <div className="container page">
      <h1>Hi, {user?.fullName.split(' ')[0]}</h1>
      <div className="tabs" role="tablist">
        {[['', 'Profile'], ['addresses', 'Addresses'], ['designs', 'Saved designs'], ['support', 'Support'], ['notifications', 'Notifications']].map(([p, l]) => (
          <NavLink key={p} to={`/account${p ? `/${p}` : ''}`} end className={({ isActive }) => (isActive ? 'active' : '')}
            style={({ isActive }) => ({ padding: '10px 14px', fontWeight: 600, borderBottom: `2px solid ${isActive ? 'var(--teal)' : 'transparent'}`, color: isActive ? 'var(--navy)' : 'var(--muted)' })}>{l}</NavLink>
        ))}
        <Link to="/orders" style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--muted)' }}>Orders</Link>
      </div>
      <Routes>
        <Route index element={<Profile />} />
        <Route path="addresses" element={<Addresses />} />
        <Route path="designs" element={<Designs />} />
        <Route path="support" element={<Support />} />
        <Route path="notifications" element={<Notifications />} />
      </Routes>
    </div>
  );
}
