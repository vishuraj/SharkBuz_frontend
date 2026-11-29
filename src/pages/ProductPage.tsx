import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, errorMessage } from '../api/client';
import type { ProductDetail, ProductOption, Quote } from '../api/types';
import { Icon } from '../components/Icons';
import { ErrorBox, Loading, PriceLines, QtyInput } from '../components/ui';
import { useToast } from '../context/AppContext';
import { debounce, discountPct, money } from '../lib/format';
import { mockupUrl } from '../lib/mockups';

export function OptionPicker({ option, value, onChange }: { option: ProductOption; value?: string; onChange: (v: string) => void }) {
  const selected = option.values.find((v) => v.value === value);
  if (option.displayType === 'SWATCH') {
    return (
      <div className="opt-group">
        <div className="opt-label"><span>{option.name}: <span className="muted">{selected?.label}</span></span></div>
        <div className="swatches" role="radiogroup" aria-label={option.name}>
          {option.values.map((v) => (
            <button key={v.value} type="button" role="radio" aria-checked={v.value === value} title={v.label} aria-label={v.label}
              className={`swatch ${v.value === value ? 'active' : ''}`} style={{ background: v.hex }} onClick={() => onChange(v.value)} />
          ))}
        </div>
      </div>
    );
  }
  if (option.displayType === 'SELECT') {
    return (
      <div className="opt-group">
        <div className="opt-label"><span>{option.name}</span></div>
        <select className="select" value={value} onChange={(e) => onChange(e.target.value)} aria-label={option.name}>
          {option.values.map((v) => (
            <option key={v.value} value={v.value}>{v.label}{v.priceDelta ? ` (+${money(v.priceDelta)})` : ''}</option>
          ))}
        </select>
        {selected?.description && <div className="tiny muted mt" style={{ marginTop: 6 }}>{selected.description}</div>}
      </div>
    );
  }
  return (
    <div className="opt-group">
      <div className="opt-label"><span>{option.name}</span></div>
      <div className="chips" role="radiogroup" aria-label={option.name}>
        {option.values.map((v) => (
          <button key={v.value} type="button" role="radio" aria-checked={v.value === value}
            className={`chip ${v.value === value ? 'active' : ''}`} onClick={() => onChange(v.value)}>
            {v.label}{v.priceDelta ? <small>+{money(v.priceDelta)}</small> : null}
          </button>
        ))}
      </div>
    </div>
  );
}

export const defaultSelections = (p: ProductDetail, preset?: Record<string, string | null>) =>
  Object.fromEntries(p.options.map((o) => {
    const want = preset?.[o.code];
    const v = o.values.find((x) => x.value === want) ?? o.values[Math.min(o.code === 'size' ? 2 : 0, o.values.length - 1)];
    return [o.code, v.value];
  }));

export default function ProductPage() {
  const { slug } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const [p, setP] = useState<ProductDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sel, setSel] = useState<Record<string, string>>({});
  const [qty, setQty] = useState(1);
  const [view, setView] = useState<'front' | 'back'>('front');
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteErr, setQuoteErr] = useState<string | null>(null);
  const [showLines, setShowLines] = useState(false);

  useEffect(() => {
    setP(null);
    api.get<ProductDetail>(`/products/${slug}`).then((d) => {
      setP(d);
      setSel(defaultSelections(d));
      setQty(d.minQty);
    }).catch((e) => setError(errorMessage(e)));
  }, [slug]);

  const fetchQuote = useMemo(() => debounce((productId: string, s: Record<string, string>, q: number) => {
    api.post<Quote>('/quotes', { productId, selections: s, quantity: q }).then((r) => { setQuote(r); setQuoteErr(null); })
      .catch((e) => { setQuote(null); setQuoteErr(errorMessage(e)); });
  }, 300), []);

  useEffect(() => {
    if (p && p.status === 'ACTIVE' && Object.keys(sel).length) fetchQuote(p.id, sel, qty);
  }, [p, sel, qty, fetchQuote]);

  if (error) return <div className="container page"><ErrorBox error={error} /></div>;
  if (!p) return <Loading />;

  const color = p.options.find((o) => o.code === 'color')?.values.find((v) => v.value === sel.color)?.hex ?? p.defaultColor;
  const soon = p.status === 'COMING_SOON';
  const hasBack = p.printAreas.some((a) => a.view === 'back');
  const off = discountPct(p.basePrice, p.mrp);
  const customise = () => {
    const qs = new URLSearchParams({ ...sel, qty: String(qty) });
    nav(`/studio/${p.slug}?${qs}`);
  };

  return (
    <div className="container">
      <div className="pdp">
        <div className="gallery">
          <nav className="breadcrumb" aria-label="Breadcrumb"><Link to="/shop">Shop</Link>/<Link to={`/shop?category=${p.categorySlug}`}>{p.categoryName}</Link>/<span>{p.name}</span></nav>
          <div className="gallery-main">
            {p.badge && <span className={`badge pcard-badge ${soon ? 'tone-info' : 'pill'}`}>{p.badge}</span>}
            <img src={mockupUrl(p.mockupType, color, view)} alt={`${p.name} ${view} view`} />
          </div>
          {hasBack && (
            <div className="gallery-thumbs">
              {(['front', 'back'] as const).map((v) => (
                <button key={v} className={`thumb ${view === v ? 'active' : ''}`} onClick={() => setView(v)} aria-label={`${v} view`}>
                  <img src={mockupUrl(p.mockupType, color, v)} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <span className="eyebrow">{p.categoryName}</span>
          <h1>{p.name}</h1>
          <p className="muted">{p.shortDescription}</p>
          <div className="row" style={{ alignItems: 'baseline' }}>
            <span className="price-big">{money(p.basePrice)}</span>
            {p.mrp && !soon && <span className="mrp">{money(p.mrp)}</span>}
            {off > 0 && !soon && <span className="off">{off}% off</span>}
          </div>
          <div className="tiny muted">Blank product price, excl. GST. Printing is priced by your design.</div>

          {soon ? (
            <div className="card card-pad mt-lg">
              <h3>Launching soon</h3>
              <p className="muted">We're finalising print specifications with our partners for this product family. Custom T-shirts are available today.</p>
              <div className="row wrap">
                <button className="btn btn-dark" onClick={() => toast("Thanks! We'll let you know when it launches.", 'info')}><Icon.bell size={18} /> Notify me</button>
                <Link to="/shop?category=apparel" className="btn btn-outline">Shop T-shirts</Link>
              </div>
            </div>
          ) : (
            <>
              {p.options.map((o) => (
                <OptionPicker key={o.code} option={o} value={sel[o.code]} onChange={(v) => setSel({ ...sel, [o.code]: v })} />
              ))}
              <div className="opt-group">
                <div className="opt-label"><span>Quantity</span><span className="small muted">Bulk savings from 10 pcs</span></div>
                <QtyInput value={qty} onChange={setQty} min={p.minQty} max={p.maxQty} />
              </div>

              <div className="price-box">
                {quoteErr && <ErrorBox error={quoteErr} />}
                {quote ? (
                  <>
                    <div className="row between">
                      <div>
                        <div className="small muted">Estimated with a one-side print</div>
                        <div className="price-big">{money(quote.total)}</div>
                        <div className="tiny muted">{money(quote.unitPrice)} per piece · incl. GST & shipping</div>
                      </div>
                      <button className="btn btn-ghost btn-sm" onClick={() => setShowLines(!showLines)}>{showLines ? 'Hide' : 'Price'} breakdown</button>
                    </div>
                    {showLines && <div className="mt"><PriceLines lines={quote.lines} total={quote.total} note={quote.taxNote} /></div>}
                    {quote.printMethodLabel && (
                      <div className="reco mt"><Icon.sparkle size={20} /><div><b>{quote.printMethodLabel}</b><div className="small">{quote.recommendationReason}</div></div></div>
                    )}
                  </>
                ) : !quoteErr && <div className="skeleton" style={{ height: 80 }} />}
              </div>

              <div className="row wrap mt">
                <button className="btn btn-primary btn-lg" style={{ flex: 1 }} onClick={customise}><Icon.palette size={20} /> Customise this product</button>
              </div>
              <div className="trust">
                <div><Icon.truck size={18} /> Ships in {p.leadTimeDays}–{p.leadTimeDays + 2} days</div>
                <div><Icon.shield size={18} /> Free reprint on misprints</div>
                <div><Icon.lock size={18} /> Secure payments</div>
              </div>
            </>
          )}

          <hr className="sep" />
          <h3>About this product</h3>
          <p>{p.description}</p>
          {p.highlights.length > 0 && <ul className="stack" style={{ paddingLeft: 18, gap: 4 }}>{p.highlights.map((h) => <li key={h}>{h}</li>)}</ul>}
          {p.printMethods.length > 0 && (
            <>
              <h3 className="mt">Available print finishes</h3>
              <div className="grid grid-2">
                {p.printMethods.map((m) => (
                  <div key={m.code} className="card card-pad" style={{ padding: 14 }}>
                    <b>{m.label}</b>
                    <div className="small muted">{m.bestFor}</div>
                  </div>
                ))}
              </div>
              <p className="tiny muted mt">You don't need to choose — we recommend the best finish for your design, colour and quantity.</p>
            </>
          )}
          {p.printAreas.length > 0 && (
            <p className="small muted">Print areas: {p.printAreas.map((a) => `${a.name} (${a.widthMm / 10}×${a.heightMm / 10} cm)`).join(' · ')}</p>
          )}
        </div>
      </div>
    </div>
  );
}
