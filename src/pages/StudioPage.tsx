import Konva from 'konva';
import { ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Ellipse, Group, Image as KImage, Layer, Rect, Stage, Star, Text as KText, Transformer } from 'react-konva';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, errorMessage } from '../api/client';
import type { Asset, Cart, DesignView, PrintArea, ProductDetail, Quote, ValidationResult, VersionView } from '../api/types';
import { Icon } from '../components/Icons';
import { ErrorBox, Loading, PriceLines, QtyInput, Spinner } from '../components/ui';
import { useAuth, useCart, useToast } from '../context/AppContext';
import { debounce, money } from '../lib/format';
import { isDark, MOCKUP_H, MOCKUP_W, mockupUrl } from '../lib/mockups';
import {
  DesignDoc, El, emptyDoc, FONTS, measureText, newId, PALETTE, parse, serialize, TEMPLATES, withTextSize,
} from '../studio/designDoc';
import { defaultSelections, OptionPicker } from './ProductPage';

// ---------------------------------------------------------------- helpers

function useHtmlImage(src?: string) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    if (!src) { setImg(null); return; }
    const i = new window.Image();
    i.onload = () => setImg(i);
    i.onerror = () => setImg(null);
    i.src = src;
  }, [src]);
  return img;
}

type Tool = 'upload' | 'text' | 'templates' | 'shapes' | 'layers' | null;
const draftKey = (slug: string) => `sb_draft_${slug}`;

interface Draft { doc: DesignDoc; sel: Record<string, string>; qty: number; designId?: string; name?: string }

function geometry(area: PrintArea) {
  const k = (area.boxW * MOCKUP_W) / area.widthMm; // base px per mm
  const w = area.widthMm * k;
  const h = area.heightMm * k;
  const boxH = area.boxH * MOCKUP_H;
  const x = area.boxX * MOCKUP_W;
  const y = area.boxY * MOCKUP_H + (boxH - h) / 2;
  return { k, x, y, w, h };
}

// ---------------------------------------------------------------- element node

function ElementNode({ el, k, onSelect, onChange, draggable }: {
  el: El; k: number; draggable: boolean; onSelect: () => void; onChange: (patch: Partial<El>) => void;
}) {
  const img = useHtmlImage(el.type === 'image' ? el.src : undefined);
  const common = {
    id: el.id, name: 'design-el', x: el.x * k, y: el.y * k, rotation: el.rotation, draggable,
    onMouseDown: onSelect, onTap: onSelect,
    onDragEnd: (e: Konva.KonvaEventObject<DragEvent>) => onChange({ x: e.target.x() / k, y: e.target.y() / k }),
    onTransformEnd: (e: Konva.KonvaEventObject<Event>) => {
      const n = e.target;
      const sx = n.scaleX(), sy = n.scaleY();
      n.scaleX(1); n.scaleY(1);
      if (el.type === 'text') {
        const fontSize = Math.max(2, (el.fontSize ?? 10) * sy);
        const m = measureText({ ...el, fontSize });
        onChange({ x: n.x() / k, y: n.y() / k, rotation: n.rotation(), fontSize, ...m });
      } else {
        onChange({ x: n.x() / k, y: n.y() / k, rotation: n.rotation(), width: Math.max(2, el.width * sx), height: Math.max(2, el.height * sy) });
      }
    },
  };
  if (el.type === 'text') {
    return (
      <KText {...common} text={el.text} fontFamily={el.fontFamily} fontSize={(el.fontSize ?? 10) * k} fill={el.fill}
        fontStyle={el.fontStyle} align={el.align} lineHeight={1.1} letterSpacing={(el.letterSpacing ?? 0) * k}
        stroke={el.strokeWidth ? el.stroke : undefined} strokeWidth={(el.strokeWidth ?? 0) * k} fillAfterStrokeEnabled />
    );
  }
  if (el.type === 'image') {
    return img ? <KImage {...common} image={img} width={el.width * k} height={el.height * k} />
      : <Rect {...common} width={el.width * k} height={el.height * k} fill="#e2e8f0" />;
  }
  if (el.shape === 'circle') {
    return <Ellipse {...common} offsetX={-el.width * k / 2} offsetY={-el.height * k / 2} radiusX={el.width * k / 2} radiusY={el.height * k / 2} fill={el.fill} />;
  }
  if (el.shape === 'star') {
    return <Star {...common} offsetX={-el.width * k / 2} offsetY={-el.height * k / 2} numPoints={5} innerRadius={el.width * k / 4.4} outerRadius={el.width * k / 2} fill={el.fill} />;
  }
  return <Rect {...common} width={el.width * k} height={el.height * k} fill={el.fill} cornerRadius={2} />;
}

// ---------------------------------------------------------------- page

export default function StudioPage() {
  const { slug = '' } = useParams();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const { setCart } = useCart();

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [sel, setSel] = useState<Record<string, string>>({});
  const [qty, setQty] = useState(1);
  const [doc, setDoc] = useState<DesignDoc>(emptyDoc());
  const [past, setPast] = useState<DesignDoc[]>([]);
  const [future, setFuture] = useState<DesignDoc[]>([]);
  const [areaCode, setAreaCode] = useState<string>('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tool, setTool] = useState<Tool>('templates');
  const [designId, setDesignId] = useState<string | undefined>();
  const [name, setName] = useState('');
  const [methodCode, setMethodCode] = useState<string | undefined>();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteErr, setQuoteErr] = useState<string | null>(null);
  const [validation, setValidation] = useState<ValidationResult | null>(null);
  const [ackWarnings, setAckWarnings] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [scale, setScale] = useState(1);
  const wrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const trRef = useRef<Konva.Transformer>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [, forceFonts] = useState(0);

  // ---------- load product, draft or saved design
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const p = await api.get<ProductDetail>(`/products/${slug}`);
        if (cancelled) return;
        if (p.status !== 'ACTIVE' || !p.customisable || !p.printAreas.length) {
          setLoadErr(`${p.name} can't be customised online yet.`);
          return;
        }
        setProduct(p);
        setAreaCode(p.printAreas[0].code);
        const preset: Record<string, string | null> = {};
        p.options.forEach((o) => { preset[o.code] = params.get(o.code); });
        let s = defaultSelections(p, preset);
        let q = Math.max(p.minQty, Number(params.get('qty')) || p.minQty);
        let d = emptyDoc();
        let id: string | undefined;
        let nm = `My ${p.name}`;
        const designParam = params.get('design');
        if (designParam && user) {
          const dv = await api.get<DesignView>(`/designs/${designParam}`);
          d = parse(dv.canvasJson);
          id = dv.id;
          nm = dv.name;
          if (dv.selections && Object.keys(dv.selections).length) s = { ...s, ...dv.selections };
        } else {
          const raw = localStorage.getItem(draftKey(slug));
          if (raw) {
            const dr = JSON.parse(raw) as Draft;
            d = dr.doc ?? d; id = dr.designId; nm = dr.name ?? nm;
            if (!params.get('color')) s = { ...s, ...dr.sel };
            q = params.get('qty') ? q : dr.qty ?? q;
          }
        }
        // Signed URLs are short-lived: refresh image sources.
        if (user) {
          for (const a of Object.values(d.areas)) {
            for (const e of a.elements) {
              if (e.type === 'image' && e.assetId) {
                try { e.src = (await api.get<Asset>(`/assets/${e.assetId}`)).url; } catch { /* reported by validation */ }
              }
            }
          }
        }
        if (cancelled) return;
        setSel(s); setQty(q); setDoc(d); setDesignId(id); setName(nm);
      } catch (e) {
        setLoadErr(errorMessage(e));
      }
    })();
    document.fonts?.ready.then(() => forceFonts((n) => n + 1));
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, user?.id]);

  // ---------- persist draft
  useEffect(() => {
    if (!product) return;
    const d: Draft = { doc, sel, qty, designId, name };
    localStorage.setItem(draftKey(slug), JSON.stringify(d));
  }, [doc, sel, qty, designId, name, product, slug]);

  // ---------- responsive stage
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const s = Math.min((el.clientWidth - 40) / MOCKUP_W, (el.clientHeight - 40) / MOCKUP_H, 1.3);
      setScale(Math.max(0.45, s));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [product]);

  const area = product?.printAreas.find((a) => a.code === areaCode);
  const g = area ? geometry(area) : null;
  const elements = useMemo(() => doc.areas[areaCode]?.elements ?? [], [doc, areaCode]);
  const selected = elements.find((e) => e.id === selectedId) ?? null;
  const colorHex = product?.options.find((o) => o.code === 'color')?.values.find((v) => v.value === sel.color)?.hex ?? product?.defaultColor ?? '#FFFFFF';
  const ink = isDark(colorHex) ? '#FFFFFF' : '#111111';
  const mockupImg = useHtmlImage(product ? mockupUrl(product.mockupType, colorHex, area?.view ?? 'front') : undefined);
  const canvasJson = useMemo(() => serialize(doc), [doc]);

  // ---------- transformer binding
  useEffect(() => {
    const tr = trRef.current;
    const stage = stageRef.current;
    if (!tr || !stage) return;
    const node = selectedId ? stage.findOne(`#${selectedId}`) : null;
    tr.nodes(node && !exporting ? [node] : []);
    tr.getLayer()?.batchDraw();
  }, [selectedId, elements, exporting, areaCode]);

  // ---------- document mutations with undo history
  const commit = useCallback((next: DesignDoc) => {
    setPast((p) => [...p.slice(-49), doc]);
    setFuture([]);
    setDoc(next);
  }, [doc]);

  const setElements = useCallback((code: string, els: El[]) => {
    commit({ ...doc, areas: { ...doc.areas, [code]: { elements: els } } });
  }, [commit, doc]);

  const updateEl = useCallback((id: string, patch: Partial<El>) => {
    setElements(areaCode, elements.map((e) => {
      if (e.id !== id) return e;
      const n = { ...e, ...patch };
      const textChanged = n.type === 'text' && ['text', 'fontFamily', 'fontSize', 'fontStyle', 'letterSpacing'].some((k) => k in patch);
      return textChanged && !('width' in patch) ? withTextSize(n) : n;
    }));
  }, [areaCode, elements, setElements]);

  const addEl = (el: El) => {
    setElements(areaCode, [...elements, el]);
    setSelectedId(el.id);
  };
  const removeSelected = () => {
    if (!selectedId) return;
    setElements(areaCode, elements.filter((e) => e.id !== selectedId));
    setSelectedId(null);
  };
  const duplicate = () => {
    if (!selected) return;
    addEl({ ...selected, id: newId(), x: selected.x + 6, y: selected.y + 6 });
  };
  const move = (dir: 1 | -1) => {
    const i = elements.findIndex((e) => e.id === selectedId);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= elements.length) return;
    const arr = [...elements];
    [arr[i], arr[j]] = [arr[j], arr[i]];
    setElements(areaCode, arr);
  };
  const centerH = () => area && selected && updateEl(selected.id, { x: (area.widthMm - selected.width) / 2 });
  const undo = () => {
    if (!past.length) return;
    setFuture((f) => [doc, ...f]);
    setDoc(past[past.length - 1]);
    setPast((p) => p.slice(0, -1));
  };
  const redo = () => {
    if (!future.length) return;
    setPast((p) => [...p, doc]);
    setDoc(future[0]);
    setFuture((f) => f.slice(1));
  };

  // ---------- keyboard shortcuts
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
      if (!selected) return;
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeSelected(); }
      const step = e.shiftKey ? 5 : 1;
      const d: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      if (d[e.key]) { e.preventDefault(); updateEl(selected.id, { x: selected.x + d[e.key][0], y: selected.y + d[e.key][1] }); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  // ---------- live validation + dynamic quote (FR-DES-06, FR-PRICE-01)
  const runChecks = useMemo(() => debounce((productId: string, json: string, s: Record<string, string>, q: number, m?: string) => {
    api.post<ValidationResult>('/designs/validate', { productId, canvasJson: json }).then(setValidation).catch(() => {});
    api.post<Quote>('/quotes', { productId, selections: s, quantity: q, canvasJson: json, methodCode: m })
      .then((r) => { setQuote(r); setQuoteErr(null); })
      .catch((e) => { setQuote(null); setQuoteErr(errorMessage(e)); });
  }, 450), []);
  useEffect(() => {
    if (product && Object.keys(sel).length) runChecks(product.id, canvasJson, sel, qty, methodCode);
  }, [product, canvasJson, sel, qty, methodCode, runChecks]);
  useEffect(() => setAckWarnings(false), [canvasJson]);

  // ---------- tools
  const requireLogin = () => {
    toast('Please sign in to upload artwork and save designs — your design is kept as a draft.', 'info');
    nav(`/login?next=${encodeURIComponent(`/studio/${slug}`)}`);
  };

  const onUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !area) return;
    if (!user) return requireLogin();
    if (file.size > 10 * 1024 * 1024) { toast('Files must be 10 MB or smaller', 'error'); return; }
    setUploading(true);
    try {
      const a = await api.upload<Asset>('/assets', file);
      let ratio = a.width && a.height ? a.height / a.width : 1;
      if (!a.width) {
        const probe = await new Promise<HTMLImageElement>((res) => { const i = new window.Image(); i.onload = () => res(i); i.onerror = () => res(i); i.src = a.url; });
        if (probe.naturalWidth) ratio = probe.naturalHeight / probe.naturalWidth;
      }
      let w = area.widthMm * 0.7;
      let h = w * ratio;
      if (h > area.heightMm * 0.7) { h = area.heightMm * 0.7; w = h / ratio; }
      addEl({ id: newId(), type: 'image', assetId: a.id, src: a.url, mimeType: a.mimeType, pxWidth: a.width, pxHeight: a.height,
        x: (area.widthMm - w) / 2, y: (area.heightMm - h) / 3, width: w, height: h, rotation: 0 });
      toast('Artwork added');
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setUploading(false);
    }
  };

  const addText = () => {
    if (!area) return;
    const base: El = { id: newId(), type: 'text', text: 'Your text', fontFamily: 'Poppins', fontStyle: 'bold',
      fontSize: Math.max(6, Math.round(area.widthMm / 9)), fill: ink, align: 'center', x: 0, y: area.heightMm * 0.2, width: 0, height: 0, rotation: 0 };
    const m = withTextSize(base);
    addEl({ ...m, x: (area.widthMm - m.width) / 2 });
  };

  const addShape = (shape: 'rect' | 'circle' | 'star') => {
    if (!area) return;
    const s = Math.min(area.widthMm, area.heightMm) * 0.35;
    addEl({ id: newId(), type: 'shape', shape, fill: '#13C4A3', x: (area.widthMm - s) / 2, y: (area.heightMm - s) / 2,
      width: s, height: shape === 'rect' ? s * 0.6 : s, rotation: 0 });
  };

  const applyTemplate = (i: number) => {
    if (!area) return;
    let els = TEMPLATES[i].build(area.widthMm, area.heightMm, ink);
    const maxX = Math.max(...els.map((e) => e.x + e.width));
    const maxY = Math.max(...els.map((e) => e.y + e.height));
    const f = Math.min(1, (area.widthMm * 0.9) / maxX, (area.heightMm * 0.9) / maxY);
    if (f < 1) {
      els = els.map((e) => withTextSize({ ...e, x: e.x * f, y: e.y * f, width: e.width * f, height: e.height * f, fontSize: e.fontSize ? e.fontSize * f : undefined }));
    }
    const minX = Math.min(...els.map((e) => e.x)), w = Math.max(...els.map((e) => e.x + e.width)) - minX;
    const dx = (area.widthMm - w) / 2 - minX;
    els = els.map((e) => ({ ...e, x: e.x + dx }));
    setElements(areaCode, [...elements, ...els]);
    setSelectedId(null);
    toast(`Template “${TEMPLATES[i].name}” added — click any element to edit`, 'info');
  };

  // ---------- preview export (always labelled as a preview, not production artwork)
  const capturePreview = async (): Promise<string> => {
    const used = Object.keys(doc.areas).filter((c) => doc.areas[c].elements.length);
    const target = used.includes(areaCode) ? areaCode : used[0] ?? areaCode;
    const prevArea = areaCode;
    setSelectedId(null);
    setExporting(true);
    if (target !== areaCode) setAreaCode(target);
    await new Promise((r) => setTimeout(r, 250));
    const url = stageRef.current!.toDataURL({ pixelRatio: Math.min(1.2, 1 / scale), mimeType: 'image/png' });
    setExporting(false);
    if (target !== prevArea) setAreaCode(prevArea);
    return url;
  };

  const saveVersion = async (): Promise<VersionView> => {
    if (!product) throw new Error('No product');
    let id = designId;
    if (!id) {
      const d = await api.post<DesignView>('/designs', { productId: product.id, name });
      id = d.id;
      setDesignId(id);
    }
    const dataUrl = await capturePreview();
    const preview = await api.post<Asset>('/assets/preview', { dataUrl });
    return api.put<VersionView>(`/designs/${id}/versions`, { canvasJson, selections: sel, previewAssetId: preview.id, name });
  };

  const onSave = async () => {
    if (!user) return requireLogin();
    setBusy('save');
    try {
      const v = await saveVersion();
      toast(`Design saved (version ${v.versionNo})`);
    } catch (e) {
      toast(errorMessage(e), 'error');
    } finally {
      setBusy(null);
    }
  };

  const onAddToCart = async () => {
    if (!product) return;
    if (!user) return requireLogin();
    if (validation && !validation.printable) { toast(validation.errors[0]?.message ?? 'Please fix the design errors first', 'error'); return; }
    if (validation?.warnings.length && !ackWarnings) { toast('Please review and acknowledge the print warnings', 'error'); return; }
    setBusy('cart');
    try {
      const v = await saveVersion();
      if (!v.validation.printable) { setValidation(v.validation); throw new Error(v.validation.errors[0]?.message); }
      const q = await api.post<Quote>('/quotes', { productId: product.id, selections: sel, quantity: qty, designVersionId: v.id, methodCode });
      if (!q.printable) throw new Error(q.blockingReason ?? 'This design cannot be printed');
      const cart = await api.post<Cart>('/carts/items', { quoteId: q.id });
      setCart(cart);
      localStorage.removeItem(draftKey(slug));
      toast('Added to cart');
      nav('/cart');
    } catch (e) {
      toast(errorMessage(e), 'error');
    } finally {
      setBusy(null);
    }
  };

  // ---------------------------------------------------------------- render
  if (loadErr) return <div className="container page"><ErrorBox error={loadErr} /><Link to="/shop" className="btn btn-outline mt">Back to shop</Link></div>;
  if (!product || !area || !g) return <Loading />;

  const issuesHere = [...(validation?.errors ?? []), ...(validation?.warnings ?? [])];
  const totalEls = Object.values(doc.areas).reduce((n, a) => n + a.elements.length, 0);

  return (
    <div className="studio">
      {/* ------------ tool rail ------------ */}
      <nav className="studio-tools" aria-label="Design tools">
        <button className={`tool ${tool === 'upload' ? 'active' : ''}`} onClick={() => setTool(tool === 'upload' ? null : 'upload')}><Icon.upload /> Upload</button>
        <button className="tool" onClick={() => { addText(); setTool('text'); }}><Icon.text /> Text</button>
        <button className={`tool ${tool === 'templates' ? 'active' : ''}`} onClick={() => setTool(tool === 'templates' ? null : 'templates')}><Icon.template /> Templates</button>
        <button className={`tool ${tool === 'shapes' ? 'active' : ''}`} onClick={() => setTool(tool === 'shapes' ? null : 'shapes')}><Icon.shapes /> Shapes</button>
        <button className={`tool ${tool === 'layers' ? 'active' : ''}`} onClick={() => setTool(tool === 'layers' ? null : 'layers')}><Icon.layers /> Layers</button>
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/svg+xml" hidden onChange={onUpload} />
      </nav>

      {/* ------------ canvas ------------ */}
      <section className="studio-canvas">
        <div className="studio-bar">
          <input className="input" style={{ maxWidth: 240 }} value={name} onChange={(e) => setName(e.target.value)} aria-label="Design name" />
          <div className="area-tabs" role="tablist" aria-label="Print areas">
            {product.printAreas.map((a) => (
              <button key={a.code} role="tab" aria-selected={a.code === areaCode} className={`chip ${a.code === areaCode ? 'active' : ''}`}
                onClick={() => { setAreaCode(a.code); setSelectedId(null); }}>
                {a.name}{(doc.areas[a.code]?.elements.length ?? 0) > 0 && ' •'}
              </button>
            ))}
          </div>
          <div className="spacer" />
          <button className="icon-btn" onClick={undo} disabled={!past.length} title="Undo (Ctrl+Z)" aria-label="Undo"><Icon.undo size={17} /></button>
          <button className="icon-btn" onClick={redo} disabled={!future.length} title="Redo (Ctrl+Y)" aria-label="Redo"><Icon.redo size={17} /></button>
          {selected && (
            <>
              <button className="icon-btn" onClick={centerH} title="Center horizontally" aria-label="Center horizontally"><Icon.center size={17} /></button>
              <button className="icon-btn" onClick={() => move(1)} title="Bring forward" aria-label="Bring forward"><Icon.up size={17} /></button>
              <button className="icon-btn" onClick={() => move(-1)} title="Send backward" aria-label="Send backward"><Icon.down size={17} /></button>
              <button className="icon-btn" onClick={duplicate} title="Duplicate" aria-label="Duplicate"><Icon.copy size={17} /></button>
              <button className="icon-btn" onClick={removeSelected} title="Delete (Del)" aria-label="Delete"><Icon.trash size={17} /></button>
            </>
          )}
        </div>

        {tool && tool !== 'text' && (
          <div className="panel">
            <div className="row between mb"><h3 style={{ margin: 0 }}>{{ upload: 'Upload artwork', templates: 'Templates', shapes: 'Shapes', layers: 'Layers' }[tool]}</h3>
              <button className="icon-btn" onClick={() => setTool(null)} aria-label="Close panel"><Icon.x size={16} /></button></div>
            {tool === 'upload' && (
              <div className="stack">
                <button className="btn btn-primary btn-block" disabled={uploading} onClick={() => (user ? fileRef.current?.click() : requireLogin())}>
                  {uploading ? <Spinner /> : <><Icon.upload size={18} /> Choose image</>}
                </button>
                <p className="small muted" style={{ margin: 0 }}>PNG, JPG or SVG up to 10 MB. For sharp prints use at least {area.minDpi} DPI — about {Math.round((area.widthMm / 25.4) * area.minDpi)} px wide for a full-width {area.name.toLowerCase()} print.</p>
                <p className="tiny muted" style={{ margin: 0 }}>Only upload artwork you own or have rights to print.</p>
              </div>
            )}
            {tool === 'templates' && (
              <div className="grid grid-2" style={{ gap: 10 }}>
                {TEMPLATES.map((t, i) => (
                  <button key={t.name} className="tpl" onClick={() => applyTemplate(i)}>
                    <div style={{ fontFamily: 'Bebas Neue', fontSize: '1.1rem', color: '#0B2545' }}>{t.preview}</div>
                    <div className="tiny muted">{t.name}</div>
                  </button>
                ))}
              </div>
            )}
            {tool === 'shapes' && (
              <div className="row">
                <button className="tpl" style={{ flex: 1 }} onClick={() => addShape('rect')}>▬<div className="tiny">Bar</div></button>
                <button className="tpl" style={{ flex: 1 }} onClick={() => addShape('circle')}>●<div className="tiny">Circle</div></button>
                <button className="tpl" style={{ flex: 1 }} onClick={() => addShape('star')}>★<div className="tiny">Star</div></button>
              </div>
            )}
            {tool === 'layers' && (
              elements.length === 0 ? <p className="small muted">No elements on {area.name.toLowerCase()} yet.</p> : (
                <div className="stack" style={{ gap: 4 }}>
                  {[...elements].reverse().map((e) => (
                    <div key={e.id} className={`layer ${e.id === selectedId ? 'active' : ''}`} onClick={() => setSelectedId(e.id)}>
                      {e.type === 'text' ? <Icon.text size={16} /> : e.type === 'image' ? <Icon.upload size={16} /> : <Icon.shapes size={16} />}
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.type === 'text' ? e.text : e.type === 'image' ? 'Image' : e.shape}</span>
                    </div>
                  ))}
                </div>
              )
            )}
          </div>
        )}

        <div className="stage-wrap" ref={wrapRef} onMouseDown={(e) => e.target === e.currentTarget && setSelectedId(null)}>
          <div className="stage-box">
            <Stage ref={stageRef} width={MOCKUP_W * scale} height={MOCKUP_H * scale} scaleX={scale} scaleY={scale}
              onMouseDown={(e) => { if (e.target === e.target.getStage() || e.target.name() === 'bg') setSelectedId(null); }}>
              <Layer>
                <Rect name="bg" width={MOCKUP_W} height={MOCKUP_H} fill={exporting ? '#F1F5F9' : '#FFFFFF'} />
                {mockupImg && <KImage name="bg" image={mockupImg} width={MOCKUP_W} height={MOCKUP_H} />}
                {!exporting && (
                  <>
                    <Rect x={g.x} y={g.y} width={g.w} height={g.h} stroke="#13C4A3" strokeWidth={1.4} dash={[6, 4]} listening={false} />
                    <Rect x={g.x + area.safeInsetMm * g.k} y={g.y + area.safeInsetMm * g.k} width={g.w - 2 * area.safeInsetMm * g.k}
                      height={g.h - 2 * area.safeInsetMm * g.k} stroke="#13C4A3" opacity={0.35} strokeWidth={1} dash={[2, 3]} listening={false} />
                    <KText x={g.x} y={g.y - 16} text={`${area.name} · ${area.widthMm / 10}×${area.heightMm / 10} cm`} fontSize={11} fill="#0EA389" fontFamily="Inter" listening={false} />
                  </>
                )}
                <Group x={g.x} y={g.y} clipX={0} clipY={0} clipWidth={g.w} clipHeight={g.h}>
                  {elements.map((el) => (
                    <ElementNode key={el.id} el={el} k={g.k} draggable={!exporting} onSelect={() => setSelectedId(el.id)} onChange={(p) => updateEl(el.id, p)} />
                  ))}
                </Group>
                <Transformer ref={trRef} rotateEnabled keepRatio={selected?.type !== 'shape'} anchorSize={9} borderStroke="#13C4A3"
                  anchorStroke="#0B2545" anchorFill="#fff" rotationSnaps={[0, 90, 180, 270]}
                  enabledAnchors={selected?.type === 'shape' ? undefined : ['top-left', 'top-right', 'bottom-left', 'bottom-right']}
                  boundBoxFunc={(o, n) => (n.width < 8 || n.height < 8 ? o : n)} />
              </Layer>
            </Stage>
            {totalEls === 0 && (
              <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', pointerEvents: 'none' }}>
                <div className="card card-pad center" style={{ pointerEvents: 'auto', maxWidth: 300 }}>
                  <b>Start your design</b>
                  <p className="small muted">Upload a photo or logo, add text, or start from a template.</p>
                  <div className="row" style={{ justifyContent: 'center' }}>
                    <button className="btn btn-primary btn-sm" onClick={() => (user ? fileRef.current?.click() : requireLogin())}>Upload</button>
                    <button className="btn btn-outline btn-sm" onClick={addText}>Add text</button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="preview-note">Preview only — final print uses your original artwork</div>
      </section>

      {/* ------------ side panel ------------ */}
      <aside className="studio-side" aria-label="Product and price">
        <div>
          <Link to={`/product/${product.slug}`} className="small muted">← {product.categoryName}</Link>
          <h3>{product.name}</h3>
        </div>

        {selected && (
          <div className="card card-pad" style={{ padding: 14 }}>
            <div className="row between mb"><b>{selected.type === 'text' ? 'Text' : selected.type === 'image' ? 'Image' : 'Shape'}</b>
              <span className="tiny muted">{Math.round(selected.width)}×{Math.round(selected.height)} mm</span></div>
            {selected.type === 'text' && (
              <div className="stack">
                <textarea className="textarea" style={{ minHeight: 60 }} value={selected.text} maxLength={300} aria-label="Text content"
                  onChange={(e) => updateEl(selected.id, { text: e.target.value })} />
                <div className="props">
                  <select className="select" value={selected.fontFamily} onChange={(e) => updateEl(selected.id, { fontFamily: e.target.value })} aria-label="Font">
                    {FONTS.map((f) => <option key={f} value={f} style={{ fontFamily: f }}>{f}</option>)}
                  </select>
                  <input className="input" type="number" min={3} max={200} value={Math.round(selected.fontSize ?? 10)} aria-label="Font size (mm)"
                    onChange={(e) => updateEl(selected.id, { fontSize: Math.max(3, Number(e.target.value)) })} />
                </div>
                <div className="row">
                  {(['bold', 'italic'] as const).map((s) => {
                    const on = (selected.fontStyle ?? '').includes(s);
                    return <button key={s} className={`icon-btn ${on ? 'active' : ''}`} aria-pressed={on} onClick={() => {
                      const parts = new Set((selected.fontStyle ?? 'normal').split(' ').filter((x) => x !== 'normal'));
                      if (on) parts.delete(s); else parts.add(s);
                      updateEl(selected.id, { fontStyle: [...parts].sort().reverse().join(' ') || 'normal' });
                    }} style={{ fontWeight: s === 'bold' ? 800 : 400, fontStyle: s === 'italic' ? 'italic' : 'normal' }}>{s[0].toUpperCase()}</button>;
                  })}
                  {(['left', 'center', 'right'] as const).map((a) => (
                    <button key={a} className={`icon-btn ${selected.align === a ? 'active' : ''}`} onClick={() => updateEl(selected.id, { align: a })} aria-label={`Align ${a}`}>
                      <span className="tiny">{a[0].toUpperCase()}</span></button>
                  ))}
                </div>
                <div className="small muted">Colour</div>
                <div className="swatches">
                  {PALETTE.map((c) => <button key={c} className={`swatch ${selected.fill === c ? 'active' : ''}`} style={{ background: c, width: 26, height: 26 }}
                    onClick={() => updateEl(selected.id, { fill: c })} aria-label={`Colour ${c}`} />)}
                  <input type="color" value={selected.fill} onChange={(e) => updateEl(selected.id, { fill: e.target.value })} aria-label="Custom colour" style={{ width: 30, height: 30, border: 0, background: 'none' }} />
                </div>
                <label className="check"><input type="checkbox" checked={!!selected.strokeWidth} onChange={(e) =>
                  updateEl(selected.id, { strokeWidth: e.target.checked ? 0.8 : 0, stroke: selected.stroke ?? (ink === '#FFFFFF' ? '#111111' : '#FFFFFF') })} /> Outline</label>
              </div>
            )}
            {selected.type === 'shape' && (
              <div className="swatches">
                {PALETTE.map((c) => <button key={c} className={`swatch ${selected.fill === c ? 'active' : ''}`} style={{ background: c, width: 26, height: 26 }}
                  onClick={() => updateEl(selected.id, { fill: c })} aria-label={`Colour ${c}`} />)}
              </div>
            )}
            {selected.type === 'image' && selected.pxWidth && (
              <div className="small muted">Print resolution ≈ {Math.round(selected.pxWidth / (selected.width / 25.4))} DPI</div>
            )}
            <div className="field mt">
              <label htmlFor="rot">Rotation {Math.round(selected.rotation)}°</label>
              <input id="rot" type="range" min={-180} max={180} value={selected.rotation} onChange={(e) => updateEl(selected.id, { rotation: Number(e.target.value) })} />
            </div>
          </div>
        )}

        <div>
          {product.options.map((o) => <OptionPicker key={o.code} option={o} value={sel[o.code]} onChange={(v) => setSel({ ...sel, [o.code]: v })} />)}
          <div className="opt-group"><div className="opt-label"><span>Quantity</span></div><QtyInput value={qty} onChange={setQty} min={product.minQty} max={product.maxQty} /></div>
        </div>

        {validation && issuesHere.length > 0 && (
          <div className="stack" style={{ gap: 8 }}>
            {validation.errors.map((i, n) => <div key={`e${n}`} className="alert alert-error"><Icon.alert size={16} /><span>{i.message}</span></div>)}
            {validation.warnings.map((i, n) => <div key={`w${n}`} className="alert alert-warning"><Icon.info size={16} /><span>{i.message}</span></div>)}
            {validation.printable && validation.warnings.length > 0 && (
              <label className="check"><input type="checkbox" checked={ackWarnings} onChange={(e) => setAckWarnings(e.target.checked)} /> I've reviewed these warnings and want to continue</label>
            )}
          </div>
        )}
        {validation?.status === 'VALID' && <div className="alert alert-success"><Icon.check size={16} /> Print-ready — no issues found</div>}

        {quote && quote.methodOptions.length > 1 && (
          <div>
            <div className="opt-label"><span>Print finish</span><span className="tiny muted">optional</span></div>
            <div className="stack" style={{ gap: 6 }}>
              {quote.methodOptions.map((m) => (
                <label key={m.code} className={`pay-opt ${quote.printMethodCode === m.code ? 'active' : ''}`} style={{ padding: 10 }}>
                  <input type="radio" name="method" checked={quote.printMethodCode === m.code} onChange={() => setMethodCode(m.code)} />
                  <div style={{ flex: 1 }}>
                    <div className="row between"><b className="small">{m.label}</b><span className="small">{money(m.printPerUnit)}/pc</span></div>
                    <div className="tiny muted">{m.description}</div>
                  </div>
                </label>
              ))}
            </div>
          </div>
        )}
        {quote?.printMethodLabel && (
          <div className="reco"><Icon.sparkle size={20} /><div className="small"><b>{quote.printMethodLabel}</b><div>{quote.recommendationReason}</div></div></div>
        )}

        <div className="price-box">
          <ErrorBox error={quoteErr} />
          {quote ? (
            <>
              <div className="row between"><span className="small muted">{quote.estimate ? 'Estimated price' : 'Your price'}</span>
                <span className="small muted">{money(quote.unitPrice)} / pc</span></div>
              <div className="price-big">{money(quote.total)}</div>
              <div className="mt"><PriceLines lines={quote.lines} total={quote.total} note={quote.taxNote} /></div>
              {quote.freeShippingRemaining > 0 && <div className="tiny muted mt">Add {money(quote.freeShippingRemaining)} more for free shipping</div>}
              {!quote.printable && quote.blockingReason && <div className="alert alert-error mt">{quote.blockingReason}</div>}
            </>
          ) : !quoteErr && <div className="skeleton" style={{ height: 120 }} />}
        </div>

        <div className="stack">
          <button className="btn btn-primary btn-lg btn-block" disabled={!!busy || totalEls === 0} onClick={onAddToCart}>
            {busy === 'cart' ? <Spinner /> : <><Icon.cart size={18} /> Add to cart</>}
          </button>
          <button className="btn btn-outline btn-block" disabled={!!busy || totalEls === 0} onClick={onSave}>
            {busy === 'save' ? <Spinner /> : 'Save design'}
          </button>
          <p className="tiny muted center" style={{ margin: 0 }}>Tip: drag to move, corners to resize, <span className="kbd">Del</span> to remove, arrows to nudge.</p>
        </div>
      </aside>
    </div>
  );
}
