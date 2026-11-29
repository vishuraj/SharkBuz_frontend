const inrWhole = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const inrPaise = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** ₹474 for whole rupees, ₹576.70 when paise are present. */
export const money = (v?: number | string | null) => {
  if (v === undefined || v === null || v === '') return '—';
  const n = Number(v);
  return Number.isInteger(Math.round(n * 100) / 100) ? inrWhole.format(n) : inrPaise.format(n);
};

export const date = (v?: string) =>
  v ? new Date(v).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

export const dateTime = (v?: string) =>
  v ? new Date(v).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';

export const humanize = (s?: string) =>
  s ? s.toLowerCase().replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()) : '';

export const discountPct = (price: number, mrp?: number) =>
  mrp && mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;

export const STATUS_TONE: Record<string, 'neutral' | 'info' | 'success' | 'warning' | 'danger'> = {
  PENDING_PAYMENT: 'warning', PAYMENT_FAILED: 'danger', PAID: 'info', ACCEPTED: 'info', IN_PRODUCTION: 'info',
  READY_TO_SHIP: 'info', SHIPPED: 'info', DELIVERED: 'success', ON_HOLD: 'warning', CANCELLED: 'neutral',
  REFUND_PENDING: 'warning', REFUNDED: 'neutral', CAPTURED: 'success', COD_PENDING: 'warning', COD_COLLECTED: 'success',
  FAILED: 'danger', PENDING: 'warning', INITIATED: 'neutral', PARTIALLY_REFUNDED: 'warning',
  CREATED: 'neutral', SUBMITTED: 'info', ACKNOWLEDGED: 'info', QUEUED: 'info', PRINTING: 'info', QC_PENDING: 'warning',
  QC_PASSED: 'success', PACKED: 'success', DISPATCHED: 'success', REJECTED: 'danger', REPRINT_REQUIRED: 'warning',
  LABEL_CREATED: 'neutral', PICKUP_SCHEDULED: 'info', IN_TRANSIT: 'info', OUT_FOR_DELIVERY: 'info', EXCEPTION: 'danger',
  RTO: 'danger', LOST: 'danger', OPEN: 'warning', IN_PROGRESS: 'info', WAITING_ON_CUSTOMER: 'neutral', RESOLVED: 'success',
  CLOSED: 'neutral', ACTIVE: 'success', COMING_SOON: 'info', DRAFT: 'neutral', ARCHIVED: 'neutral', URGENT: 'danger',
  HIGH: 'warning', MEDIUM: 'info', LOW: 'neutral', VALID: 'success', WARNINGS: 'warning', INVALID: 'danger',
};

export const debounce = <A extends unknown[]>(fn: (...a: A) => void, ms: number) => {
  let t: ReturnType<typeof setTimeout> | undefined;
  return (...a: A) => {
    if (t) clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
};
