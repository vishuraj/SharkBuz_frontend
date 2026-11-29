import { ReactNode, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, errorMessage } from '../api/client';
import type { Cart, CartItem } from '../api/types';
import { Icon } from '../components/Icons';
import { Empty, Loading, QtyInput } from '../components/ui';
import { useAuth, useCart, useToast } from '../context/AppContext';
import { money } from '../lib/format';
import { mockupUrl } from '../lib/mockups';

export function ItemThumb({ item }: { item: { previewUrl?: string; mockupType: string; colorHex: string; productName: string } }) {
  return (
    <div className="thumb-lg">
      <img src={item.previewUrl ?? mockupUrl(item.mockupType, item.colorHex)} alt={`${item.productName} preview`} />
    </div>
  );
}

export function TotalsBox({ t, children }: { t: Cart['totals']; children?: ReactNode }) {
  return (
    <div className="lines">
      <div className="line"><span>Items</span><span>{money(t.subtotal)}</span></div>
      {t.discount > 0 && <div className="line neg"><span>Promo {t.promoCode}</span><span>−{money(t.discount)}</span></div>}
      <div className="line"><span>GST</span><span>{money(t.tax)}</span></div>
      <div className="line"><span>Shipping</span><span>{t.shipping > 0 ? money(t.shipping) : 'Free'}</span></div>
      {t.codFee > 0 && <div className="line"><span>Cash on delivery fee</span><span>{money(t.codFee)}</span></div>}
      <div className="line total"><span>Total</span><span>{money(t.total)}</span></div>
      {t.freeShippingRemaining > 0 && <div className="tiny muted">Add {money(t.freeShippingRemaining)} more for free shipping</div>}
      {children}
    </div>
  );
}

export default function CartPage() {
  const { user, ready } = useAuth();
  const { cart, setCart } = useCart();
  const toast = useToast();
  const nav = useNavigate();
  const [busy, setBusy] = useState<string | null>(null);

  if (!ready) return <Loading />;
  if (!user) {
    return <div className="container page"><Empty icon={<Icon.cart size={30} />} title="Sign in to view your cart"
      text="Your designs and cart are saved to your account." action={<Link to="/login?next=/cart" className="btn btn-primary">Sign in</Link>} /></div>;
  }
  if (!cart) return <Loading />;
  if (!cart.items.length) {
    return <div className="container page"><Empty icon={<Icon.cart size={30} />} title="Your cart is empty" text="Design something you'll love."
      action={<Link to="/studio/classic-crew-neck-t-shirt" className="btn btn-primary">Start designing</Link>} /></div>;
  }

  const update = async (item: CartItem, quantity: number) => {
    setBusy(item.id);
    try { setCart(await api.patch<Cart>(`/carts/items/${item.id}`, { quantity })); }
    catch (e) { toast(errorMessage(e), 'error'); }
    finally { setBusy(null); }
  };
  const remove = async (item: CartItem) => {
    setBusy(item.id);
    try { setCart(await api.del<Cart>(`/carts/items/${item.id}`)); toast('Removed from cart', 'info'); }
    catch (e) { toast(errorMessage(e), 'error'); }
    finally { setBusy(null); }
  };

  return (
    <div className="container page">
      <h1>Your cart</h1>
      <div className="two-col">
        <div className="card">
          {cart.items.map((i) => (
            <div key={i.id} className="cart-item" style={{ opacity: busy === i.id ? 0.6 : 1 }}>
              <ItemThumb item={i} />
              <div className="stack" style={{ gap: 6 }}>
                <Link to={`/product/${i.productSlug}`}><b>{i.productName}</b></Link>
                <span className="small muted">{Object.entries(i.selectionLabels).map(([k, v]) => `${k}: ${v}`).join(' · ')}</span>
                {i.printMethodLabel && <span className="small"><Icon.sparkle size={14} /> {i.printMethodLabel}</span>}
                {i.designVersionNo && <span className="tiny muted">Design version {i.designVersionNo} ·{' '}
                  <Link to={`/studio/${i.productSlug}?design=${i.designId}`} className="muted" style={{ textDecoration: 'underline' }}>Edit design</Link></span>}
                <div className="row mt" style={{ marginTop: 6 }}>
                  <QtyInput value={i.quantity} onChange={(q) => update(i, q)} />
                  <button className="btn btn-ghost btn-sm" onClick={() => remove(i)}><Icon.trash size={16} /> Remove</button>
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="price">{money(i.lineTotal)}</div>
                <div className="tiny muted">{money(i.unitPrice)} / pc + GST</div>
              </div>
            </div>
          ))}
        </div>
        <div className="card card-pad sticky">
          <h3>Order summary</h3>
          <TotalsBox t={cart.totals} />
          <button className="btn btn-primary btn-lg btn-block mt" onClick={() => nav('/checkout')}>Proceed to checkout</button>
          <p className="tiny muted mt center">Prices are re-verified at checkout. Promo codes can be applied on the next step.</p>
        </div>
      </div>
    </div>
  );
}
