export type Role =
  | 'CUSTOMER' | 'ADMIN' | 'CATALOGUE_MANAGER' | 'ARTWORK_OPERATOR' | 'PRODUCTION_MANAGER' | 'PRINT_PARTNER'
  | 'QC_OPERATOR' | 'SUPPORT_AGENT' | 'FINANCE_OPERATOR' | 'SYSTEM_ADMIN';

export interface User {
  id: string; fullName: string; email: string; mobile?: string; roles: Role[]; marketingConsent: boolean;
  status: string; createdAt: string; lastLoginAt?: string;
}
export interface AuthResponse { token: string; expiresIn: number; user: User }

export interface Page<T> { content: T[]; page: number; size: number; totalElements: number; totalPages: number }

export interface Category {
  id: string; parentId?: string; name: string; slug: string; description?: string; icon?: string;
  displayOrder: number; active: boolean; productCount: number;
}

export interface ProductSummary {
  id: string; name: string; slug: string; categoryName: string; categorySlug: string; shortDescription?: string;
  productType: string; status: 'DRAFT' | 'ACTIVE' | 'COMING_SOON' | 'ARCHIVED'; basePrice: number; mrp?: number;
  featured: boolean; customisable: boolean; badge?: string; mockupType: string; defaultColor: string; colors: string[];
  leadTimeDays: number;
}

export interface OptionValue { value: string; label: string; priceDelta?: number; hex?: string; description?: string }
export interface ProductOption { code: string; name: string; displayType: 'SWATCH' | 'CHIPS' | 'SELECT'; variantDefining: boolean; values: OptionValue[] }
export interface Variant { id: string; sku: string; options: Record<string, string>; priceDelta: number; stock: number; active: boolean }
export interface PrintArea {
  id: string; code: string; name: string; view: 'front' | 'back'; widthMm: number; heightMm: number;
  boxX: number; boxY: number; boxW: number; boxH: number; safeInsetMm: number; minDpi: number;
}
export interface MethodView { code: string; label: string; description?: string; bestFor?: string }

export interface ProductDetail extends Omit<ProductSummary, 'colors' | 'categoryName' | 'categorySlug'> {
  categoryId: string; categoryName: string; categorySlug: string; description?: string; taxRate: number; hsnCode?: string;
  minQty: number; maxQty: number; highlights: string[]; options: ProductOption[]; variants: Variant[];
  printAreas: PrintArea[]; printMethods: MethodView[];
}

export interface QuoteLine { code: string; label: string; amount: number }
export interface MethodOption { code: string; label: string; description?: string; printPerUnit: number; leadTimeDays: number; qualityScore: number; recommended: boolean }
export interface ArtworkSummary { areasUsed: string[]; imageElements: number; textElements: number; hasPhoto: boolean; estimatedColors: number; coveragePercent: number }
export interface Quote {
  id: string; productId: string; productName: string; variantId: string; sku: string; selections: Record<string, string>;
  selectionLabels: Record<string, string>; quantity: number; currency: string; unitPrice: number; lines: QuoteLine[];
  subtotal: number; discount: number; tax: number; taxRate: number; shipping: number; total: number;
  freeShippingRemaining: number; promoCode?: string; promoMessage?: string; printable: boolean; blockingReason?: string;
  printMethodCode?: string; printMethodLabel?: string; recommendationReason?: string; methodOverridden: boolean;
  methodOptions: MethodOption[]; excludedMethods: { code: string; label: string; reason: string }[];
  artwork: ArtworkSummary; estimate: boolean; ruleVersion: number; deliveryDays: number; expiresAt: string; taxNote: string;
}

export interface Issue { area?: string; elementId?: string; code: string; message: string }
export interface ValidationResult { status: 'VALID' | 'WARNINGS' | 'INVALID'; printable: boolean; errors: Issue[]; warnings: Issue[]; summary: ArtworkSummary }

export interface Asset { id: string; url: string; mimeType: string; width?: number; height?: number; sizeBytes: number; assetType: string; originalName?: string }

export interface DesignView {
  id: string; name: string; productId: string; productName: string; productSlug: string; mockupType: string;
  currentVersionId?: string; versionNo?: number; canvasJson?: string; selections: Record<string, string>;
  validationStatus?: string; previewUrl?: string; updatedAt: string;
}
export interface VersionView { id: string; designId: string; versionNo: number; validationStatus: string; validation: ValidationResult; previewUrl?: string; createdAt: string }

export interface Totals {
  subtotal: number; discount: number; promoCode?: string; promoMessage?: string; tax: number; shipping: number;
  codFee: number; total: number; freeShippingRemaining: number; ruleVersion: number; deliveryDays: number;
}
export interface CartItem {
  id: string; productId: string; productName: string; productSlug: string; mockupType: string; sku: string;
  selections: Record<string, string>; selectionLabels: Record<string, string>; colorHex: string; designId?: string;
  designVersionId?: string; designVersionNo?: number; previewUrl?: string; quantity: number; unitPrice: number;
  lineTotal: number; taxRate: number; printMethodCode?: string; printMethodLabel?: string; quoteId: string; preferredMethod?: string;
}
export interface Cart { id: string; items: CartItem[]; itemCount: number; totals: Totals; currency: string }

export interface Address {
  id: string; name: string; phone: string; line1: string; line2?: string; city: string; state: string;
  postalCode: string; country: string; isDefault: boolean;
}

export interface CheckoutSummary {
  items: CartItem[]; totals: Totals; address?: Address; priceChanged: boolean;
  issues: { code: string; message: string; itemId?: string }[]; canPlaceOrder: boolean; expectedDeliveryDate: string;
  codAvailable: boolean; paymentMethods: string[];
}
export interface PlacedOrder { orderNumber: string; status: string; total: number; paymentMethod: string; paymentRequired: boolean }

export interface OrderSummary {
  id: string; orderNumber: string; status: string; paymentStatus: string; paymentMethod: string; total: number;
  itemCount: number; firstProduct?: string; previewUrl?: string; mockupType?: string; colorHex?: string;
  customerName?: string; customerEmail?: string; createdAt: string; expectedDeliveryDate?: string;
}
export interface OrderItem {
  id: string; productId: string; productName: string; mockupType: string; colorHex: string; sku: string;
  labels: Record<string, string>; designId?: string; designVersionId?: string; previewUrl?: string;
  printMethodCode?: string; printMethodLabel?: string; recommendationReason?: string; quantity: number;
  unitPrice: number; lineTotal: number; taxRate: number; productionStatus?: string; priceLines?: QuoteLine[];
}
export interface Tracking {
  provider: string; awb: string; service: string; status: string; expectedDelivery?: string; dispatchedAt?: string;
  deliveredAt?: string; events: { code: string; description: string; location: string; time: string }[];
}
export interface Job {
  id: string; orderItemId: string; productName: string; sku: string; quantity: number; status: string; methodCode?: string;
  partnerName?: string; externalJobRef?: string; superseded: boolean; reprintOf?: string; lastNote?: string;
  dueDate?: string; createdAt: string; next: string[];
}
export interface OrderDetail {
  id: string; orderNumber: string; status: string; paymentStatus: string; paymentMethod: string; customerName: string;
  customerEmail: string; address: Address; items: OrderItem[]; subtotal: number; discount: number; promoCode?: string;
  tax: number; shipping: number; codFee: number; total: number; refundedAmount: number; delivery: string;
  expectedDeliveryDate?: string; createdAt: string; paidAt?: string; cancelReason?: string; customerNote?: string;
  ruleVersion: number; timeline: { status: string; message: string; actor?: string; customerVisible: boolean; createdAt: string }[];
  tracking?: Tracking; canCancel: boolean; canPay: boolean; nextStatuses: string[]; jobs: Job[];
  payments: Record<string, string | number>[]; refunds: Record<string, string | number>[];
}

export interface Notification { id: string; templateCode: string; subject: string; body: string; createdAt: string; readAt?: string }

export interface SupportCase {
  id: string; caseNumber: string; subject: string; category: string; status: string; priority: string; orderNumber?: string;
  customerEmail?: string; assignedToEmail?: string; resolution?: string; systemGenerated: boolean; createdAt: string;
  updatedAt: string; messages: { authorName: string; staff: boolean; internal: boolean; body: string; createdAt: string }[];
}
