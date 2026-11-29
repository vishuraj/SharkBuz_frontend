import { ReactNode, useEffect } from 'react';
import { Link } from 'react-router-dom';
import type { ProductSummary } from '../api/types';
import { discountPct, humanize, money, STATUS_TONE } from '../lib/format';
import { mockupUrl } from '../lib/mockups';
import { Icon } from './Icons';

export const Spinner = () => <div className="spinner" aria-label="Loading" />;
export const Loading = () => (
  <div className="loading"><Spinner /></div>
);

export const Badge = ({ status, label }: { status: string; label?: string }) => (
  <span className={`badge tone-${STATUS_TONE[status] ?? 'neutral'}`}>{label ?? humanize(status)}</span>
);

export const Empty = ({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) => (
  <div className="empty">
    <div className="ic">{icon ?? <Icon.box size={30} />}</div>
    <h3>{title}</h3>
    {text && <p className="muted">{text}</p>}
    {action}
  </div>
);

export const ErrorBox = ({ error }: { error?: string | null }) =>
  error ? <div className="alert alert-error" role="alert"><Icon.alert size={18} /><span>{error}</span></div> : null;

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} style={wide ? { width: 'min(980px, 100%)' } : undefined}>
        <div className="modal-head">
          <h3 style={{ margin: 0 }}>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><Icon.x size={18} /></button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function ProductCard({ p }: { p: ProductSummary }) {
  const off = discountPct(p.basePrice, p.mrp);
  const soon = p.status === 'COMING_SOON';
  return (
    <Link to={`/product/${p.slug}`} className="pcard">
      <div className="pcard-media">
        {p.badge && <span className={`badge pcard-badge ${soon ? 'tone-info' : 'pill'}`}>{p.badge}</span>}
        <img src={mockupUrl(p.mockupType, p.defaultColor)} alt={p.name} loading="lazy" />
      </div>
      <div className="pcard-body">
        <span className="tiny muted">{p.categoryName}</span>
        <span className="pcard-title">{p.name}</span>
        <div>
          <span className="price">{soon ? 'From ' : ''}{money(p.basePrice)}</span>
          {p.mrp && !soon && <span className="mrp">{money(p.mrp)}</span>}
          {off > 0 && !soon && <span className="off">{off}% off</span>}
        </div>
        {p.colors.length > 1 && (
          <div className="row between">
            <div className="dots">{p.colors.slice(0, 6).map((c) => <span key={c} className="dot" style={{ background: c }} />)}</div>
            {p.colors.length > 6 && <span className="tiny muted">+{p.colors.length - 6}</span>}
          </div>
        )}
        {soon && <span className="tiny muted">Launching soon</span>}
      </div>
    </Link>
  );
}

export function QtyInput({ value, onChange, min = 1, max = 500 }: { value: number; onChange: (n: number) => void; min?: number; max?: number }) {
  const set = (n: number) => onChange(Math.max(min, Math.min(max, Number.isFinite(n) ? n : min)));
  return (
    <div className="qty">
      <button type="button" onClick={() => set(value - 1)} aria-label="Decrease quantity">−</button>
      <input value={value} inputMode="numeric" aria-label="Quantity" onChange={(e) => set(parseInt(e.target.value || '0', 10))} />
      <button type="button" onClick={() => set(value + 1)} aria-label="Increase quantity">+</button>
    </div>
  );
}

export function PriceLines({ lines, total, note }: { lines: { code: string; label: string; amount: number }[]; total: number; note?: string }) {
  return (
    <div className="lines">
      {lines.map((l, i) => (
        <div key={i} className={`line ${l.amount < 0 ? 'neg' : ''}`}>
          <span>{l.label}</span><span>{l.amount < 0 ? '−' + money(-l.amount) : money(l.amount)}</span>
        </div>
      ))}
      <div className="line total"><span>Total</span><span>{money(total)}</span></div>
      {note && <span className="tiny muted">{note}</span>}
    </div>
  );
}

export function Pager({ page, totalPages, onPage }: { page: number; totalPages: number; onPage: (p: number) => void }) {
  if (totalPages <= 1) return null;
  return (
    <div className="row" style={{ justifyContent: 'center', marginTop: 18 }}>
      <button className="btn btn-outline btn-sm" disabled={page === 0} onClick={() => onPage(page - 1)}>Previous</button>
      <span className="small muted">Page {page + 1} of {totalPages}</span>
      <button className="btn btn-outline btn-sm" disabled={page + 1 >= totalPages} onClick={() => onPage(page + 1)}>Next</button>
    </div>
  );
}
