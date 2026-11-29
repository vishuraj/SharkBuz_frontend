// Vector product mockups on a 500×560 canvas. The same SVG renders product cards and the
// design-studio background, so print-area boxes (fractions of 500×560) line up exactly.

export const MOCKUP_W = 500;
export const MOCKUP_H = 560;

const shade = (hex: string, amt: number) => {
  const h = hex.replace('#', '');
  if (h.length !== 6) return hex;
  const n = parseInt(h, 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v + amt * 255)));
  const r = c((n >> 16) & 255), g = c((n >> 8) & 255), b = c(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
};

export const isDark = (hex: string) => {
  const h = hex.replace('#', '');
  if (h.length !== 6) return false;
  const n = parseInt(h, 16);
  const lum = (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
  return lum < 0.45;
};

const defs = (color: string) => `
  <defs>
    <linearGradient id="fold" x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" stop-color="#000" stop-opacity=".10"/><stop offset=".18" stop-color="#000" stop-opacity="0"/>
      <stop offset=".82" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".12"/>
    </linearGradient>
    <linearGradient id="light" x1="0" x2="0" y1="0" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/>
      <stop offset="1" stop-color="#000" stop-opacity=".08"/>
    </linearGradient>
    <linearGradient id="cyl" x1="0" x2="1">
      <stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset=".25" stop-color="#fff" stop-opacity=".22"/>
      <stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/>
    </linearGradient>
  </defs>
  <style>.b{fill:${color};stroke:${shade(color, -0.25)};stroke-width:2}.d{fill:${shade(color, -0.08)};stroke:${shade(color, -0.25)};stroke-width:2}.s{fill:none;stroke:${shade(color, -0.2)};stroke-width:2;stroke-dasharray:5 4;opacity:.6}</style>`;

const tee = (color: string, view: string, opts: { polo?: boolean; hoodie?: boolean } = {}) => {
  const body = 'M190 36 L128 52 L12 150 L70 212 L108 182 L108 528 Q250 540 392 528 L392 182 L430 212 L488 150 L372 52 L310 36';
  const longSleeve = 'M190 36 L128 52 L40 190 L18 380 L74 392 L108 240 L108 528 Q250 540 392 528 L392 240 L426 392 L482 380 L460 190 L372 52 L310 36';
  const outline = opts.hoodie ? longSleeve : body;
  const neckFront = 'Q250 92 190 36';
  const neckBack = 'Q250 56 190 36';
  const neck = view === 'back' ? neckBack : neckFront;
  let extra = '';
  if (opts.hoodie && view === 'front') {
    extra += `<path class="d" d="M178 40 Q250 -6 322 40 Q300 110 250 118 Q200 110 178 40Z"/>
      <path class="s" d="M236 112 L232 200 M264 112 L268 200"/>
      <path class="d" d="M150 360 L350 360 L380 460 L120 460 Z"/>`;
  } else if (opts.hoodie && view === 'back') {
    extra += `<path class="d" d="M170 44 Q250 -30 330 44 Q320 150 250 160 Q180 150 170 44Z"/>`;
  } else if (opts.polo && view === 'front') {
    extra += `<path class="d" d="M190 36 L250 92 L222 130 L172 60 Z"/><path class="d" d="M310 36 L250 92 L278 130 L328 60 Z"/>
      <path class="s" d="M250 92 L250 190"/><circle cx="250" cy="130" r="4" fill="${shade(color, -0.3)}"/><circle cx="250" cy="165" r="4" fill="${shade(color, -0.3)}"/>`;
  } else {
    extra += `<path d="M190 36 ${view === 'back' ? 'Q250 60 310 36' : 'Q250 100 310 36'}" fill="none" stroke="${shade(color, -0.22)}" stroke-width="7" opacity=".55"/>`;
  }
  const hem = opts.hoodie ? `<path class="s" d="M112 505 Q250 516 388 505"/><path class="s" d="M24 360 L76 370 M476 360 L424 370"/>`
    : `<path class="s" d="M112 510 Q250 521 388 510"/><path class="s" d="M26 160 L74 202 M474 160 L426 202"/>`;
  return `<path class="b" d="${outline} ${neck.replace('Q250 92 190 36', 'Q250 92 190 36')}Z"/>
    <path d="${outline} ${neck}Z" fill="url(#fold)"/><path d="${outline} ${neck}Z" fill="url(#light)"/>${hem}${extra}`;
};

const mug = (color: string) => `
  <path d="M370 200 C470 200 470 390 370 380" fill="none" stroke="#e5e7eb" stroke-width="34"/>
  <path d="M370 200 C470 200 470 390 370 380" fill="none" stroke="#cfd3da" stroke-width="2"/>
  <path d="M90 118 L370 118 L370 438 Q230 470 90 438 Z" fill="#f8fafc" stroke="#cfd3da" stroke-width="2"/>
  <path d="M90 118 L370 118 L370 438 Q230 470 90 438 Z" fill="url(#cyl)"/>
  <ellipse cx="230" cy="118" rx="140" ry="22" fill="${color === '#FFFFFF' ? '#eef0f3' : color}" stroke="#cfd3da" stroke-width="2"/>
  <ellipse cx="230" cy="118" rx="124" ry="14" fill="${shade(color === '#FFFFFF' ? '#e7e9ee' : color, -0.12)}"/>`;

const bottle = (color: string) => `
  <rect x="205" y="40" width="90" height="70" rx="14" fill="${shade(color, -0.15)}" stroke="${shade(color, -0.3)}" stroke-width="2"/>
  <rect x="214" y="104" width="72" height="22" rx="4" fill="${shade(color, -0.25)}"/>
  <path d="M214 126 Q190 140 190 175 L190 505 Q190 528 214 528 L286 528 Q310 528 310 505 L310 175 Q310 140 286 126 Z" fill="${color}" stroke="${shade(color, -0.3)}" stroke-width="2"/>
  <path d="M214 126 Q190 140 190 175 L190 505 Q190 528 214 528 L286 528 Q310 528 310 505 L310 175 Q310 140 286 126 Z" fill="url(#cyl)"/>`;

const cap = (color: string) => `
  <path class="b" d="M110 330 Q110 120 250 110 Q390 120 390 330 Z"/>
  <path d="M110 330 Q110 120 250 110 Q390 120 390 330 Z" fill="url(#light)"/>
  <path class="d" d="M100 330 Q250 300 400 330 Q440 350 430 380 Q250 420 70 380 Q60 350 100 330 Z"/>
  <path class="s" d="M250 112 L250 320 M180 130 Q160 220 170 322 M320 130 Q340 220 330 322"/>
  <circle cx="250" cy="112" r="9" fill="${shade(color, -0.2)}"/>`;

const mousepad = (color: string) => `
  <rect x="50" y="90" width="400" height="380" rx="28" fill="${color === '#FFFFFF' ? '#f8fafc' : color}" stroke="#1f2937" stroke-width="6"/>
  <rect x="50" y="90" width="400" height="380" rx="28" fill="url(#light)"/>`;

const tote = (color: string) => `
  <path d="M170 210 Q170 70 250 70 Q330 70 330 210" fill="none" stroke="${shade(color, -0.12)}" stroke-width="18"/>
  <path class="b" d="M120 200 L380 200 L396 520 L104 520 Z"/>
  <path d="M120 200 L380 200 L396 520 L104 520 Z" fill="url(#fold)"/>
  <path class="s" d="M124 222 L376 222"/>`;

const generic = (type: string) => {
  const accent = '#13C4A3', ink = '#0B2545';
  const shapes: Record<string, string> = {
    card: `<rect x="90" y="170" width="320" height="200" rx="14" fill="#fff" stroke="#cbd5e1" stroke-width="2" transform="rotate(-6 250 270)"/>
      <rect x="110" y="190" width="320" height="200" rx="14" fill="#fff" stroke="#cbd5e1" stroke-width="2"/>
      <rect x="140" y="230" width="140" height="18" rx="4" fill="${ink}"/><rect x="140" y="262" width="200" height="10" rx="4" fill="#94a3b8"/>
      <circle cx="380" cy="250" r="26" fill="${accent}"/>`,
    banner: `<rect x="60" y="150" width="380" height="210" rx="6" fill="${accent}"/><rect x="60" y="150" width="380" height="210" rx="6" fill="url(#light)"/>
      <rect x="100" y="220" width="300" height="30" rx="6" fill="#fff"/><rect x="140" y="270" width="220" height="16" rx="6" fill="#ffffffaa"/>
      <path d="M90 360 L90 470 M410 360 L410 470" stroke="#64748b" stroke-width="8"/>`,
    flag: `<path d="M130 90 L130 500" stroke="#64748b" stroke-width="10"/><path d="M135 100 Q250 60 380 110 L380 290 Q250 240 135 280 Z" fill="${accent}"/>`,
    notebook: `<rect x="130" y="100" width="250" height="340" rx="16" fill="${ink}"/><rect x="130" y="100" width="34" height="340" rx="8" fill="#13324f"/>
      <rect x="200" y="180" width="140" height="60" rx="8" fill="${accent}"/>`,
    sticker: `<circle cx="210" cy="240" r="110" fill="${accent}" stroke="#fff" stroke-width="14"/><rect x="250" y="270" width="150" height="150" rx="30" fill="#FF6B4A" stroke="#fff" stroke-width="14" transform="rotate(12 325 345)"/>`,
    box: `<path d="M120 200 L250 150 L380 200 L380 400 L250 450 L120 400 Z" fill="#d6b48a" stroke="#a37b4f" stroke-width="3"/>
      <path d="M120 200 L250 250 L380 200 M250 250 L250 450" fill="none" stroke="#a37b4f" stroke-width="3"/><rect x="160" y="280" width="60" height="40" fill="${accent}" transform="skewY(20)"/>`,
    album: `<rect x="110" y="120" width="280" height="320" rx="12" fill="#7c2d12"/><rect x="150" y="170" width="200" height="150" rx="6" fill="#fde68a"/>
      <circle cx="210" cy="230" r="22" fill="#f59e0b"/><path d="M160 310 L230 250 L280 290 L340 240 L340 310 Z" fill="#16a34a"/>`,
    photo: `<rect x="120" y="140" width="260" height="290" rx="6" fill="#fff" stroke="#cbd5e1" stroke-width="2" transform="rotate(-5 250 285)"/>
      <rect x="140" y="160" width="220" height="200" fill="#93c5fd" transform="rotate(-5 250 285)"/><path d="M150 340 L230 270 L300 320 L350 280 L350 355 L150 360Z" fill="#22c55e" transform="rotate(-5 250 285)"/>`,
    calendar: `<rect x="110" y="120" width="280" height="320" rx="16" fill="#fff" stroke="#cbd5e1" stroke-width="2"/><rect x="110" y="120" width="280" height="70" rx="16" fill="${accent}"/>
      ${Array.from({ length: 20 }, (_, i) => `<rect x="${135 + (i % 5) * 50}" y="${215 + Math.floor(i / 5) * 50}" width="34" height="30" rx="4" fill="#e2e8f0"/>`).join('')}`,
    stamp: `<rect x="200" y="110" width="100" height="160" rx="30" fill="${ink}"/><rect x="150" y="270" width="200" height="50" rx="8" fill="#334155"/>
      <rect x="140" y="320" width="220" height="40" rx="6" fill="#ef4444"/>`,
    phonecase: `<rect x="160" y="70" width="180" height="380" rx="34" fill="${ink}"/><rect x="180" y="95" width="56" height="80" rx="16" fill="#1e293b"/>
      <circle cx="207" cy="120" r="12" fill="#0f172a"/><circle cx="207" cy="152" r="12" fill="#0f172a"/>`,
    jogger: `<path d="M170 80 L330 80 L345 300 L330 500 L270 500 L250 220 L230 500 L170 500 L155 300 Z" fill="#334155"/><rect x="170" y="80" width="160" height="26" fill="#1e293b"/>`,
    shorts: `<path d="M150 140 L350 140 L380 380 L270 390 L250 250 L230 390 L120 380 Z" fill="#334155"/><rect x="150" y="140" width="200" height="24" fill="#1e293b"/>`,
    laptopbag: `<rect x="90" y="180" width="320" height="250" rx="22" fill="#1e293b"/><path d="M200 180 Q200 120 250 120 Q300 120 300 180" fill="none" stroke="#0f172a" stroke-width="16"/>
      <rect x="140" y="250" width="220" height="60" rx="8" fill="#334155"/>`,
    trolley: `<rect x="150" y="150" width="200" height="320" rx="30" fill="${accent}"/><path d="M220 150 L220 70 L280 70 L280 150" fill="none" stroke="#475569" stroke-width="10"/>
      <circle cx="180" cy="490" r="16" fill="#111"/><circle cx="320" cy="490" r="16" fill="#111"/><path class="s" d="M200 180 L200 440 M300 180 L300 440"/>`,
    babybag: `<rect x="120" y="200" width="260" height="240" rx="40" fill="#f9a8d4"/><path d="M190 200 Q190 120 250 120 Q310 120 310 200" fill="none" stroke="#db2777" stroke-width="14"/>
      <rect x="170" y="290" width="160" height="80" rx="16" fill="#fce7f3"/>`,
    wallpaper: `<rect x="80" y="80" width="340" height="400" fill="#e0f2fe"/>${Array.from({ length: 12 }, (_, i) => `<circle cx="${120 + (i % 4) * 90}" cy="${130 + Math.floor(i / 4) * 130}" r="26" fill="${i % 2 ? accent : '#38bdf8'}" opacity=".7"/>`).join('')}`,
  };
  return shapes[type] ?? `<rect x="120" y="140" width="260" height="280" rx="24" fill="${accent}" opacity=".85"/>`;
};

export function mockupSvg(type: string, color = '#FFFFFF', view: 'front' | 'back' = 'front'): string {
  let content: string;
  switch (type) {
    case 'tshirt': content = tee(color, view); break;
    case 'polo': content = tee(color, view, { polo: true }); break;
    case 'hoodie': content = tee(color, view, { hoodie: true }); break;
    case 'mug': content = mug(color); break;
    case 'bottle': content = bottle(color); break;
    case 'cap': content = cap(color); break;
    case 'mousepad': content = mousepad(color); break;
    case 'tote': content = tote(color); break;
    default: content = generic(type);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${MOCKUP_W} ${MOCKUP_H}" width="${MOCKUP_W}" height="${MOCKUP_H}">${defs(color)}${content}</svg>`;
}

export const mockupUrl = (type: string, color?: string, view: 'front' | 'back' = 'front') =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(mockupSvg(type, color, view))}`;
