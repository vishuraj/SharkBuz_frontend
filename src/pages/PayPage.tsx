import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, errorMessage } from '../api/client';
import { ErrorBox, Spinner } from '../components/ui';
import { money } from '../lib/format';

interface Session { providerRef: string; orderNumber: string; amount: number; currency: string; status: string; merchant: string; method?: string }

/**
 * Sandbox hosted-checkout page. In production this is the payment provider's own page; SharkBuz only
 * learns the outcome from the provider's signed webhook, never from this redirect.
 */
export default function PayPage() {
  const { ref = '' } = useParams();
  const nav = useNavigate();
  const [s, setS] = useState<Session | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get<Session>(`/payments/sandbox/${ref}`).then(setS).catch((e) => setErr(errorMessage(e)));
  }, [ref]);

  const complete = async (success: boolean) => {
    if (!s) return;
    setBusy(true);
    try {
      await api.post(`/payments/sandbox/${ref}/complete`, { success });
      nav(`/orders/${s.orderNumber}?payment=${success ? 'success' : 'failed'}`);
    } catch (e) {
      setErr(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#eef2f7', padding: 20 }}>
      <div className="card" style={{ width: 'min(420px, 100%)', overflow: 'hidden' }}>
        <div style={{ background: '#1e1b4b', color: '#fff', padding: '18px 22px' }}>
          <div className="row between"><b>SandboxPay</b><span className="badge tone-warning">TEST MODE</span></div>
          <div className="small" style={{ opacity: .8 }}>Secure checkout simulation</div>
        </div>
        <div className="card-pad stack">
          <ErrorBox error={err} />
          {!s ? !err && <div className="loading" style={{ padding: 30 }}><Spinner /></div> : (
            <>
              <div className="row between"><span className="muted">Merchant</span><b>{s.merchant}</b></div>
              <div className="row between"><span className="muted">Order</span><span>{s.orderNumber}</span></div>
              <div className="row between"><span className="muted">Method</span><span>{s.method}</span></div>
              <div className="row between"><span className="muted">Amount</span><span className="price-big" style={{ fontSize: '1.6rem' }}>{money(s.amount)}</span></div>
              {s.status === 'CAPTURED' ? (
                <button className="btn btn-dark btn-block" onClick={() => nav(`/orders/${s.orderNumber}`)}>Already paid · View order</button>
              ) : (
                <>
                  <div className="alert alert-info small">This is a sandbox payment gateway for testing. No real money is charged.</div>
                  <button className="btn btn-primary btn-lg btn-block" disabled={busy} onClick={() => complete(true)}>{busy ? <Spinner /> : `Pay ${money(s.amount)}`}</button>
                  <button className="btn btn-outline btn-block" disabled={busy} onClick={() => complete(false)}>Simulate a failed payment</button>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
