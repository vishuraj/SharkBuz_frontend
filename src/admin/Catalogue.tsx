import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, errorMessage } from '../api/client';
import type { Category, MethodView, Page, ProductDetail, ProductSummary } from '../api/types';
import { Badge, ErrorBox, Loading, Modal, Pager } from '../components/ui';
import { useAuth, useToast } from '../context/AppContext';
import { date, humanize, money } from '../lib/format';
import { mockupUrl } from '../lib/mockups';

// ------------------------------------------------------------------ products list

export function CataloguePage() {
  const nav = useNavigate();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(0);
  const [data, setData] = useState<Page<ProductSummary> | null>(null);
  const load = () => {
    const qs = new URLSearchParams({ page: String(page), size: '50' });
    if (q) qs.set('q', q);
    if (status) qs.set('status', status);
    api.get<Page<ProductSummary>>(`/admin/products?${qs}`).then(setData);
  };
  useEffect(load, [q, status, page]);
  const setProductStatus = async (p: ProductSummary, s: string) => {
    try { await api.post(`/admin/products/${p.id}/status/${s}`); toast(`${p.name} → ${humanize(s)}`); load(); } catch (e) { toast(errorMessage(e), 'error'); }
  };
  return (
    <>
      <div className="row between mb"><h1 style={{ margin: 0 }}>Products</h1><Link className="btn btn-dark btn-sm" to="/admin/products/new">+ New product</Link></div>
      <div className="card card-pad mb row wrap">
        <input className="input" style={{ maxWidth: 280 }} placeholder="Search products" value={q} onChange={(e) => { setPage(0); setQ(e.target.value); }} />
        <select className="select" style={{ maxWidth: 200 }} value={status} onChange={(e) => { setPage(0); setStatus(e.target.value); }}>
          <option value="">All statuses</option>{['ACTIVE', 'COMING_SOON', 'DRAFT', 'ARCHIVED'].map((s) => <option key={s} value={s}>{humanize(s)}</option>)}</select>
      </div>
      {!data ? <Loading /> : (
        <div className="card table-wrap"><table className="table">
          <thead><tr><th></th><th>Product</th><th>Category</th><th>Type</th><th>Base price</th><th>Status</th><th>Publish</th></tr></thead>
          <tbody>{data.content.map((p) => (
            <tr key={p.id} className="clickable" onClick={() => nav(`/admin/products/${p.id}`)}>
              <td><img src={mockupUrl(p.mockupType, p.defaultColor)} alt="" style={{ width: 44, height: 44, background: '#f1f5f9', borderRadius: 8 }} /></td>
              <td><b>{p.name}</b><div className="tiny muted">{p.slug}</div></td><td>{p.categoryName}</td><td>{p.productType}</td><td>{money(p.basePrice)}</td>
              <td><Badge status={p.status} /></td>
              <td onClick={(e) => e.stopPropagation()}>
                <select className="select" style={{ padding: '4px 8px' }} value={p.status} onChange={(e) => setProductStatus(p, e.target.value)} aria-label="Change status">
                  {['ACTIVE', 'COMING_SOON', 'DRAFT', 'ARCHIVED'].map((s) => <option key={s} value={s}>{humanize(s)}</option>)}</select>
              </td>
            </tr>
          ))}</tbody></table></div>
      )}
      {data && <Pager page={data.page} totalPages={data.totalPages} onPage={setPage} />}
    </>
  );
}

// ------------------------------------------------------------------ product editor

interface MethodCfg { methodCode: string; priority: number; pricePerArea: number; photoSurcharge: number; setupFee: number; minQty: number; maxQty: number;
  maxColors?: number | null; supportsPhoto: boolean; supportsDarkGarments: boolean; leadTimeDays: number; qualityScore: number; partnerId?: string; active: boolean }
interface AreaCfg { code: string; name: string; view: string; widthMm: number; heightMm: number; boxX: number; boxY: number; boxW: number; boxH: number; safeInsetMm: number; minDpi: number }
interface OptCfg { code: string; name: string; displayType: string; variantDefining: boolean; valuesText: string }

const blank = {
  categoryId: '', name: '', slug: '', shortDescription: '', description: '', productType: 'TSHIRT', status: 'DRAFT', basePrice: 299, mrp: 499,
  taxRate: 5, hsnCode: '', featured: false, customisable: true, badge: '', mockupType: 'tshirt', defaultColor: '#FFFFFF', leadTimeDays: 4,
  minQty: 1, maxQty: 500, highlightsText: '',
};

const valuesToText = (vals: { value: string; label: string; priceDelta?: number; hex?: string }[]) =>
  vals.map((v) => [v.value, v.label, v.priceDelta ?? 0, v.hex ?? ''].join(' | ')).join('\n');
const textToValues = (t: string) => t.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
  const [value, label, delta, hex] = l.split('|').map((x) => x.trim());
  return { value, label: label || value, priceDelta: Number(delta) || 0, hex: hex || undefined };
});

export function ProductEditor() {
  const { id = 'new' } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const [cats, setCats] = useState<Category[]>([]);
  const [methods, setMethods] = useState<MethodView[]>([]);
  const [f, setF] = useState({ ...blank });
  const [opts, setOpts] = useState<OptCfg[]>([]);
  const [areas, setAreas] = useState<AreaCfg[]>([]);
  const [pms, setPms] = useState<MethodCfg[]>([]);
  const [variants, setVariants] = useState<ProductDetail['variants']>([]);
  const [err, setErr] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(id === 'new');

  useEffect(() => {
    api.get<Category[]>('/admin/categories').then((c) => { setCats(c); setF((x) => ({ ...x, categoryId: x.categoryId || c[0]?.id })); });
    api.get<MethodView[]>('/print-methods').then(setMethods);
    if (id === 'new') return;
    api.get<{ product: ProductDetail; methodConfig: MethodCfg[] }>(`/admin/products/${id}`).then(({ product: p, methodConfig }) => {
      setF({ categoryId: p.categoryId, name: p.name, slug: p.slug, shortDescription: p.shortDescription ?? '', description: p.description ?? '',
        productType: p.productType, status: p.status, basePrice: p.basePrice, mrp: p.mrp ?? 0, taxRate: p.taxRate, hsnCode: p.hsnCode ?? '',
        featured: p.featured, customisable: p.customisable, badge: p.badge ?? '', mockupType: p.mockupType, defaultColor: p.defaultColor,
        leadTimeDays: p.leadTimeDays, minQty: p.minQty, maxQty: p.maxQty, highlightsText: p.highlights.join('\n') });
      setOpts(p.options.map((o) => ({ code: o.code, name: o.name, displayType: o.displayType, variantDefining: o.variantDefining, valuesText: valuesToText(o.values) })));
      setAreas(p.printAreas.map(({ id: _id, ...a }) => { void _id; return a; }));
      setPms(methodConfig);
      setVariants(p.variants);
      setLoaded(true);
    });
  }, [id]);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    const body = {
      ...f, basePrice: Number(f.basePrice), mrp: f.mrp ? Number(f.mrp) : null, taxRate: Number(f.taxRate), badge: f.badge || null,
      highlights: f.highlightsText.split('\n').map((s) => s.trim()).filter(Boolean),
      options: opts.map((o) => ({ code: o.code, name: o.name, displayType: o.displayType, variantDefining: o.variantDefining, values: textToValues(o.valuesText) })),
      printAreas: areas, printMethods: pms,
    };
    try {
      const p = id === 'new' ? await api.post<ProductDetail>('/admin/products', body) : await api.put<ProductDetail>(`/admin/products/${id}`, body);
      toast('Product saved');
      setVariants(p.variants);
      if (id === 'new') nav(`/admin/products/${p.id}`, { replace: true });
    } catch (ex) { setErr(errorMessage(ex)); }
  };

  if (!loaded) return <Loading />;
  const inp = (k: keyof typeof f, label: string, type = 'text') => (
    <div className="field"><label>{label}</label>
      <input className="input" type={type} value={f[k] as string | number} onChange={(e) => setF({ ...f, [k]: type === 'number' ? Number(e.target.value) : e.target.value })} /></div>
  );
  const num = (v: number, on: (n: number) => void, step = 1) => <input className="input" style={{ padding: '6px 8px', minWidth: 64 }} type="number" step={step} value={v} onChange={(e) => on(Number(e.target.value))} />;

  return (
    <form onSubmit={save}>
      <nav className="breadcrumb"><Link to="/admin/products">Products</Link>/<span>{f.name || 'New product'}</span></nav>
      <div className="row between mb"><h1 style={{ margin: 0 }}>{id === 'new' ? 'New product' : f.name}</h1>
        <div className="row">{id !== 'new' && <Link className="btn btn-outline btn-sm" to={`/product/${f.slug}`} target="_blank">Preview page</Link>}<button className="btn btn-primary">Save product</button></div></div>
      <ErrorBox error={err} />
      <div className="grid mt" style={{ gridTemplateColumns: '2fr 1fr' }}>
        <div className="card card-pad stack">
          <h3>Basics</h3>
          <div className="grid grid-2" style={{ gap: 12 }}>{inp('name', 'Name')}{inp('slug', 'Slug (auto if blank)')}</div>
          {inp('shortDescription', 'Short description')}
          <div className="field"><label>Description</label><textarea className="textarea" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
          <div className="field"><label>Highlights (one per line)</label><textarea className="textarea" value={f.highlightsText} onChange={(e) => setF({ ...f, highlightsText: e.target.value })} /></div>
        </div>
        <div className="card card-pad stack">
          <h3>Publishing & pricing</h3>
          <div className="field"><label>Category</label><select className="select" value={f.categoryId} onChange={(e) => setF({ ...f, categoryId: e.target.value })}>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          <div className="field"><label>Status</label><select className="select" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>{['DRAFT', 'ACTIVE', 'COMING_SOON', 'ARCHIVED'].map((s) => <option key={s} value={s}>{humanize(s)}</option>)}</select></div>
          <div className="grid grid-2" style={{ gap: 10 }}>{inp('basePrice', 'Base price ₹', 'number')}{inp('mrp', 'MRP ₹', 'number')}{inp('taxRate', 'GST %', 'number')}{inp('hsnCode', 'HSN code')}
            {inp('productType', 'Product type')}{inp('mockupType', 'Mockup template')}{inp('leadTimeDays', 'Lead time (days)', 'number')}{inp('badge', 'Badge')}
            {inp('minQty', 'Min qty', 'number')}{inp('maxQty', 'Max qty', 'number')}</div>
          <label className="check"><input type="checkbox" checked={f.featured} onChange={(e) => setF({ ...f, featured: e.target.checked })} /> Featured on home page</label>
          <label className="check"><input type="checkbox" checked={f.customisable} onChange={(e) => setF({ ...f, customisable: e.target.checked })} /> Customisable in studio</label>
        </div>
      </div>

      <div className="card card-pad mt">
        <div className="row between"><h3 style={{ margin: 0 }}>Options</h3><button type="button" className="btn btn-outline btn-sm" onClick={() => setOpts([...opts, { code: 'option', name: 'Option', displayType: 'CHIPS', variantDefining: false, valuesText: 'standard | Standard | 0' }])}>+ Add option</button></div>
        <p className="tiny muted">Values: one per line as <code>value | label | price delta | hex colour</code>. Variant-defining options (e.g. colour, size) generate SKUs.</p>
        <div className="grid grid-2">
          {opts.map((o, i) => (
            <div key={i} className="card card-pad stack" style={{ padding: 14, boxShadow: 'none' }}>
              <div className="row">
                <input className="input" value={o.code} onChange={(e) => setOpts(opts.map((x, j) => (j === i ? { ...x, code: e.target.value } : x)))} aria-label="Code" />
                <input className="input" value={o.name} onChange={(e) => setOpts(opts.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} aria-label="Name" />
                <select className="select" value={o.displayType} onChange={(e) => setOpts(opts.map((x, j) => (j === i ? { ...x, displayType: e.target.value } : x)))}>{['SWATCH', 'CHIPS', 'SELECT'].map((d) => <option key={d}>{d}</option>)}</select>
              </div>
              <textarea className="textarea" value={o.valuesText} onChange={(e) => setOpts(opts.map((x, j) => (j === i ? { ...x, valuesText: e.target.value } : x)))} style={{ fontFamily: 'Roboto Mono', fontSize: '.8rem' }} />
              <div className="row between"><label className="check"><input type="checkbox" checked={o.variantDefining} onChange={(e) => setOpts(opts.map((x, j) => (j === i ? { ...x, variantDefining: e.target.checked } : x)))} /> Variant-defining</label>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpts(opts.filter((_, j) => j !== i))}>Remove</button></div>
            </div>
          ))}
        </div>
      </div>

      <div className="card card-pad mt">
        <div className="row between"><h3 style={{ margin: 0 }}>Print areas</h3><button type="button" className="btn btn-outline btn-sm" onClick={() => setAreas([...areas, { code: 'FRONT', name: 'Front', view: 'front', widthMm: 280, heightMm: 350, boxX: .3, boxY: .24, boxW: .4, boxH: .46, safeInsetMm: 5, minDpi: 150 }])}>+ Add area</button></div>
        <p className="tiny muted">Size in mm drives print validation; box values (0–1) position the area on the 500×560 mockup.</p>
        <div className="table-wrap"><table className="table"><thead><tr><th>Code</th><th>Name</th><th>View</th><th>W mm</th><th>H mm</th><th>Box X</th><th>Box Y</th><th>Box W</th><th>Box H</th><th>Safe mm</th><th>Min DPI</th><th></th></tr></thead>
          <tbody>{areas.map((a, i) => {
            const set = (patch: Partial<AreaCfg>) => setAreas(areas.map((x, j) => (j === i ? { ...x, ...patch } : x)));
            return (
              <tr key={i}>
                <td><input className="input" style={{ padding: '6px 8px' }} value={a.code} onChange={(e) => set({ code: e.target.value })} /></td>
                <td><input className="input" style={{ padding: '6px 8px' }} value={a.name} onChange={(e) => set({ name: e.target.value })} /></td>
                <td><select className="select" style={{ padding: '6px' }} value={a.view} onChange={(e) => set({ view: e.target.value })}><option>front</option><option>back</option></select></td>
                <td>{num(a.widthMm, (n) => set({ widthMm: n }))}</td><td>{num(a.heightMm, (n) => set({ heightMm: n }))}</td>
                <td>{num(a.boxX, (n) => set({ boxX: n }), .01)}</td><td>{num(a.boxY, (n) => set({ boxY: n }), .01)}</td>
                <td>{num(a.boxW, (n) => set({ boxW: n }), .01)}</td><td>{num(a.boxH, (n) => set({ boxH: n }), .01)}</td>
                <td>{num(a.safeInsetMm, (n) => set({ safeInsetMm: n }))}</td><td>{num(a.minDpi, (n) => set({ minDpi: n }))}</td>
                <td><button type="button" className="btn btn-ghost btn-sm" onClick={() => setAreas(areas.filter((_, j) => j !== i))}>✕</button></td>
              </tr>
            );
          })}</tbody></table></div>
      </div>

      <div className="card card-pad mt">
        <div className="row between"><h3 style={{ margin: 0 }}>Supported print methods & costs</h3>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setPms([...pms, { methodCode: methods[0]?.code ?? 'DTF', priority: pms.length + 1, pricePerArea: 150, photoSurcharge: 0, setupFee: 0, minQty: 1, maxQty: 10000, maxColors: null, supportsPhoto: true, supportsDarkGarments: true, leadTimeDays: 3, qualityScore: 4, active: true }])}>+ Add method</button></div>
        <p className="tiny muted">The recommendation engine filters by compatibility (dark fabric, photos, colours, quantity) then ranks by landed cost, quality and lead time.</p>
        <div className="table-wrap"><table className="table"><thead><tr><th>Method</th><th>Priority</th><th>₹/area</th><th>Photo +₹</th><th>Setup ₹</th><th>Min qty</th><th>Max colours</th><th>Photos</th><th>Dark fabric</th><th>Lead days</th><th>Quality</th><th>Active</th><th></th></tr></thead>
          <tbody>{pms.map((m, i) => {
            const set = (patch: Partial<MethodCfg>) => setPms(pms.map((x, j) => (j === i ? { ...x, ...patch } : x)));
            return (
              <tr key={i}>
                <td><select className="select" style={{ padding: 6 }} value={m.methodCode} onChange={(e) => set({ methodCode: e.target.value })}>{methods.map((x) => <option key={x.code} value={x.code}>{x.code}</option>)}</select></td>
                <td>{num(m.priority, (n) => set({ priority: n }))}</td><td>{num(m.pricePerArea, (n) => set({ pricePerArea: n }))}</td>
                <td>{num(m.photoSurcharge, (n) => set({ photoSurcharge: n }))}</td><td>{num(m.setupFee, (n) => set({ setupFee: n }))}</td>
                <td>{num(m.minQty, (n) => set({ minQty: n }))}</td>
                <td><input className="input" style={{ padding: '6px 8px', width: 70 }} type="number" placeholder="∞" value={m.maxColors ?? ''} onChange={(e) => set({ maxColors: e.target.value ? Number(e.target.value) : null })} /></td>
                <td><input type="checkbox" checked={m.supportsPhoto} onChange={(e) => set({ supportsPhoto: e.target.checked })} /></td>
                <td><input type="checkbox" checked={m.supportsDarkGarments} onChange={(e) => set({ supportsDarkGarments: e.target.checked })} /></td>
                <td>{num(m.leadTimeDays, (n) => set({ leadTimeDays: n }))}</td><td>{num(m.qualityScore, (n) => set({ qualityScore: n }))}</td>
                <td><input type="checkbox" checked={m.active} onChange={(e) => set({ active: e.target.checked })} /></td>
                <td><button type="button" className="btn btn-ghost btn-sm" onClick={() => setPms(pms.filter((_, j) => j !== i))}>✕</button></td>
              </tr>
            );
          })}</tbody></table></div>
      </div>

      {variants.length > 0 && (
        <details className="card card-pad mt"><summary><b>Variants / SKUs ({variants.length})</b></summary>
          <div className="table-wrap mt"><table className="table"><thead><tr><th>SKU</th><th>Options</th><th>Stock</th><th>Active</th></tr></thead>
            <tbody>{variants.map((v) => <tr key={v.id}><td className="tiny">{v.sku}</td><td className="small">{Object.values(v.options).join(' / ')}</td><td>{v.stock}</td><td>{v.active ? 'Yes' : 'No'}</td></tr>)}</tbody></table></div>
        </details>
      )}
    </form>
  );
}

// ------------------------------------------------------------------ categories + methods

interface MethodRow { id: string; code: string; name: string; customerLabel: string; description?: string; bestFor?: string; active: boolean }

export function CategoriesPage() {
  const toast = useToast();
  const [cats, setCats] = useState<Category[] | null>(null);
  const [methods, setMethods] = useState<MethodRow[]>([]);
  const [edit, setEdit] = useState<Partial<Category> | null>(null);
  const [editM, setEditM] = useState<Partial<MethodRow> | null>(null);
  const load = () => {
    api.get<Category[]>('/admin/categories').then(setCats);
    api.get<MethodRow[]>('/admin/print-methods').then(setMethods);
  };
  useEffect(load, []);
  const saveCat = async (e: FormEvent) => {
    e.preventDefault();
    try {
      if (edit?.id) await api.put(`/admin/categories/${edit.id}`, edit); else await api.post('/admin/categories', edit);
      toast('Category saved'); setEdit(null); load();
    } catch (ex) { toast(errorMessage(ex), 'error'); }
  };
  const saveMethod = async (e: FormEvent) => {
    e.preventDefault();
    try {
      if (editM?.id) await api.put(`/admin/print-methods/${editM.id}`, editM); else await api.post('/admin/print-methods', editM);
      toast('Print method saved'); setEditM(null); load();
    } catch (ex) { toast(errorMessage(ex), 'error'); }
  };
  if (!cats) return <Loading />;
  return (
    <>
      <div className="row between mb"><h1 style={{ margin: 0 }}>Categories</h1><button className="btn btn-dark btn-sm" onClick={() => setEdit({ name: '', slug: '', active: true, displayOrder: cats.length + 1, icon: 'box' })}>+ Add category</button></div>
      <div className="card table-wrap"><table className="table"><thead><tr><th>Order</th><th>Name</th><th>Slug</th><th>Products</th><th>Status</th><th></th></tr></thead>
        <tbody>{cats.map((c) => <tr key={c.id}><td>{c.displayOrder}</td><td><b>{c.name}</b><div className="tiny muted">{c.description}</div></td><td>{c.slug}</td><td>{c.productCount}</td>
          <td><Badge status={c.active ? 'ACTIVE' : 'ARCHIVED'} label={c.active ? 'Active' : 'Hidden'} /></td><td><button className="btn btn-outline btn-sm" onClick={() => setEdit(c)}>Edit</button></td></tr>)}</tbody></table></div>

      <div className="row between mb mt-lg"><h2 style={{ margin: 0 }}>Print methods</h2><button className="btn btn-dark btn-sm" onClick={() => setEditM({ code: '', name: '', customerLabel: '', active: true })}>+ Add method</button></div>
      <div className="card table-wrap"><table className="table"><thead><tr><th>Code</th><th>Technical name</th><th>Customer label</th><th>Best for</th><th>Status</th><th></th></tr></thead>
        <tbody>{methods.map((m) => <tr key={m.id}><td><b>{m.code}</b></td><td>{m.name}</td><td>{m.customerLabel}</td><td className="small">{m.bestFor}</td>
          <td><Badge status={m.active ? 'ACTIVE' : 'ARCHIVED'} label={m.active ? 'Active' : 'Inactive'} /></td><td><button className="btn btn-outline btn-sm" onClick={() => setEditM(m)}>Edit</button></td></tr>)}</tbody></table></div>

      {edit && <Modal title={edit.id ? 'Edit category' : 'Add category'} onClose={() => setEdit(null)}>
        <form className="stack" onSubmit={saveCat}>
          <div className="field"><label>Name</label><input className="input" required value={edit.name ?? ''} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></div>
          <div className="field"><label>Slug</label><input className="input" value={edit.slug ?? ''} onChange={(e) => setEdit({ ...edit, slug: e.target.value })} /></div>
          <div className="field"><label>Description</label><input className="input" value={edit.description ?? ''} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></div>
          <div className="grid grid-2" style={{ gap: 12 }}>
            <div className="field"><label>Icon</label><select className="select" value={edit.icon} onChange={(e) => setEdit({ ...edit, icon: e.target.value })}>{['shirt', 'mug', 'bag', 'megaphone', 'heart', 'notebook', 'box'].map((i) => <option key={i}>{i}</option>)}</select></div>
            <div className="field"><label>Display order</label><input className="input" type="number" value={edit.displayOrder ?? 0} onChange={(e) => setEdit({ ...edit, displayOrder: Number(e.target.value) })} /></div>
          </div>
          <label className="check"><input type="checkbox" checked={!!edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} /> Visible in storefront</label>
          <button className="btn btn-dark">Save</button>
        </form></Modal>}
      {editM && <Modal title={editM.id ? 'Edit print method' : 'Add print method'} onClose={() => setEditM(null)}>
        <form className="stack" onSubmit={saveMethod}>
          <div className="grid grid-2" style={{ gap: 12 }}>
            <div className="field"><label>Code</label><input className="input" required value={editM.code ?? ''} onChange={(e) => setEditM({ ...editM, code: e.target.value })} /></div>
            <div className="field"><label>Technical name</label><input className="input" required value={editM.name ?? ''} onChange={(e) => setEditM({ ...editM, name: e.target.value })} /></div>
          </div>
          <div className="field"><label>Customer-facing label</label><input className="input" required value={editM.customerLabel ?? ''} onChange={(e) => setEditM({ ...editM, customerLabel: e.target.value })} /></div>
          <div className="field"><label>Description</label><textarea className="textarea" value={editM.description ?? ''} onChange={(e) => setEditM({ ...editM, description: e.target.value })} /></div>
          <div className="field"><label>Best for</label><input className="input" value={editM.bestFor ?? ''} onChange={(e) => setEditM({ ...editM, bestFor: e.target.value })} /></div>
          <label className="check"><input type="checkbox" checked={!!editM.active} onChange={(e) => setEditM({ ...editM, active: e.target.checked })} /> Active</label>
          <button className="btn btn-dark">Save</button>
        </form></Modal>}
    </>
  );
}

// ------------------------------------------------------------------ pricing rules + promotions

interface Rules { id: string; ruleVersion: number; effectiveFrom: string; freeShippingThreshold: number; standardShippingFee: number; expressShippingFee: number;
  codFee: number; personalisationFee: number; freeElements: number; standardDeliveryDays: number; expressDeliveryDays: number;
  quantityBands: { minQty: number; discountPercent: number }[]; createdBy?: string }
interface Promo { id: string; code: string; description?: string; discountType: 'PERCENT' | 'FLAT'; value: number; minOrderValue?: number; maxDiscount?: number;
  startsAt?: string; endsAt?: string; usageLimit?: number; usedCount: number; active: boolean }

export function PricingPage() {
  const toast = useToast();
  const { has } = useAuth();
  const canEdit = has('ADMIN', 'CATALOGUE_MANAGER');
  const [data, setData] = useState<{ current: Rules; history: Rules[] } | null>(null);
  const [rules, setRules] = useState<Rules | null>(null);
  const [promos, setPromos] = useState<Promo[]>([]);
  const [edit, setEdit] = useState<Partial<Promo> | null>(null);
  const load = () => {
    api.get<{ current: Rules; history: Rules[] }>('/admin/pricing-rules').then((d) => { setData(d); setRules(d.current); });
    api.get<Promo[]>('/admin/promotions').then(setPromos);
  };
  useEffect(load, []);
  const publish = async (e: FormEvent) => {
    e.preventDefault();
    try { await api.post('/admin/pricing-rules', rules); toast('New pricing rules published'); load(); } catch (ex) { toast(errorMessage(ex), 'error'); }
  };
  const savePromo = async (e: FormEvent) => {
    e.preventDefault();
    try {
      if (edit?.id) await api.put(`/admin/promotions/${edit.id}`, edit); else await api.post('/admin/promotions', edit);
      toast('Promotion saved'); setEdit(null); load();
    } catch (ex) { toast(errorMessage(ex), 'error'); }
  };
  if (!data || !rules) return <Loading />;
  const n = (k: keyof Rules, label: string) => (
    <div className="field"><label>{label}</label><input className="input" type="number" disabled={!canEdit} value={rules[k] as number} onChange={(e) => setRules({ ...rules, [k]: Number(e.target.value) })} /></div>
  );
  return (
    <>
      <h1>Pricing & promotions</h1>
      <div className="grid" style={{ gridTemplateColumns: '2fr 1fr' }}>
        <form className="card card-pad stack" onSubmit={publish}>
          <div className="row between"><h3 style={{ margin: 0 }}>Global pricing rules</h3><span className="badge tone-info">Live: v{data.current.ruleVersion}</span></div>
          <p className="tiny muted">Publishing creates a new effective-dated rule version. Existing quotes and orders keep the version they were priced with.</p>
          <div className="grid grid-3" style={{ gap: 12 }}>
            {n('freeShippingThreshold', 'Free shipping above ₹')}{n('standardShippingFee', 'Standard shipping ₹')}{n('expressShippingFee', 'Express surcharge ₹')}
            {n('codFee', 'COD fee ₹')}{n('personalisationFee', 'Extra element fee ₹/pc')}{n('freeElements', 'Free design elements')}
            {n('standardDeliveryDays', 'Standard transit days')}{n('expressDeliveryDays', 'Express transit days')}
          </div>
          <div><b className="small">Quantity discount bands</b>
            {rules.quantityBands.map((b, i) => (
              <div key={i} className="row mt" style={{ marginTop: 8 }}>
                <span className="small">From</span><input className="input" style={{ width: 90 }} type="number" disabled={!canEdit} value={b.minQty} onChange={(e) => setRules({ ...rules, quantityBands: rules.quantityBands.map((x, j) => (j === i ? { ...x, minQty: Number(e.target.value) } : x)) })} />
                <span className="small">pcs →</span><input className="input" style={{ width: 90 }} type="number" disabled={!canEdit} value={b.discountPercent} onChange={(e) => setRules({ ...rules, quantityBands: rules.quantityBands.map((x, j) => (j === i ? { ...x, discountPercent: Number(e.target.value) } : x)) })} /><span className="small">% off</span>
                {canEdit && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRules({ ...rules, quantityBands: rules.quantityBands.filter((_, j) => j !== i) })}>✕</button>}
              </div>
            ))}
            {canEdit && <button type="button" className="btn btn-outline btn-sm mt" onClick={() => setRules({ ...rules, quantityBands: [...rules.quantityBands, { minQty: 200, discountPercent: 25 }] })}>+ Add band</button>}
          </div>
          {canEdit && <button className="btn btn-primary">Publish as v{data.history[0].ruleVersion + 1}</button>}
        </form>
        <div className="card card-pad">
          <h3>Rule history</h3>
          {data.history.map((h) => <div key={h.id} className="row between small" style={{ padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
            <span><b>v{h.ruleVersion}</b> · {date(h.effectiveFrom)}</span><span className="tiny muted">{h.createdBy}</span></div>)}
        </div>
      </div>

      <div className="row between mb mt-lg"><h2 style={{ margin: 0 }}>Promotions</h2>{canEdit && <button className="btn btn-dark btn-sm" onClick={() => setEdit({ code: '', discountType: 'PERCENT', value: 10, active: true })}>+ New promo</button>}</div>
      <div className="card table-wrap"><table className="table"><thead><tr><th>Code</th><th>Description</th><th>Discount</th><th>Min order</th><th>Used</th><th>Status</th><th></th></tr></thead>
        <tbody>{promos.map((p) => <tr key={p.id}><td><b>{p.code}</b></td><td className="small">{p.description}</td>
          <td>{p.discountType === 'PERCENT' ? `${p.value}%` : money(p.value)}{p.maxDiscount ? ` (max ${money(p.maxDiscount)})` : ''}</td>
          <td>{p.minOrderValue ? money(p.minOrderValue) : '—'}</td><td>{p.usedCount}{p.usageLimit ? ` / ${p.usageLimit}` : ''}</td>
          <td><Badge status={p.active ? 'ACTIVE' : 'ARCHIVED'} label={p.active ? 'Active' : 'Inactive'} /></td>
          <td>{canEdit && <button className="btn btn-outline btn-sm" onClick={() => setEdit(p)}>Edit</button>}</td></tr>)}</tbody></table></div>

      {edit && <Modal title={edit.id ? 'Edit promotion' : 'New promotion'} onClose={() => setEdit(null)}>
        <form className="stack" onSubmit={savePromo}>
          <div className="grid grid-2" style={{ gap: 12 }}>
            <div className="field"><label>Code</label><input className="input" required value={edit.code ?? ''} onChange={(e) => setEdit({ ...edit, code: e.target.value.toUpperCase() })} /></div>
            <div className="field"><label>Type</label><select className="select" value={edit.discountType} onChange={(e) => setEdit({ ...edit, discountType: e.target.value as Promo['discountType'] })}><option value="PERCENT">Percent</option><option value="FLAT">Flat ₹</option></select></div>
            <div className="field"><label>Value</label><input className="input" type="number" required value={edit.value ?? ''} onChange={(e) => setEdit({ ...edit, value: Number(e.target.value) })} /></div>
            <div className="field"><label>Max discount ₹</label><input className="input" type="number" value={edit.maxDiscount ?? ''} onChange={(e) => setEdit({ ...edit, maxDiscount: e.target.value ? Number(e.target.value) : undefined })} /></div>
            <div className="field"><label>Min order ₹</label><input className="input" type="number" value={edit.minOrderValue ?? ''} onChange={(e) => setEdit({ ...edit, minOrderValue: e.target.value ? Number(e.target.value) : undefined })} /></div>
            <div className="field"><label>Usage limit</label><input className="input" type="number" value={edit.usageLimit ?? ''} onChange={(e) => setEdit({ ...edit, usageLimit: e.target.value ? Number(e.target.value) : undefined })} /></div>
          </div>
          <div className="field"><label>Description</label><input className="input" value={edit.description ?? ''} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></div>
          <label className="check"><input type="checkbox" checked={!!edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} /> Active</label>
          <button className="btn btn-dark">Save promotion</button>
        </form></Modal>}
    </>
  );
}
