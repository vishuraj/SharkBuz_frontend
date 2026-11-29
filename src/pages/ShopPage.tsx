import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import type { Category, Page, ProductSummary } from '../api/types';
import { Empty, Pager, ProductCard } from '../components/ui';

export default function ShopPage() {
  const [params, setParams] = useSearchParams();
  const [cats, setCats] = useState<Category[]>([]);
  const [result, setResult] = useState<Page<ProductSummary> | null>(null);
  const category = params.get('category') ?? '';
  const q = params.get('q') ?? '';
  const sort = params.get('sort') ?? '';
  const onlyCustom = params.get('available') === '1';
  const page = Number(params.get('page') ?? 0);

  useEffect(() => {
    api.get<Category[]>('/categories').then(setCats).catch(() => {});
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    const qs = new URLSearchParams({ page: String(page), size: '24' });
    if (category) qs.set('category', category);
    if (q) qs.set('q', q);
    if (sort) qs.set('sort', sort);
    setResult(null);
    api.get<Page<ProductSummary>>(`/products?${qs}`, ctrl.signal)
      .then((r) => setResult(onlyCustom ? { ...r, content: r.content.filter((p) => p.status === 'ACTIVE') } : r))
      .catch(() => {});
    return () => ctrl.abort();
  }, [category, q, sort, page, onlyCustom]);

  const set = (k: string, v: string) => {
    const n = new URLSearchParams(params);
    if (v) n.set(k, v); else n.delete(k);
    if (k !== 'page') n.delete('page');
    setParams(n);
  };
  const current = cats.find((c) => c.slug === category);

  return (
    <div className="container shop">
      <aside className="filters" aria-label="Filters">
        <h4>Categories</h4>
        <div className={`filter-link ${!category ? 'active' : ''}`} onClick={() => set('category', '')}>All products</div>
        {cats.map((c) => (
          <div key={c.id} className={`filter-link ${category === c.slug ? 'active' : ''}`} onClick={() => set('category', c.slug)}>
            <span>{c.name}</span><span className="small" style={{ opacity: .7 }}>{c.productCount}</span>
          </div>
        ))}
        <h4>Availability</h4>
        <label className="check"><input type="checkbox" checked={onlyCustom} onChange={(e) => set('available', e.target.checked ? '1' : '')} /> Available to order now</label>
      </aside>
      <section>
        <div className="row between wrap mb">
          <div>
            <h1 style={{ marginBottom: 4 }}>{q ? `Results for “${q}”` : current?.name ?? 'All products'}</h1>
            <p className="muted" style={{ margin: 0 }}>{current?.description ?? 'Custom-printed merchandise, made to order just for you.'}</p>
          </div>
          <select className="select" style={{ width: 200 }} value={sort} onChange={(e) => set('sort', e.target.value)} aria-label="Sort products">
            <option value="">Recommended</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
            <option value="newest">Newest</option>
            <option value="name">Name</option>
          </select>
        </div>
        {!result ? (
          <div className="product-grid">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="skeleton" style={{ height: 340 }} />)}</div>
        ) : result.content.length === 0 ? (
          <Empty title="No products found" text="Try a different search or category." />
        ) : (
          <>
            <div className="product-grid">{result.content.map((p) => <ProductCard key={p.id} p={p} />)}</div>
            <Pager page={result.page} totalPages={result.totalPages} onPage={(p) => set('page', String(p))} />
          </>
        )}
      </section>
    </div>
  );
}
