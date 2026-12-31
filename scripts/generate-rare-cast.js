/* Draws the three rare capsule Cosmii (gold, night, rainbow) as vector art and
   renders every sheet the game needs, in the sizes of the five regular ones:
     cast-neon/{id}.png, {id}-hands.png (640), run/{id}.png, rides/skate-{id}.png,
     rides/bike-{id}.png (2x2 frames of 256), capsule/capsule[-open]-ur.png.
   Edit the shapes below and run `npm run art:rare`; bump CACHE in sw.js after. */
const fs = require('node:fs'), path = require('node:path'), { chromium } = require('playwright');
const root = path.resolve(__dirname, '..'), OUT = '#3b0d24', CREAM = '#fdebd2', FACE_LINE = '#4a1a10';

const CAST = {
  gold: { light: '#fff6b0', base: '#ffcb2e', dark: '#e88a12', foot: '#ffb81f', cheek: '#ff9f8a', gem: '#ff4f7d' },
  night: { light: '#8fb4ff', base: '#4a4fe0', dark: '#8a35c9', foot: '#7a5cf0', cheek: '#ff8fc0', gem: '#ffe27a' },
  rainbow: { light: '#ffffff', base: '#fbf1ff', dark: '#d9c4f7', foot: '#ffffff', cheek: '#ff9fc4', gem: '#8ff3ff' },
};
const star = (x, y, r, fill = '#ffd90f', rot = 0, line = 6, inner = .5) => {
  const p = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + rot + i * Math.PI / 5, q = i % 2 ? r * inner : r; return `${(x + Math.cos(a) * q).toFixed(1)},${(y + Math.sin(a) * q).toFixed(1)}`; });
  return `<polygon points="${p.join(' ')}" fill="${fill}" stroke="${OUT}" stroke-width="${line}" stroke-linejoin="round"/>`;
};
const twinkle = (x, y, r, fill = '#fff', o = 1) => `<path d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z" fill="${fill}" opacity="${o}"/>`;
const RAINBOW = ['#ff7eb6', '#ffb066', '#ffe96b', '#8df0a0', '#73dcff', '#b79bff'];

function defs(id) {
  const c = CAST[id];
  return `<defs>
  <radialGradient id="body" cx=".36" cy=".24" r=".86"><stop offset="0" stop-color="${c.light}"/><stop offset=".42" stop-color="${c.base}"/><stop offset="1" stop-color="${c.dark}"/></radialGradient>
  <linearGradient id="foot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${id === 'rainbow' ? '#fff' : c.light}"/><stop offset=".5" stop-color="${c.foot}"/><stop offset="1" stop-color="${c.dark}"/></linearGradient>
  <linearGradient id="bow" x1="0" y1="0" x2="1" y2=".25">${RAINBOW.map((k, i) => `<stop offset="${i / 5}" stop-color="${k}"/>`).join('')}</linearGradient>
  <linearGradient id="horn" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d8fbff"/><stop offset=".45" stop-color="#8fe3ff"/><stop offset="1" stop-color="#b48bff"/></linearGradient>
  <linearGradient id="sky" x1=".2" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#5c8cff"/><stop offset=".34" stop-color="#4246d6"/><stop offset=".66" stop-color="#7a35cf"/><stop offset="1" stop-color="#ff6fc4"/></linearGradient>
  <linearGradient id="cap" x1="0" y1=".9" x2="1" y2=".3"><stop offset="0" stop-color="#5a86ff"/><stop offset=".5" stop-color="#5048dc"/><stop offset="1" stop-color="#b14be0"/></linearGradient>
  <linearGradient id="galaxy" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b1466"/><stop offset=".5" stop-color="#4a5cff"/><stop offset="1" stop-color="#8ff0ff"/></linearGradient>
  <linearGradient id="moon" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffbd0"/><stop offset="1" stop-color="#ffc83d"/></linearGradient>
  <linearGradient id="iris" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a3cff"/><stop offset=".5" stop-color="#ff5fa8"/><stop offset="1" stop-color="#ffd45a"/></linearGradient>
  <radialGradient id="edge" gradientUnits="userSpaceOnUse" cx="270" cy="270" r="292"><stop offset=".78" stop-color="#ff5fe0" stop-opacity="0"/><stop offset="1" stop-color="#f04fe0" stop-opacity=".62"/></radialGradient>
  <filter id="soft"><feGaussianBlur stdDeviation="9"/></filter>
  <filter id="rimS" x="-10%" y="-10%" width="120%" height="120%"><feOffset in="SourceAlpha" dx="-2.4" dy="-.6" result="l"/><feFlood flood-color="#00c8f0"/><feComposite in2="l" operator="in" result="cy"/><feOffset in="SourceAlpha" dx="1.6" dy=".8" result="r"/><feFlood flood-color="#8a1a8c"/><feComposite in2="r" operator="in" result="mg"/><feMerge><feMergeNode in="cy"/><feMergeNode in="mg"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <filter id="rim" x="-10%" y="-10%" width="120%" height="120%">
    <feMorphology in="SourceAlpha" operator="dilate" radius="3" result="fat"/>
    <feOffset in="fat" dx="-7" dy="-2" result="l"/><feFlood flood-color="#00c8f0"/><feComposite in2="l" operator="in" result="cy"/><feGaussianBlur in="cy" stdDeviation="1.6" result="cy"/>
    <feOffset in="fat" dx="4" dy="2" result="r"/><feFlood flood-color="#8a1a8c"/><feComposite in2="r" operator="in" result="mg"/><feGaussianBlur in="mg" stdDeviation="1.4" result="mg"/>
    <feFlood flood-color="#2a0a2c"/><feComposite in2="fat" operator="in" result="dk"/>
    <feMerge><feMergeNode in="cy"/><feMergeNode in="mg"/><feMergeNode in="dk"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;
}
const S = `stroke="${OUT}" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"`;
const blob = (x, y, rx, ry, rot = 0, fill = 'url(#foot)') => `<g transform="rotate(${rot} ${x} ${y})"><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${S}/><ellipse cx="${x - rx * .3}" cy="${y - ry * .42}" rx="${rx * .28}" ry="${ry * .17}" fill="#fff" opacity=".85"/></g>`;

// ---- what makes each one itself: headgear behind / on the hood, hood pattern ----
function headgear(id, side) {
  const dx = side ? -6 : 0;
  if (id === 'gold') {   // a crown grown out of the hood
    const pts = side ? [[216, 112], [306, 80], [394, 108]] : [[208, 110], [320, 74], [432, 110]];
    const [a, b, c] = pts;
    return `<path d="M${a[0] - 14} 220 L${a[0]} ${a[1] + 14} L${(a[0] + b[0]) / 2} 158 L${b[0]} ${b[1] + 14} L${(b[0] + c[0]) / 2} 158 L${c[0]} ${c[1] + 14} L${c[0] + 14} 220Z" fill="url(#body)" ${S}/>
    ${[[a, '#6fe4ff'], [b, '#ff4f7d'], [c, '#6fe4ff']].map(([p, k]) => `<circle cx="${p[0]}" cy="${p[1]}" r="21" fill="${k}" ${S}/><circle cx="${p[0] - 6}" cy="${p[1] - 7}" r="6" fill="#fff"/>`).join('')}`;
  }
  if (id === 'night') {   // the hood runs up into a long soft nightcap; a crescent moon hangs from its tip (behind, when seen from the side)
    const cap = `<path d="M176 236 C188 120 268 46 366 58 C452 68 506 108 516 164 C482 140 444 142 436 164 C450 188 460 212 462 236Z" fill="url(#cap)" ${S}/>
      <path d="M436 164 C424 128 392 108 352 106" fill="none" stroke="${OUT}" stroke-width="7" stroke-linecap="round" opacity=".55"/>
      <path d="M236 134 Q268 94 316 84" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round" opacity=".9"/>
      ${twinkle(392, 92, 17, '#fff0a0')}${twinkle(300, 122, 12)}${twinkle(456, 118, 11)}<circle cx="346" cy="80" r="4" fill="#fff"/>`;
    return side ? `<g transform="translate(622 0) scale(-1 1)">${cap}</g>` : cap;
  }
  // rainbow: crystal horn and cloud-puff ears
  const horn = `<g transform="translate(${320 + (side ? 34 : 0)} 158) rotate(${side ? 12 : 0})"><path d="M-36 14 L0 -104 L36 14Z" fill="url(#horn)" ${S}/><path d="M-25 -18 L22 -34 M-14 -52 L12 -64" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".9"/><path d="M-5 -66 L-16 -26" stroke="#fff" stroke-width="6" stroke-linecap="round"/></g>`;
  const puff = (x, k) => `<g transform="translate(${x} 186) scale(${k} 1)"><path d="M34 44 C-10 66 -62 40 -48 2 C-84 -22 -52 -72 -14 -58 C4 -88 52 -70 48 -34Z" fill="url(#bow)" ${S}/><ellipse cx="-20" cy="-32" rx="15" ry="8" fill="#fff" opacity=".9" transform="rotate(-24 -20 -32)"/></g>`;
  return (side ? puff(200, 1) : puff(186, 1) + puff(454, -1)) + horn;
}
function pattern(id, side) {   // clipped to the hood
  if (id === 'night') return `<path d="M90 300 Q200 470 330 500 T560 420" stroke="#ffd0f4" stroke-width="42" fill="none" opacity=".34" filter="url(#soft)"/>`
    + [[176, 292, 10], [232, 186, 9], [404, 186, 12], [462, 256, 10], [490, 344, 9], [160, 372, 8], [214, 462, 14], [300, 490, 8], [372, 480, 15], [452, 440, 9], [262, 500, 6], [420, 494, 6]].map(([x, y, q]) => twinkle(x, y, q * 1.5, q > 11 ? '#fff0a0' : '#fff')).join('')
    + [[196, 330], [148, 330], [480, 300], [250, 478], [334, 470], [416, 462], [468, 392], [180, 428], [320, 166]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#fff" opacity=".9"/>`).join('');
  if (id === 'rainbow') return `<g opacity=".62" fill="none" stroke-width="15">${RAINBOW.map((k, i) => `<path d="M${104 + i * 3} ${398 + i * 14} Q320 ${548 + i * 15} ${536 - i * 3} ${398 + i * 14}" stroke="${k}"/>`).join('')}</g>` + twinkle(side ? 208 : 172, 330, 15, '#ffd6f0') + twinkle(470, 300, 13, '#c9f4ff') + twinkle(240, 208, 10, '#fff3a8');
  return `<path d="M118 420 Q320 548 528 404" stroke="#fff3a0" stroke-width="13" fill="none" opacity=".75"/>` + [[176, 300], [470, 300]].slice(0, side ? 1 : 2).map(([x, y]) => twinkle(x, y, 17, '#fff', .9)).join('');
}
function brooch(id, side) {   // small ornaments on the hood by the face
  if (id === 'gold') return side ? coin(186, 330) : '';
  if (id === 'night') {   // the moon at the tip of the cap, in front of everything
    const moon = `<path d="M516 158 L524 178" stroke="${OUT}" stroke-width="9" stroke-linecap="round"/><g transform="translate(536 226) rotate(-16) scale(.94)"><path d="M20 -50A54 54 0 1 0 20 50A66 66 0 0 1 20 -50Z" fill="url(#moon)" stroke="${OUT}" stroke-width="10" stroke-linejoin="round"/><path d="M-37 -16 Q-42 2 -34 20" stroke="#fff" stroke-width="8" stroke-linecap="round" fill="none"/></g>`;
    return side ? star(196, 336, 27) + `<g transform="translate(630 0) scale(-1 1)">${moon}</g>` : moon;
  }
  return '';
}
const coin = (x, y) => `<circle cx="${x}" cy="${y}" r="33" fill="#ffe36a" ${S}/><circle cx="${x}" cy="${y}" r="21" fill="none" stroke="#e08a10" stroke-width="5"/>${star(x, y, 13, '#fff7c4', 0, 0)}`;

const lash = (x, y, d, L) => `<path d="M${x + d * 24} ${y - 30} l${d * 13} -12 M${x + d * 32} ${y - 17} l${d * 15} -5 M${x + d * 12} ${y - 38} l${d * 7} -14" stroke-width="7" ${L}/>`;
function eyes(id, side) {
  const L = `stroke="${FACE_LINE}" stroke-linecap="round" fill="none"`;
  const at = side ? [[408, 306]] : [[252, 318], [388, 318]];
  if (id === 'gold') return at.map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="${side ? 26 : 32}" ry="37" fill="${FACE_LINE}"/>${star(x - 3, y - 9, 17, '#fff', 0, 0, .46)}<circle cx="${x + 8}" cy="${y + 17}" r="7" fill="#ffd44a"/>`).join('')
    + (side ? `<path d="M380 254 Q404 240 430 254" stroke-width="8" ${L}/>` : `<path d="M222 262 Q250 246 276 262 M364 262 Q390 246 418 262" stroke-width="8" ${L}/>`);
  if (id === 'night') return at.map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="${side ? 30 : 37}" ry="43" fill="#24105a"/><ellipse cx="${x}" cy="${y + 5}" rx="${side ? 23 : 29}" ry="34" fill="url(#galaxy)"/>${star(x - (side ? 6 : 8), y - 13, 17, '#fff', 0, 0, .5)}${twinkle(x + 11, y + 15, 12, '#fff6b0')}<circle cx="${x - 12}" cy="${y + 20}" r="4" fill="#fff"/>${side ? lash(x, y - 3, 1, L) : lash(x + (i ? 3 : -3), y - 3, i ? 1 : -1, L)}`).join('');
  return at.map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="${side ? 28 : 34}" ry="40" fill="${FACE_LINE}"/><ellipse cx="${x}" cy="${y + 6}" rx="${side ? 20 : 25}" ry="30" fill="url(#iris)"/><circle cx="${x - 9}" cy="${y - 15}" r="12" fill="#fff"/><circle cx="${x + 10}" cy="${y + 15}" r="7" fill="#fff"/>${lash(x, y, i === 0 && !side ? -1 : 1, L)}`).join('');
}
function face(id, side) {
  const c = CAST[id], [fx, fy, rx, ry] = side ? [404, 324, 104, 118] : [320, 330, 146, 116], nx = side ? 466 : 320;
  const mouth = id === 'gold' ? `<path d="M${nx - 17} 367 Q${nx} 388 ${nx + 17} 367" fill="none" stroke="${FACE_LINE}" stroke-width="7" stroke-linecap="round"/>`
    : id === 'night' ? `<path d="M${nx - 14} 366 Q${nx} 392 ${nx + 14} 366Z" fill="#e8527f" stroke="${FACE_LINE}" stroke-width="6" stroke-linejoin="round"/>`
      : `<path d="M${nx - 18} 360 Q${nx - 9} 376 ${nx} 362 Q${nx + 9} 376 ${nx + 18} 360" fill="none" stroke="${FACE_LINE}" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>`;
  const cheeks = side ? `<circle cx="362" cy="374" r="21" fill="${c.cheek}" opacity=".62"/>` : `<circle cx="212" cy="374" r="23" fill="${c.cheek}" opacity=".62"/><circle cx="428" cy="374" r="23" fill="${c.cheek}" opacity=".62"/>`;
  return `<ellipse cx="${fx}" cy="${fy}" rx="${rx}" ry="${ry}" fill="${CREAM}" stroke="${FACE_LINE}" stroke-width="10"/><path d="M${fx - rx * .8} ${fy + ry * .5} Q${fx} ${fy + ry * 1.12} ${fx + rx * .8} ${fy + ry * .5} Q${fx} ${fy + ry * .84} ${fx - rx * .8} ${fy + ry * .5}Z" fill="#f3cfae" opacity=".7"/>${cheeks}${eyes(id, side)}${mouth}`;
}
function hood(id, side) {
  const shape = side ? 'M316 144 C436 144 506 232 506 340 C506 456 424 520 312 520 C200 520 130 446 130 334 C130 226 204 144 316 144Z' : 'M320 144 C446 144 520 232 520 340 C520 454 440 514 320 514 C200 514 120 454 120 340 C120 232 194 144 320 144Z';
  return `<clipPath id="hc${+side}"><path d="${shape}"/></clipPath><path d="${shape}" fill="url(#${id === 'night' ? 'sky' : 'body'})"/><g clip-path="url(#hc${+side})">${pattern(id, side)}<rect width="640" height="640" fill="url(#edge)"/></g><path d="${shape}" fill="none" ${S}/>
  <ellipse cx="${side ? 232 : 226}" cy="208" rx="38" ry="17" fill="#fff" opacity=".95" transform="rotate(-32 ${side ? 232 : 226} 208)"/><circle cx="${side ? 184 : 176}" cy="252" r="9" fill="#fff" opacity=".85"/>`;
}

const front = (id, up) => `<g filter="url(#rim)">${headgear(id, false)}${blob(256, 520, 54, 40)}${blob(384, 520, 54, 40)}${hood(id, false)}${brooch(id, false)}${face(id, false)}
  ${up ? blob(138, 356, 48, 36, 42) + blob(502, 356, 48, 36, -42) : blob(150, 430, 50, 36, -40) + blob(490, 430, 50, 36, 40)}</g>`;
// Side view; feet: [x, y, rotation] pairs (back foot first), arms: [back, front].
function sideBody(id, feet, arms, { wrap = true } = {}) {
  const f = feet.map(([x, y, r]) => blob(x, y, 52, 36, r));
  const g = `${headgear(id, true)}${f[0] || ''}${blob(...arms[1])}${hood(id, true)}${f[1] || ''}${brooch(id, true)}${face(id, true)}${blob(...arms[0])}`;
  return wrap ? `<g filter="url(#rim)">${g}</g>` : g;
}
const RUN = [[[[214, 516, 38], [392, 530, -26]], [[168, 446, 46, 33, -36], [506, 424, 42, 30, 30]], 0], [[[276, 534, 6], [346, 534, -6]], [[174, 440, 46, 33, -14], [500, 436, 42, 30, 14]], -8],
  [[[232, 528, 30], [410, 516, -32]], [[168, 420, 46, 33, 26], [504, 440, 42, 30, -24]], 0], [[[270, 534, -4], [350, 534, 4]], [[174, 436, 46, 33, 8], [500, 430, 42, 30, -12]], -8]];
const frame = (k, inner) => `<g transform="translate(${k % 2 * 256} ${Math.floor(k / 2) * 256})">${inner}</g>`;
const fit = (s, x, y) => `transform="translate(${x} ${y}) scale(${s})"`;
const run = id => RUN.map(([feet, arms, dy], k) => frame(k, `<g ${fit(.455, -17, -9 + dy * .4)}>${sideBody(id, feet, arms)}</g>`)).join('');

const wheel = (x, y, r, rot, rimC, spokes) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#1c1244" stroke="${OUT}" stroke-width="7"/><circle cx="${x}" cy="${y}" r="${r - 4}" fill="none" stroke="${rimC}" stroke-width="6"/><g transform="rotate(${rot} ${x} ${y})" stroke="#e8f6ff" stroke-width="2.6">${Array.from({ length: spokes }, (_, i) => { const a = i * Math.PI / spokes; return `<path d="M${x - Math.cos(a) * (r - 7)} ${y - Math.sin(a) * (r - 7)}L${x + Math.cos(a) * (r - 7)} ${y + Math.sin(a) * (r - 7)}"/>`; }).join('')}</g><circle cx="${x}" cy="${y}" r="4.5" fill="#fff" stroke="${OUT}" stroke-width="2"/>`;
const DECK = { gold: ['#ff5f8f', '#a8285f'], night: ['#ffd45a', '#d9822a'], rainbow: ['#7fe6ff', '#a07bff'] };
function skate(id) {
  return [0, 1, 2, 3].map(k => {
    const dip = k === 1 ? 5 : 0, sway = k === 1 ? 14 : k === 3 ? -10 : 0, [a, b] = DECK[id];
    return frame(k, `<g ${fit(.375, 7, -8 + dip)}>${sideBody(id, [[244, 532, 4], [386, 532, -4]], [[160, 420 + sway, 46, 33, -20 - sway], [504, 414 - sway, 42, 30, 20 + sway]])}</g>
    <g filter="url(#rimS)">${wheel(78, 235, 14, k * 45, '#8b6cff', 2)}${wheel(176, 235, 14, k * 45, '#8b6cff', 2)}<path d="M40 201 Q46 212 62 212 H192 Q208 212 214 201 Q216 224 192 225 H62 Q38 224 40 201Z" fill="${b}" stroke="${OUT}" stroke-width="4"/><path d="M36 198 Q44 209 62 209 H192 Q210 209 218 198 Q220 212 194 215 H60 Q34 212 36 198Z" fill="${a}" stroke="${OUT}" stroke-width="3.5" stroke-linejoin="round"/>${star(127, 215, 9, '#ffd90f', 0, 2.5)}</g>`);
  }).join('');
}
function bike(id) {
  const [a] = DECK[id];
  return [0, 1, 2, 3].map(k => {
    const ang = k * Math.PI / 2, cx = 122, cy = 219, px = cx + Math.cos(ang) * 15, py = cy + Math.sin(ang) * 13;
    const tube = (d, w = 7, col = a) => `<path d="${d}" fill="none" stroke="${OUT}" stroke-width="${w + 5}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
    return frame(k, `<g filter="url(#rimS)">${wheel(74, 217, 30, k * 24, '#8b6cff', 4)}${wheel(178, 217, 30, k * 24, '#8b6cff', 4)}</g>
    <g filter="url(#rimS)">${tube('M74 217 L98 186 L150 184 M98 186 L122 219 L154 182 M74 217 L122 219')}${tube('M178 217 L158 166')}${tube('M90 178 H106', 9, '#7a4fd8')}<circle cx="122" cy="219" r="10" fill="#c7b6ff" stroke="${OUT}" stroke-width="3.5"/></g>
    <g ${fit(.342, 14, -10 + (k % 2 ? 1.5 : 0))}>${sideBody(id, [], [[400, 466, 46, 32, 12], [470, 466, 40, 28, 10]])}</g>
    <g filter="url(#rimS)">${tube('M158 166 L156 154 L172 152', 5)}<ellipse cx="${px - 4}" cy="${py - 9}" rx="15" ry="12" fill="url(#foot)" stroke="${OUT}" stroke-width="3.5"/><rect x="${px - 10}" y="${py + 1}" width="20" height="5" rx="2.5" fill="#e8f0ff" stroke="${OUT}" stroke-width="2.5"/>
    <g transform="translate(14 -10) scale(.342)">${blob(420, 470, 46, 32, 12)}</g></g>`);
  }).join('');
}
const svg = (size, id, inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${defs(id)}${inner}</svg>`;

(async () => {
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 640, height: 640 } });
  const save = async (file, size, markup) => {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<style>*{margin:0}body{background:transparent}svg{display:block}</style>${markup}`);
    await page.screenshot({ path: path.join(root, 'Asset/world', file), omitBackground: true });
    console.log(file);
  };
  try {
    for (const id of Object.keys(CAST)) {
      await save(`cast-neon/${id}.png`, 640, svg(640, id, `<g transform="translate(0 28)">${front(id, false)}</g>`));
      await save(`cast-neon/${id}-hands.png`, 640, svg(640, id, `<g transform="translate(0 28)">${front(id, true)}</g>`));
      await save(`run/${id}.png`, 512, svg(512, id, run(id)));
      await save(`rides/skate-${id}.png`, 512, svg(512, id, skate(id)));
      await save(`rides/bike-${id}.png`, 512, svg(512, id, bike(id)));
    }
    // The rainbow capsule: the SR one with its shell recoloured (white shine and outline stay).
    for (const part of ['capsule', 'capsule-open']) {
      const src = 'data:image/png;base64,' + fs.readFileSync(path.join(root, `Asset/world/capsule/${part}-sr.png`)).toString('base64');
      const url = await page.evaluate(async ([src, bow]) => {
        const im = new Image(); im.src = src; await im.decode();
        const c = document.createElement('canvas'), w = c.width = im.naturalWidth, h = c.height = im.naturalHeight, g = c.getContext('2d');
        const gr = g.createLinearGradient(w * .1, h * .15, w * .9, h * .85); bow.forEach((k, i) => gr.addColorStop(i / 5, k));
        g.drawImage(im, 0, 0); g.globalCompositeOperation = 'color'; g.fillStyle = gr; g.fillRect(0, 0, w, h);
        g.globalCompositeOperation = 'soft-light'; g.globalAlpha = .55; g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
        g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in'; g.drawImage(im, 0, 0);
        return c.toDataURL('image/png');
      }, [src, RAINBOW]);
      fs.writeFileSync(path.join(root, `Asset/world/capsule/${part}-ur.png`), Buffer.from(url.split(',')[1], 'base64')); console.log(part + '-ur.png');
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
