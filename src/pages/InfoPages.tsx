import { Link } from 'react-router-dom';
import { Icon } from '../components/Icons';

export function HelpPage() {
  return (
    <div className="container page" style={{ maxWidth: 900 }}>
      <div className="eyebrow">Help centre</div>
      <h1>How SharkBuz works</h1>
      <p className="muted">Everything you need to know about designing, ordering and receiving your custom merchandise.</p>

      <div className="steps mt-lg">
        <div className="step"><h3>Choose</h3><p className="small muted">Pick a product, colour, size and fabric.</p></div>
        <div className="step"><h3>Design</h3><p className="small muted">Upload artwork or add text in the design studio.</p></div>
        <div className="step"><h3>Check & pay</h3><p className="small muted">Review print checks, the itemised price and pay securely.</p></div>
        <div className="step"><h3>Receive</h3><p className="small muted">We print, quality-check, pack and ship with tracking.</p></div>
      </div>

      {[
        ['print', 'Which print finish will I get?', 'We automatically recommend the best finish based on your product, fabric colour, artwork and quantity — for example a vivid full-colour print for photos on light fabric, a durable transfer for dark colours, or screen printing for larger runs. Where more than one option suits your design, you can choose in the studio.'],
        ['quality', 'How do you make sure my print looks good?', 'The studio checks every design for image resolution and print boundaries before you order. Blocking issues must be fixed; warnings (like slightly low resolution) need your confirmation. After printing, every item is inspected — misprints are reprinted free.'],
        ['shipping', 'Shipping & delivery', 'Standard shipping is ₹79, free above ₹999. Express is available for ₹99 extra. Printing takes 2–5 working days depending on the product and finish; you\'ll see an estimated delivery date at checkout and can track your order from production to doorstep.'],
        ['returns', 'Cancellations, returns & reprints', 'As every item is made just for you, orders can be cancelled for a full refund only before printing starts. If your item arrives damaged, misprinted or incorrect, contact us within 7 days of delivery with photos and we\'ll reprint or refund it.'],
        ['bulk', 'Bulk & corporate orders', 'Bulk savings apply automatically: 5% off from 10 pieces, 10% from 25, 15% from 50 and 20% from 100. For orders above 500 pieces, custom packaging or invoicing needs, raise a support request with the “Bulk / corporate order” topic.'],
        ['privacy', 'Privacy policy', 'We collect only what we need to process your order (name, contact, address) and never store card details — payments are handled by our payment partner. Your artwork is stored privately and shared only with the print partner producing your order. You can ask us to delete your account data at any time.'],
        ['terms', 'Terms of service', 'By uploading artwork you confirm you own it or have permission to print it. We may decline designs that infringe intellectual property or are unlawful or offensive. Prices exclude GST, which is shown separately at checkout.'],
      ].map(([id, q, a]) => (
        <section key={id} id={id} className="card card-pad mt">
          <h3>{q}</h3>
          <p className="muted" style={{ margin: 0 }}>{a}</p>
        </section>
      ))}

      <div className="band mt-lg">
        <div><h2>Still have questions?</h2><p>Our support team replies within 24 hours.</p></div>
        <div><Link to="/account/support" className="btn btn-primary btn-lg"><Icon.headset size={18} /> Contact support</Link></div>
      </div>
    </div>
  );
}

export function AboutPage() {
  return (
    <div className="container page" style={{ maxWidth: 900 }}>
      <div className="eyebrow">About us</div>
      <h1>Merch without the machinery.</h1>
      <p>SharkBuz makes it effortless for anyone — individuals, teams, creators and businesses — to turn an idea into a high-quality printed product. You design; our network of vetted print-on-demand partners produces each item after you order, so there's no inventory, no minimums and no waste.</p>
      <p>We're launching with custom T-shirts and apparel, and growing into drinkware, caps, bags, event and marketing prints, wedding stationery, office supplies and packaging.</p>
      <div className="grid grid-3 mt-lg">
        <div className="card card-pad"><Icon.sparkle /><h3 className="mt">Simple</h3><p className="small muted">No print jargon — we choose the right technique for you.</p></div>
        <div className="card card-pad"><Icon.shield /><h3 className="mt">Reliable</h3><p className="small muted">Quality-checked, tracked and backed by free reprints.</p></div>
        <div className="card card-pad"><Icon.heart /><h3 className="mt">Responsible</h3><p className="small muted">Made to order means less overproduction and waste.</p></div>
      </div>
    </div>
  );
}
