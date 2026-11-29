import { FormEvent, ReactNode, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Navigate, useLocation, useNavigate } from 'react-router-dom';
import type { Role } from '../api/types';
import { useAuth, useCart } from '../context/AppContext';
import { Icon } from './Icons';
import { Loading } from './ui';

export const Logo = () => (
  <Link to="/" className="logo" aria-label="SharkBuz home">
    <svg width="34" height="34" viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#0B2545" />
      <path d="M10 42c8-2 14-10 18-24 3 9 9 16 18 18l8-4-4 10c-14 6-28 6-40 0z" fill="#13C4A3" />
      <circle cx="40" cy="34" r="2.4" fill="#0B2545" />
    </svg>
    Shark<span>Buz</span>
  </Link>
);

function UserMenu() {
  const { user, logout, isStaff } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const nav = useNavigate();
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  if (!user) return <Link to="/login" className="btn btn-outline btn-sm"><Icon.user size={16} /> Sign in</Link>;
  return (
    <div className="menu" ref={ref}>
      <button className="btn btn-ghost btn-sm" onClick={() => setOpen(!open)} aria-expanded={open}>
        <Icon.user size={18} /> {user.fullName.split(' ')[0]}
      </button>
      {open && (
        <div className="menu-pop" onClick={() => setOpen(false)}>
          <div className="small muted" style={{ padding: '6px 12px' }}>{user.email}</div>
          <Link to="/orders">My orders</Link>
          <Link to="/account">Account & addresses</Link>
          <Link to="/account/designs">Saved designs</Link>
          <Link to="/account/support">Help & support</Link>
          {isStaff && <Link to="/admin">Operations portal</Link>}
          <button onClick={() => { logout(); nav('/'); }}>Sign out</button>
        </div>
      )}
    </div>
  );
}

export function Header() {
  const { count } = useCart();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    nav(`/shop?q=${encodeURIComponent(q.trim())}`);
  };
  return (
    <>
      <div className="topbar">Free shipping on orders above ₹999 · Use <b>WELCOME10</b> for 10% off your first custom order</div>
      <header className="header">
        <div className="container header-inner">
          <Logo />
          <nav className="nav" aria-label="Main">
            <NavLink to="/shop?category=apparel">T-Shirts & Apparel</NavLink>
            <NavLink to="/shop" end>All products</NavLink>
            <NavLink to="/studio/classic-crew-neck-t-shirt">Design studio</NavLink>
            <NavLink to="/help">How it works</NavLink>
          </nav>
          <form className="search" onSubmit={submit} role="search">
            <Icon.search size={18} />
            <input className="input" placeholder="Search T-shirts, mugs, caps…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search products" />
          </form>
          <div className="header-actions">
            <UserMenu />
            <Link to="/cart" className="icon-btn cart-btn" aria-label={`Cart, ${count} items`}>
              <Icon.cart size={19} />
              {count > 0 && <span className="cart-count">{count}</span>}
            </Link>
          </div>
        </div>
      </header>
    </>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <div className="logo" style={{ color: '#fff' }}>Shark<span>Buz</span></div>
            <p className="mt small">Design it. We print it. Custom merchandise printed on demand by trusted partners and delivered across India.</p>
            <p className="tiny">Prices exclude GST unless stated. Personalised items are made to order.</p>
          </div>
          <div>
            <h4>Shop</h4>
            <Link to="/shop?category=apparel">Custom T-shirts</Link>
            <Link to="/shop?category=drinkware-accessories">Mugs & accessories</Link>
            <Link to="/shop?category=bags">Bags</Link>
            <Link to="/shop?category=events-marketing">Events & marketing</Link>
          </div>
          <div>
            <h4>Help</h4>
            <Link to="/help">How it works</Link>
            <Link to="/help#shipping">Shipping & delivery</Link>
            <Link to="/help#returns">Returns & reprints</Link>
            <Link to="/account/support">Contact support</Link>
          </div>
          <div>
            <h4>Company</h4>
            <Link to="/about">About SharkBuz</Link>
            <Link to="/help#bulk">Bulk & corporate orders</Link>
            <Link to="/help#privacy">Privacy policy</Link>
            <Link to="/help#terms">Terms of service</Link>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} SharkBuz. All rights reserved.</span>
          <span>Secure payments · UPI · Cards · Net banking · COD</span>
        </div>
      </div>
    </footer>
  );
}

export function Shell({ children, bare }: { children: ReactNode; bare?: boolean }) {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <>
      <Header />
      <main id="main">{children}</main>
      {!bare && <Footer />}
    </>
  );
}

export function RequireAuth({ children, roles }: { children: ReactNode; roles?: Role[] }) {
  const { user, ready, has } = useAuth();
  const loc = useLocation();
  if (!ready) return <Loading />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  if (roles && !has(...roles)) return <Navigate to="/" replace />;
  return <>{children}</>;
}
