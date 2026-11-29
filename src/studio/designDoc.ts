// Design document model shared with the backend validator.
// All geometry is in millimetres relative to the print area's top-left corner.
import Konva from 'konva';

export type ElType = 'text' | 'image' | 'shape';

export interface El {
  id: string;
  type: ElType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  // text
  text?: string;
  fontFamily?: string;
  fontSize?: number;
  fontStyle?: string; // 'normal' | 'bold' | 'italic' | 'italic bold'
  align?: 'left' | 'center' | 'right';
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  letterSpacing?: number;
  // image
  assetId?: string;
  src?: string; // signed URL - display only, stripped before saving
  mimeType?: string;
  pxWidth?: number;
  pxHeight?: number;
  // shape
  shape?: 'rect' | 'circle' | 'star';
}

export interface AreaDoc { elements: El[] }
export interface DesignDoc { version: 1; areas: Record<string, AreaDoc> }

export const emptyDoc = (): DesignDoc => ({ version: 1, areas: {} });

export const FONTS = ['Poppins', 'Inter', 'Bebas Neue', 'Pacifico', 'Playfair Display', 'Roboto Mono'];
export const PALETTE = ['#111111', '#FFFFFF', '#0B2545', '#13C4A3', '#FF6B4A', '#C8102E', '#E1AD01', '#2756C8', '#1E5631', '#B9A6D9', '#6B1E2C', '#9CA3AF'];

export const newId = () => Math.random().toString(36).slice(2, 10);

/** Measures a text element in mm using Konva's text metrics. */
export function measureText(el: El): { width: number; height: number } {
  const t = new Konva.Text({
    text: el.text || ' ', fontFamily: el.fontFamily, fontSize: el.fontSize ?? 10, fontStyle: el.fontStyle ?? 'normal',
    letterSpacing: el.letterSpacing ?? 0, align: el.align ?? 'center', lineHeight: 1.1,
  });
  const r = { width: Math.max(1, t.width()), height: Math.max(1, t.height()) };
  t.destroy();
  return r;
}

export const withTextSize = (el: El): El => (el.type === 'text' ? { ...el, ...measureText(el) } : el);

/** Payload sent to the server: strips display-only fields. */
export function serialize(doc: DesignDoc): string {
  const areas: Record<string, AreaDoc> = {};
  for (const [code, a] of Object.entries(doc.areas)) {
    if (!a.elements.length) continue;
    areas[code] = {
      elements: a.elements.map((e) => {
        const { src: _src, ...rest } = e;
        void _src;
        const r = (n: number) => Math.round(n * 100) / 100;
        return { ...rest, x: r(e.x), y: r(e.y), width: r(e.width), height: r(e.height), rotation: r(e.rotation) };
      }),
    };
  }
  return JSON.stringify({ version: 1, areas });
}

export function parse(json?: string): DesignDoc {
  if (!json) return emptyDoc();
  try {
    const d = JSON.parse(json);
    return { version: 1, areas: d.areas ?? {} };
  } catch {
    return emptyDoc();
  }
}

export interface Template { name: string; preview: string; build: (areaW: number, areaH: number, ink: string) => El[] }

export const TEMPLATES: Template[] = [
  {
    name: 'Birthday squad', preview: 'BIRTHDAY · squad',
    build: (w, _h, ink) => [
      { id: newId(), type: 'text', text: 'BIRTHDAY', fontFamily: 'Bebas Neue', fontSize: 46, fill: ink, align: 'center', x: 0, y: 30, width: 0, height: 0, rotation: 0 },
      { id: newId(), type: 'text', text: 'squad', fontFamily: 'Pacifico', fontSize: 30, fill: '#FF6B4A', align: 'center', x: 0, y: 80, width: 0, height: 0, rotation: -6 },
    ].map((e) => centerX(withTextSize(e as El), w)),
  },
  {
    name: 'Team jersey', preview: 'SHARKS 07',
    build: (w, _h, ink) => [
      { id: newId(), type: 'text', text: 'SHARKS', fontFamily: 'Bebas Neue', fontSize: 44, fill: ink, align: 'center', x: 0, y: 20, width: 0, height: 0, rotation: 0 },
      { id: newId(), type: 'text', text: '07', fontFamily: 'Bebas Neue', fontSize: 120, fill: '#13C4A3', align: 'center', x: 0, y: 70, width: 0, height: 0, rotation: 0 },
    ].map((e) => centerX(withTextSize(e as El), w)),
  },
  {
    name: 'Established', preview: 'EST. 2026',
    build: (w, _h, ink) => [
      { id: newId(), type: 'text', text: 'THE ORIGINAL', fontFamily: 'Playfair Display', fontSize: 14, fontStyle: 'bold', fill: ink, align: 'center', letterSpacing: 2, x: 0, y: 40, width: 0, height: 0, rotation: 0 },
      { id: newId(), type: 'text', text: 'EST. 2026', fontFamily: 'Playfair Display', fontSize: 40, fontStyle: 'bold', fill: ink, align: 'center', x: 0, y: 62, width: 0, height: 0, rotation: 0 },
      { id: newId(), type: 'shape', shape: 'rect', fill: '#FF6B4A', x: (w - 120) / 2, y: 118, width: 120, height: 4, rotation: 0 },
    ].map((e) => (e.type === 'text' ? centerX(withTextSize(e as El), w) : (e as El))),
  },
  {
    name: 'Good vibes', preview: 'Good vibes only',
    build: (w, _h, ink) => [
      { id: newId(), type: 'shape', shape: 'circle', fill: '#E1AD01', x: (w - 90) / 2, y: 20, width: 90, height: 90, rotation: 0 },
      { id: newId(), type: 'text', text: 'Good vibes only', fontFamily: 'Pacifico', fontSize: 30, fill: ink, align: 'center', x: 0, y: 120, width: 0, height: 0, rotation: 0 },
    ].map((e) => (e.type === 'text' ? centerX(withTextSize(e as El), w) : (e as El))),
  },
  {
    name: 'Brand logo', preview: '★ YOUR BRAND',
    build: (w, _h, ink) => [
      { id: newId(), type: 'shape', shape: 'star', fill: '#13C4A3', x: (w - 60) / 2, y: 20, width: 60, height: 60, rotation: 0 },
      { id: newId(), type: 'text', text: 'YOUR BRAND', fontFamily: 'Poppins', fontStyle: 'bold', fontSize: 26, fill: ink, align: 'center', letterSpacing: 1, x: 0, y: 90, width: 0, height: 0, rotation: 0 },
      { id: newId(), type: 'text', text: 'Made with love in India', fontFamily: 'Inter', fontSize: 9, fill: ink, align: 'center', x: 0, y: 124, width: 0, height: 0, rotation: 0 },
    ].map((e) => (e.type === 'text' ? centerX(withTextSize(e as El), w) : (e as El))),
  },
];

function centerX(el: El, areaW: number): El {
  return { ...el, x: Math.max(0, (areaW - el.width) / 2) };
}
