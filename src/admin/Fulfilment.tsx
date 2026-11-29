import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, errorMessage } from '../api/client';
import type { Job, Page } from '../api/types';
import { Badge, Empty, Loading, Modal } from '../components/ui';
import { useAuth, useToast } from '../context/AppContext';
import { date, dateTime, humanize } from '../lib/format';

const BOARD = ['CREATED', 'SUBMITTED', 'ACKNOWLEDGED', 'QUEUED', 'PRINTING', 'QC_PENDING', 'QC_PASSED', 'PACKED', 'DISPATCHED'];
const DEFECTS = ['MISALIGNED', 'COLOUR_MISMATCH', 'SMUDGE', 'CRACKING', 'WRONG_SIZE', 'WRONG_PRODUCT', 'FABRIC_DEFECT', 'OTHER'];

interface JobPackage { job: Job; package: Record<string, unknown>; qc: { result: string; defectCode?: string; notes?: string; decision: string; checkedByEmail: string; createdAt: string }[] }

export function ProductionPage() {
  const toast = useToast();
  const { has } = useAuth();
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [open, setOpen] = useState<JobPackage | null>(null);
  const [qc, setQc] = useState({ result: 'PASS', defectCode: '', notes: '', decision: 'REPRINT' });
  const load = useCallback(() => api.get<Page<Job>>('/admin/production/jobs?size=200').then((p) => setJobs(p.content)), []);
  useEffect(() => { load(); }, [load]);

  const openJob = async (j: Job) => setOpen(await api.get<JobPackage>(`/admin/production/jobs/${j.id}/package`));
  const advance = async (j: Job, status: string) => {
    try {
      await api.post(`/admin/production/jobs/${j.id}/status`, { status });
      toast(`${j.productName}: ${humanize(status)}`);
      await load();
      if (open) setOpen(await api.get<JobPackage>(`/admin/production/jobs/${j.id}/package`));
    } catch (e) { toast(errorMessage(e), 'error'); }
  };
  const submitQc = async (e: FormEvent) => {
    e.preventDefault();
    if (!open) return;
    try {
      await api.post(`/admin/production/jobs/${open.job.id}/qc`, {
        result: qc.result, defectCode: qc.result === 'FAIL' ? qc.defectCode : null, notes: qc.notes,
        decision: qc.result === 'FAIL' ? qc.decision : 'NONE',
      });
      toast(qc.result === 'PASS' ? 'QC passed' : qc.decision === 'REPRINT' ? 'QC failed — reprint job created' : 'QC failed — order put on hold');
      setOpen(null);
      load();
    } catch (ex) { toast(errorMessage(ex), 'error'); }
  };

  if (!jobs) return <Loading />;
  const exceptions = jobs.filter((j) => ['REJECTED', 'FAILED', 'CANCELLED'].includes(j.status));
  return (
    <>
      <div className="row between mb"><div><h1 style={{ marginBottom: 2 }}>Production & QC</h1>
        <span className="small muted">{has('PRINT_PARTNER') && !has('ADMIN') ? 'Jobs assigned to your partner account' : 'All active production jobs across partners'}</span></div>
        <button className="btn btn-outline btn-sm" onClick={load}>Refresh</button></div>
      {jobs.length === 0 ? <Empty title="No production jobs" text="Jobs are created automatically when an order is paid." /> : (
        <div className="kanban">
          {BOARD.map((s) => {
            const col = jobs.filter((j) => j.status === s);
            return (
              <div key={s} className="kcol">
                <h4>{humanize(s)}<span>{col.length}</span></h4>
                {col.map((j) => (
                  <div key={j.id} className="kcard" onClick={() => openJob(j)}>
                    <div className="row between"><b>{j.productName}</b><span className="tiny">×{j.quantity}</span></div>
                    <div className="tiny muted">{j.sku}</div>
                    <div className="tiny">{j.methodCode} · {j.partnerName ?? 'Unassigned'}</div>
                    {j.reprintOf && <span className="badge tone-warning mt" style={{ marginTop: 4 }}>Reprint</span>}
                    {j.dueDate && <div className="tiny muted">Due {date(j.dueDate)}</div>}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}
      {exceptions.length > 0 && (
        <div className="card card-pad mt-lg"><h3>Exceptions</h3>
          {exceptions.map((j) => <div key={j.id} className="row between small"><span>{j.productName} · {j.lastNote}</span><Badge status={j.status} /></div>)}</div>
      )}

      {open && (
        <Modal wide title={`${open.job.productName} · ${String(open.package.orderNumber)}`} onClose={() => setOpen(null)}>
          <div className="grid grid-2">
            <div className="stack">
              <div className="row wrap"><Badge status={open.job.status} /><span className="small">{open.job.partnerName}</span><span className="tiny muted">{open.job.externalJobRef}</span></div>
              {typeof open.package.previewUrl === 'string' && <div className="card" style={{ padding: 8, background: '#f1f5f9' }}>
                <img src={open.package.previewUrl} alt="Mockup preview" /><div className="tiny muted center">Mockup preview — not production artwork</div></div>}
              <div className="small"><b>Method:</b> {String(open.package.printMethod)} · <b>Qty:</b> {String(open.package.quantity)} · <b>SKU:</b> {String(open.package.sku)}</div>
              {Array.isArray(open.package.artworkAssets) && (open.package.artworkAssets as Record<string, string>[]).map((a) => (
                <a key={a.assetId} href={a.downloadUrl} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm">Download artwork · {a.area} · {a.widthPx}×{a.heightPx}px</a>
              ))}
              <Link className="small" to={`/admin/orders/${String(open.package.orderNumber)}`} onClick={() => setOpen(null)}>Open order →</Link>
            </div>
            <div className="stack">
              <h3 style={{ margin: 0 }}>Update status</h3>
              <div className="row wrap">
                {open.job.next.filter((s) => !['QC_PASSED', 'REPRINT_REQUIRED'].includes(s)).map((s) => (
                  <button key={s} className={`btn btn-sm ${['REJECTED', 'FAILED', 'CANCELLED'].includes(s) ? 'btn-danger' : 'btn-dark'}`} onClick={() => advance(open.job, s)}>{humanize(s)}</button>
                ))}
                {open.job.next.length === 0 && <span className="small muted">No further actions.</span>}
              </div>
              {['PRINTING', 'QC_PENDING'].includes(open.job.status) && has('ADMIN', 'PRODUCTION_MANAGER', 'QC_OPERATOR', 'PRINT_PARTNER') && (
                <form className="card card-pad stack" style={{ padding: 14 }} onSubmit={submitQc}>
                  <b>Quality check</b>
                  <div className="row">
                    {['PASS', 'FAIL'].map((r) => <label key={r} className={`chip ${qc.result === r ? 'active' : ''}`}><input type="radio" hidden checked={qc.result === r} onChange={() => setQc({ ...qc, result: r })} />{r === 'PASS' ? 'Pass' : 'Fail'}</label>)}
                  </div>
                  {qc.result === 'FAIL' && (
                    <>
                      <select className="select" required value={qc.defectCode} onChange={(e) => setQc({ ...qc, defectCode: e.target.value })}>
                        <option value="">Defect reason…</option>{DEFECTS.map((d) => <option key={d} value={d}>{humanize(d)}</option>)}</select>
                      <select className="select" value={qc.decision} onChange={(e) => setQc({ ...qc, decision: e.target.value })}>
                        <option value="REPRINT">Reprint</option><option value="REFUND">Hold for refund decision</option><option value="ACCEPT_WITH_DEVIATION">Accept with deviation</option></select>
                    </>
                  )}
                  <textarea className="textarea" placeholder="Inspection notes / evidence reference" value={qc.notes} onChange={(e) => setQc({ ...qc, notes: e.target.value })} />
                  <button className="btn btn-primary">Record QC result</button>
                </form>
              )}
              {open.qc.length > 0 && (
                <div><b className="small">QC history</b>{open.qc.map((q, i) => (
                  <div key={i} className="small row between"><span><Badge status={q.result === 'PASS' ? 'QC_PASSED' : 'FAILED'} label={q.result} /> {q.defectCode} {q.notes}</span><span className="tiny muted">{q.checkedByEmail} · {dateTime(q.createdAt)}</span></div>
                ))}</div>
              )}
              <details><summary className="small">Production package (JSON)</summary><pre className="json">{JSON.stringify(open.package, null, 2)}</pre></details>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

interface ShipmentRow { id: string; orderNumber: string; provider: string; awb: string; service: string; status: string; weightGrams: number; expectedDelivery?: string; dispatchedAt?: string; deliveredAt?: string; createdAt: string; next: string[] }

export function ShipmentsPage() {
  const toast = useToast();
  const { has } = useAuth();
  const [rows, setRows] = useState<ShipmentRow[] | null>(null);
  const load = () => api.get<Page<ShipmentRow>>('/admin/shipments').then((p) => setRows(p.content));
  useEffect(() => { load(); }, []);
  const advance = async (s: ShipmentRow, status: string) => {
    try { await api.post(`/admin/shipments/${s.id}/status`, { status, location: 'Hub' }); toast(`${s.awb}: ${humanize(status)}`); load(); }
    catch (e) { toast(errorMessage(e), 'error'); }
  };
  if (!rows) return <Loading />;
  return (
    <>
      <h1>Shipments</h1>
      {rows.length === 0 ? <Empty title="No shipments yet" text="Shipments are booked automatically once all items in an order are packed." /> : (
        <div className="card table-wrap"><table className="table">
          <thead><tr><th>AWB</th><th>Order</th><th>Service</th><th>Weight</th><th>Status</th><th>ETA</th><th>Update</th></tr></thead>
          <tbody>{rows.map((s) => (
            <tr key={s.id}><td><b>{s.awb}</b><div className="tiny muted">{s.provider}</div></td><td><Link to={`/admin/orders/${s.orderNumber}`}>{s.orderNumber}</Link></td>
              <td>{s.service}</td><td>{(s.weightGrams / 1000).toFixed(2)} kg</td><td><Badge status={s.status} /></td><td>{date(s.expectedDelivery)}</td>
              <td><div className="row wrap" style={{ gap: 6 }}>{has('ADMIN', 'PRODUCTION_MANAGER') && s.next.map((n) => (
                <button key={n} className={`btn btn-sm ${['EXCEPTION', 'RTO', 'LOST'].includes(n) ? 'btn-ghost' : 'btn-outline'}`} onClick={() => advance(s, n)}>{humanize(n)}</button>))}</div></td></tr>
          ))}</tbody></table></div>
      )}
    </>
  );
}

interface PartnerRow { id: string; name: string; code: string; partnerType: string; contactEmail?: string; city?: string; capabilitiesJson: string; status: string; primaryPartner: boolean; fallbackPartner: boolean; dispatchSlaHours: number }
const METHODS = ['DTG', 'DTF', 'SCREEN', 'PUFF', 'EMBROIDERY', 'SUBLIMATION', 'UV'];

export function PartnersPage() {
  const toast = useToast();
  const { has } = useAuth();
  const [rows, setRows] = useState<PartnerRow[] | null>(null);
  const [edit, setEdit] = useState<Partial<PartnerRow> & { capabilities: string[] } | null>(null);
  const load = () => api.get<PartnerRow[]>('/admin/partners').then(setRows);
  useEffect(() => { load(); }, []);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!edit) return;
    const body = { ...edit, capabilities: edit.capabilities };
    try {
      if (edit.id) await api.put(`/admin/partners/${edit.id}`, body); else await api.post('/admin/partners', body);
      toast('Partner saved'); setEdit(null); load();
    } catch (ex) { toast(errorMessage(ex), 'error'); }
  };
  if (!rows) return <Loading />;
  return (
    <>
      <div className="row between mb"><h1 style={{ margin: 0 }}>Print partners</h1>
        {has('ADMIN', 'PRODUCTION_MANAGER') && <button className="btn btn-dark btn-sm" onClick={() => setEdit({ name: '', code: '', status: 'ACTIVE', capabilities: [], dispatchSlaHours: 72, primaryPartner: false, fallbackPartner: false })}>+ Add partner</button>}</div>
      <div className="grid grid-2">
        {rows.map((p) => (
          <div key={p.id} className="card card-pad">
            <div className="row between"><h3 style={{ margin: 0 }}>{p.name}</h3><Badge status={p.status} /></div>
            <p className="small muted">{p.code} · {p.city} · {p.contactEmail} · SLA {p.dispatchSlaHours}h</p>
            <div className="row wrap">{(JSON.parse(p.capabilitiesJson) as string[]).map((c) => <span key={c} className="badge tone-info">{c}</span>)}</div>
            <div className="row mt">{p.primaryPartner && <span className="badge tone-success">Primary</span>}{p.fallbackPartner && <span className="badge tone-warning">Fallback</span>}
              <span className="spacer" />{has('ADMIN', 'PRODUCTION_MANAGER') && <button className="btn btn-outline btn-sm" onClick={() => setEdit({ ...p, capabilities: JSON.parse(p.capabilitiesJson) })}>Edit</button>}</div>
          </div>
        ))}
      </div>
      {edit && (
        <Modal title={edit.id ? 'Edit partner' : 'Add partner'} onClose={() => setEdit(null)}>
          <form className="stack" onSubmit={save}>
            <div className="grid grid-2" style={{ gap: 12 }}>
              <div className="field"><label>Name</label><input className="input" required value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></div>
              <div className="field"><label>Code</label><input className="input" required value={edit.code} onChange={(e) => setEdit({ ...edit, code: e.target.value })} /></div>
              <div className="field"><label>City</label><input className="input" value={edit.city ?? ''} onChange={(e) => setEdit({ ...edit, city: e.target.value })} /></div>
              <div className="field"><label>Contact email</label><input className="input" value={edit.contactEmail ?? ''} onChange={(e) => setEdit({ ...edit, contactEmail: e.target.value })} /></div>
              <div className="field"><label>Status</label><select className="select" value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}>
                {['ACTIVE', 'PAUSED', 'INACTIVE'].map((s) => <option key={s}>{s}</option>)}</select></div>
              <div className="field"><label>Dispatch SLA (hours)</label><input className="input" type="number" value={edit.dispatchSlaHours} onChange={(e) => setEdit({ ...edit, dispatchSlaHours: Number(e.target.value) })} /></div>
            </div>
            <div className="field"><label>Capabilities</label><div className="chips">{METHODS.map((m) => {
              const on = edit.capabilities.includes(m);
              return <button type="button" key={m} className={`chip ${on ? 'active' : ''}`} onClick={() => setEdit({ ...edit, capabilities: on ? edit.capabilities.filter((x) => x !== m) : [...edit.capabilities, m] })}>{m}</button>;
            })}</div></div>
            <label className="check"><input type="checkbox" checked={!!edit.primaryPartner} onChange={(e) => setEdit({ ...edit, primaryPartner: e.target.checked })} /> Primary partner</label>
            <label className="check"><input type="checkbox" checked={!!edit.fallbackPartner} onChange={(e) => setEdit({ ...edit, fallbackPartner: e.target.checked })} /> Fallback partner</label>
            <button className="btn btn-dark">Save partner</button>
          </form>
        </Modal>
      )}
    </>
  );
}
