import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import type { Category, ProductSummary } from '../api/types';
import { categoryIcon, Icon } from '../components/Icons';
import { ProductCard } from '../components/ui';
import { mockupUrl } from '../lib/mockups';

export default function HomePage() {
  const [data, setData] = useState<{ featured: ProductSummary[]; categories: Category[] } | null>(null);
  useEffect(() => {
    api.get<{ featured: ProductSummary[]; categories: Category[] }>('/home').then(setData).catch(() => setData({ featured: [], categories: [] }));
  }, []);

  return (
    <>
      <section className="hero">
        <div className="container hero-inner">
          <div>
            <div className="eyebrow" style={{ color: '#5eead4' }}>Print-on-demand, made simple</div>
            <h1>Your idea. <em>Printed.</em><br />Delivered to your door.</h1>
            <p>Design custom T-shirts, hoodies, mugs and more in minutes. Upload a photo or add text — we pick the perfect print finish, show the price live, and deliver across India.</p>
            <div className="row wrap mt-lg">
              <Link to="/studio/classic-crew-neck-t-shirt" className="btn btn-primary btn-lg">Start designing <Icon.arrow size={18} /></Link>
              <Link to="/shop" className="btn btn-lg" style={{ background: 'rgba(255,255,255,.1)', color: '#fff' }}>Browse products</Link>
            </div>
            <div className="hero-stats">
              <div><b>₹299</b><span>Custom tees from</span></div>
              <div><b>3–5 days</b><span>Print & dispatch</span></div>
              <div><b>No minimum</b><span>Order just one</span></div>
            </div>
          </div>
          <div className="hero-visual" aria-hidden="true">
            <div className="blob" />
            <div className="hero-card">
              <div className="mock">
                <img src={mockupUrl('tshirt', '#141414')} alt="" />
                <div className="art">STAY<br />FIERCE<div style={{ fontFamily: 'Pacifico', fontSize: '1rem', color: '#13C4A3' }}>since 2026</div></div>
              </div>
              <div className="row between mt">
                <div><div className="small muted">Classic Crew · Black · L</div><b>₹474 + GST, print included</b></div>
                <span className="badge tone-success">Durable Transfer Print</span>
              </div>
            </div>
            <div className="floating" style={{ left: -10, top: 40 }}><Icon.sparkle size={16} /> Best print finish auto-selected</div>
            <div className="floating" style={{ right: -6, bottom: 60 }}><Icon.truck size={16} /> Free shipping over ₹999</div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div><div className="eyebrow">Shop by category</div><h2>Everything you can personalise</h2></div>
            <Link to="/shop" className="btn btn-outline">View all <Icon.arrow size={16} /></Link>
          </div>
          <div className="cat-grid">
            {(data?.categories ?? Array.from({ length: 7 })).map((c, i) => {
              if (!c) return <div key={i} className="skeleton" style={{ height: 150 }} />;
              const cat = c as Category;
              const Ic = categoryIcon(cat.icon);
              return (
                <Link key={cat.id} to={`/shop?category=${cat.slug}`} className="cat-card">
                  <div className="cat-icon"><Ic size={24} /></div>
                  <b>{cat.name}</b>
                  <span className="small muted">{cat.productCount} products</span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section" style={{ background: '#fff', borderBlock: '1px solid var(--line)' }}>
        <div className="container">
          <div className="section-head">
            <div><div className="eyebrow">Featured</div><h2>Bestsellers ready for your design</h2>
              <p className="muted">Starting with our custom T-shirt range — more product families launching soon.</p></div>
          </div>
          <div className="product-grid">
            {data ? data.featured.map((p) => <ProductCard key={p.id} p={p} />)
              : Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton" style={{ height: 340 }} />)}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="center mb"><div className="eyebrow">How it works</div><h2>From idea to doorstep in 4 steps</h2></div>
          <div className="steps mt-lg">
            <div className="step"><h3>Pick a product</h3><p className="muted small">Choose style, colour, size and fabric. Prices update instantly.</p></div>
            <div className="step"><h3>Design it</h3><p className="muted small">Upload artwork, add text or start from a template in our studio. Front, back or both.</p></div>
            <div className="step"><h3>Preview & order</h3><p className="muted small">See a realistic preview with print checks. We recommend the best print finish for you.</p></div>
            <div className="step"><h3>We print & ship</h3><p className="muted small">Printed by vetted partners, quality checked, packed and tracked to your door.</p></div>
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container grid grid-3">
          {[
            [Icon.palette, 'Powerful design studio', 'Move, scale, rotate and layer images and text with fonts, colours and outlines.'],
            [Icon.sparkle, 'Smart print selection', 'No jargon. We pick the right finish for your fabric, artwork and quantity.'],
            [Icon.tag, 'Live, transparent pricing', 'Itemised price with GST, shipping and bulk savings — before you checkout.'],
            [Icon.shield, 'Print-ready checks', 'Automatic checks for resolution and print boundaries so nothing gets cut off.'],
            [Icon.check, 'Quality guaranteed', 'Every item is inspected. Misprints are reprinted free of charge.'],
            [Icon.truck, 'Tracked delivery', 'Follow production and shipping in real time from your order page.'],
          ].map(([Ic, t, d]) => {
            const C = Ic as typeof Icon.check;
            return (
              <div key={t as string} className="feature card card-pad">
                <div className="ic"><C size={20} /></div>
                <div><h3>{t as string}</h3><p className="muted small" style={{ margin: 0 }}>{d as string}</p></div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="band">
            <div>
              <div className="eyebrow" style={{ color: '#5eead4' }}>Teams, events & brands</div>
              <h2>Ordering 10 or more? Save up to 20%.</h2>
              <p>Automatic bulk discounts from 10 pieces, with cost-effective screen printing for 20+ pieces of simple artwork. Perfect for college fests, corporate events and merch drops.</p>
              <div className="row wrap"><Link to="/studio/classic-crew-neck-t-shirt" className="btn btn-primary">Design team tees</Link>
                <span className="small">First order? Use <span className="promo-code">WELCOME10</span></span></div>
            </div>
            <div className="grid grid-2">
              {[['10+', '5% off'], ['25+', '10% off'], ['50+', '15% off'], ['100+', '20% off']].map(([q, d]) => (
                <div key={q} style={{ background: 'rgba(255,255,255,.06)', borderRadius: 14, padding: 18 }}>
                  <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#fff', fontFamily: 'Poppins' }}>{q}</div>
                  <div style={{ color: '#5eead4', fontWeight: 600 }}>{d}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
