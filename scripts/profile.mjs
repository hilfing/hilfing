// node scripts/profile.mjs ../portfolio
// Uses the portfolio checkout with npm dependencies installed, Python + fonttools[woff].
// GitHub loads SVGs as images, so the display type needs self-contained outlines.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(process.argv[2] || '../portfolio');
const fonts = JSON.parse(execFileSync('python', ['scripts/outlines.py', root], { encoding: 'utf8' }));
const { shoulder, foot, inlay } = await import(pathToFileURL(resolve(root, 'src/monogram.js')));
const { experience, projects, layers, volume } = await import(
  pathToFileURL(resolve(root, 'src/data.js'))
);
const ink = '#f1f7f7',
  dim = '#b2bfc5',
  green = '#9adac2',
  mint = '#63e5b8';
const esc = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const round = (n) => +n.toFixed(3);
const glyphs = new Map();
const group = (x, y, scale, content) =>
  `<g transform="translate(${x} ${y}) scale(${scale})">${content}</g>`;
function label(text, x, y, size, color = ink, face = 'body', anchor = 'start') {
  const { chars, em } = fonts[face];
  const spacing = { forge: -0.025, relay: 0, body: -0.023, bold: -0.05 }[face] * em;
  let width = 0;
  const word = [...text]
    .map((c) => {
      const [advance, d] = chars[c];
      const id = face[0] + (face === 'bold' ? 'b' : '') + c.codePointAt(0);
      if (d) glyphs.set(id, d);
      const use = d ? `<use x="${round(width)}" xlink:href="#${id}"/>` : '';
      width += advance + spacing;
      return use;
    })
    .join('');
  const scale = size / em;
  const offset = (width - spacing) * scale * { start: 0, middle: 0.5, end: 1 }[anchor];
  return `<g transform="translate(${round(x - offset)} ${y}) scale(${scale} -${scale})" fill="${color}">${word}</g>`;
}
function save(
  name,
  width,
  height,
  title,
  content,
  motion = '',
  defs = '',
  bg = '#0a0d0e',
  stroke = '#293839',
  radius = 18,
  pad = 0,
) {
  const paths = Array.from(glyphs, ([id, d]) => `<path id="${id}" d="${d}"/>`).join('\n');
  glyphs.clear();
  writeFileSync(
    'assets/' + name + '.svg',
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height + pad * 2}" viewBox="0 ${-pad} ${width} ${height + pad * 2}" role="img" aria-labelledby="title">
<title id="title">${esc(title)}</title>
${motion ? '<style>@media (prefers-reduced-motion:no-preference){' + motion + '}</style>' : ''}
<defs>
<clipPath id="panel"><rect width="${width}" height="${height}" rx="${radius}"/></clipPath>
${defs}
${paths}
</defs>
<g clip-path="url(#panel)">
<rect width="${width}" height="${height}" fill="${bg}"/>
${content}
</g>
<rect x=".5" y=".5" width="${width - 1}" height="${height - 1}" rx="${radius}" stroke="${stroke}" fill="none"/>
</svg>\n`,
  );
}
const line = (d, color = '#293839', width = 1) =>
  `<path d="${d}" stroke="${color}" stroke-width="${width}" fill="none"/>`;
function kicker(text, x, y, size = 14) {
  return (
    group(x, y, size / 14, '<path d="M0 0l6-11h4L4 0zm8 0 6-11h4L12 0z" fill="#9adac2"/>') +
    label(text, x + size * 1.94, y - 1, size, green, 'relay')
  );
}
const arrow = (x, y) =>
  group(
    x,
    y,
    1,
    '<path d="M1 14 14 1M1 1H14V14" fill="none" stroke="#9adac2" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  );
function metrics(items, xs, y, size, font, align = 'middle', color = ink) {
  return items
    .map(
      ([n, k], i) =>
        label(n, xs[i], y, size, color, 'forge', align) +
        label(k, xs[i], y + font * 1.65, font, dim, 'body', align),
    )
    .join('\n');
}
const heroMotion = `
.inlay {animation:draw 6s ease-in-out infinite}
@keyframes draw{0%,66%,100%{clip-path:inset(0)}77%{clip-path:inset(0 0 0 100%)}77.1%{clip-path:inset(0 100% 0 0)}92%{clip-path:inset(0)}}
.contours{animation:tide 10s ease-in-out infinite alternate}
@keyframes tide{to{transform:translateY(17px) rotate(-3deg)}}
.beacon{animation:ping 3.6s infinite ease-out;transform-box:fill-box;transform-origin:center}
@keyframes ping{0%,45%{transform:scale(.65);opacity:.24}85%,100%{transform:scale(1.6);opacity:0}}
`;
function hero(small) {
  const w = small ? 420 : 900,
    h = small ? 293 : 348;
  const x = small ? 22 : 40,
    y = small ? 33 : 44;
  const mark = `<g fill="#fafaf7"><path d="${shoulder} ${foot}"/><path transform="rotate(180 50 50)" d="${shoulder} ${foot}"/></g>
  <path class="inlay" d="${inlay}" fill="${mint}"/>`;
  const contours = Array.from(
    { length: 25 },
    (_, i) =>
      `<path transform="translate(0 ${(i - 12) * 8}) rotate(${round((i - 12) * 0.75)} 693 110)" d="M266 165C427 242 536 43 677 105S911 30 991 19"/>`,
  ).join('');
  const defs = `<linearGradient id="fade"><stop stop-color="${mint}" stop-opacity="0"/><stop offset=".3" stop-color="${mint}" stop-opacity=".09"/><stop offset=".48" stop-color="${mint}" stop-opacity=".38"/><stop offset=".62" stop-color="${mint}" stop-opacity=".12"/><stop offset="1" stop-color="${mint}" stop-opacity=".42"/></linearGradient>
  <radialGradient id="wash"><stop stop-color="#153e32" stop-opacity=".65"/><stop offset="1" stop-color="#153e32" stop-opacity="0"/></radialGradient>`;
  const body = [
    group(
      small ? -95 : 0,
      small ? 10 : 0,
      small ? 0.6 : 1,
      `<ellipse cx="737" cy="108" rx="336" ry="220" fill="url(#wash)"/>
      <g class="contours" stroke="url(#fade)" fill="none" stroke-width=".9">${contours}</g>`,
    ),
    group(small ? 316 : 638, small ? 23 : 19, small ? 0.85 : 1.83, mark),
    `<circle class="beacon" cx="${x + 5}" cy="${y - 5}" r="9" fill="${mint}" opacity=".15"/><circle cx="${x + 5}" cy="${y - 5}" r="4" fill="${mint}"/>`,
    label('Available for work', x + 21, y, small ? 13 : 15, green, 'relay'),
    label('/ UTC', small ? 218 : 277, y, small ? 13 : 15, dim, 'relay'),
    label('HILFING', x - 2, small ? 94 : 139, small ? 53 : 91, ink, 'forge'),
    label('.', small ? 267 : 460, small ? 94 : 139, small ? 53 : 91, green, 'forge'),
    label(
      'Full-stack developer & co-founder of AutoMint',
      x,
      small ? 130 : 182,
      small ? 15.8 : 22,
      ink,
      'body',
    ),
    ...(small
      ? [
          label('I build marketplaces, payments and automation', x, 166, 15.8, dim),
          label('in TypeScript and Python.', x, 189, 15.8, dim),
        ]
      : [
          label(
            'I build marketplaces, payment systems and automation in TypeScript and Python.',
            x,
            222,
            18,
            dim,
          ),
        ]),
    line(`M${x} ${small ? 208 : 253}H${w - x}`),
    metrics(
      experience.map(([n], i) => [n, ['Years building', 'Projects delivered', 'Clients worldwide'][i]]),
      small ? [22, 133, 277] : [40, 314, 602],
      small ? 248 : 301,
      small ? 26 : 33,
      small ? 12.6 : 16,
      'start',
    ),
  ];
  save(
    'identity' + (small ? '-mobile' : ''),
    w,
    h,
    'HilFing · Full-stack developer and co-founder of AutoMint',
    body.join('\n'),
    heroMotion,
    defs,
  );
}
hero(false);
hero(true);

// Use the same wallet, light column and settlement sequence as the escrow demo.
const vaultDefs = `
  <pattern id="mesh" width="48" height="24" patternUnits="userSpaceOnUse"><path d="M0 12L24 0 48 12 24 24Z" stroke="#4dcbae" stroke-opacity=".18" stroke-width=".8" fill="none"/></pattern>
  <linearGradient id="metal"><stop stop-color="#193b40"/><stop offset=".49" stop-color="#28505a"/><stop offset=".5" stop-color="#0a191d"/><stop offset="1" stop-color="#193934"/></linearGradient>
  <linearGradient id="glass" x2="1" y2=".65"><stop stop-color="#386b69"/><stop offset=".6" stop-color="#143939"/><stop offset="1" stop-color="#265b55"/></linearGradient>
  <linearGradient id="pillar" x2="0" y2="1"><stop stop-color="#62ffd5" stop-opacity="0"/><stop offset="1" stop-color="#41ffba" stop-opacity=".39"/></linearGradient>
  <linearGradient id="sol" x2=".38" y2="1"><stop stop-color="#79ffbd"/><stop offset=".45" stop-color="#48d9fa"/><stop offset="1" stop-color="#ad80ff"/></linearGradient>
  <radialGradient id="halo"><stop stop-color="#41ffba" stop-opacity=".42"/><stop offset="1" stop-color="#41ffba" stop-opacity="0"/></radialGradient>
  <radialGradient id="veil"><stop offset=".45" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></radialGradient>
  <mask id="soft"><ellipse cx="240" cy="125" rx="300" ry="168" fill="url(#veil)"/></mask>`;
const vaultMotion = `
.coin{animation:float 4s ease-in-out infinite alternate}
@keyframes float{to{transform:translateY(-9px)}}
.transfer{animation:send 8s ease-in-out infinite;stroke-dasharray:24 120;stroke-dashoffset:24}
.transfer.out{animation-delay:4s}
@keyframes send{0%,8%{stroke-dashoffset:24}35%,100%{stroke-dashoffset:-104}}
.check{animation:paid 8s ease-in-out infinite}
@keyframes paid{0%,42%,91%,100%{opacity:0}47%,86%{opacity:1}}
.orbit{animation:loop 6s linear infinite}
@keyframes loop{to{stroke-dashoffset:-114}}
`;
function vault() {
  const floor = [175, 156, 137]
    .map((y) =>
      group(
        240,
        y,
        1,
        `
    <path d="M-86 0 0 35 86 0v12L0 54 -86 12Z" fill="url(#metal)" stroke="#34605b"/>
    ${line('M-86 10 0 51 86 10', '#59b6a0', 1.4)}
    <path d="M-86 0 0 -42 86 0 0 42Z" fill="url(#glass)" stroke="#67b4a9"/>
    ${line('M-74 0 0 -36 74 0 0 36Z', '#388276')}
    <path d="M-64 0 0 -31 64 0 0 31Z" fill="#020d11" stroke="#486d65"/>
    <path d="M47 25l12-6" stroke="#89ffe3" stroke-linecap="round" stroke-width="2" stroke-dasharray="1 5"/>`,
      ),
    )
    .join('');
  const ends = [52, 428]
    .map((x) =>
      group(
        x,
        116,
        1,
        `
    <circle r="32" fill="#091216" stroke="#35625f"/><circle r="26" fill="#122b2e" stroke="#498579"/>
    <g stroke="#e2f8f4" stroke-width="2.2" stroke-linejoin="round" fill="none">
    <path d="M9-5V-10H-8Q-11-10-11-7V7Q-11 10-8 10H10V-5H-8Q-11-5-11-7M11 0H5V5H11Z"/></g>
    ${label(x === 52 ? 'Buyer' : 'Seller', 0, 57, 18, ink, 'body', 'middle')}`,
      ),
    )
    .join('');
  return `<rect x="-70" y="-32" width="620" height="320" fill="url(#mesh)" mask="url(#soft)"/>
    <ellipse cx="240" cy="145" rx="212" ry="116" fill="url(#halo)"/>
    ${['M84 116H110L166 143H192', 'M288 143H314L370 116H396']
      .map(
        (d, i) =>
          line(d, '#3b6566', 2) +
          `<path class="transfer ${i ? 'out' : ''}" d="${d}" pathLength="100" stroke="#8fffd5" stroke-width="3" fill="none"/>`,
      )
      .join('')}
    ${floor}${ends}
    <ellipse cx="240" cy="138" rx="49" ry="23" stroke="#77f4c3" fill="url(#halo)"/>
    <ellipse class="orbit" cx="240" cy="138" rx="43" ry="20" stroke="#acffe7" stroke-dasharray="24 9 3 21" stroke-width="2" fill="none"/>
    <path d="M191 44H289V138Q240 181 191 138Z" fill="url(#pillar)"/>
    <g class="coin"><circle cx="240" cy="85" r="40" fill="#0d2427" stroke="#77f8cd" stroke-width="2"/>
    <circle cx="240" cy="85" r="34" stroke="#305956" fill="#09101a"/>
    <path fill="url(#sol)" d="M226 69H261L254 77H219ZM219 81H254L261 89H226ZM226 93H261L254 101H219Z"/>
    <g class="check" opacity="0"><circle cx="240" cy="85" r="32" fill="#09161b"/>
    <path d="M224 85l11 11 21-23" fill="none" stroke="#85ffd5" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></g></g>`;
}
function flagship(small) {
  const data = projects[0].snapshot;
  const deals = Number(data.metrics[1][0].replaceAll(',', '')).toLocaleString('en-US', {
    notation: 'compact',
    maximumFractionDigits: 1,
  });
  const values = [volume[1], [deals, 'Deals settled'], [volume[0][0], 'Traders'], volume[2]];
  const x = small ? 22 : 40;
  const body = [
    group(small ? 8 : 438, small ? 103 : -8, small ? 0.84 : 0.94, vault()),
    kicker('FLAGSHIP  /  SINCE 2024', x, small ? 32 : 47, small ? 13 : 15),
    label('AutoMint', x - 2, small ? 78 : 117, small ? 43 : 62, ink, 'bold'),
    arrow(small ? 379 : 849, small ? 21 : 24),
    label('Co-founder & sole developer', x, small ? 105 : 159, small ? 17 : 21, dim),
    label('DEC 2026', small ? 393 : 860, small ? 297 : 209, small ? 11 : 12, '#96aaa9', 'relay', 'end'),
    line(small ? 'M22 306H398' : 'M40 220H860'),
    small
      ? metrics(values.slice(0, 2), [22, 226], 346, 28, 14, 'start', green) +
        metrics(values.slice(2), [22, 226], 418, 28, 14, 'start', green)
      : metrics(values, [40, 264, 473, 660], 274, 32, 16, 'start', green),
  ];
  save(
    'escrow' + (small ? '-mobile' : ''),
    small ? 420 : 900,
    small ? 455 : 324,
    'AutoMint · ' + data.date + ' · ' + values.map((v) => v.join(' ')).join(' · '),
    body.join('\n'),
    vaultMotion,
    vaultDefs,
    '#0c1517',
  );
}
flagship(false);
flagship(true);

function stack(small) {
  const colors = ['#69f6bc', '#7ad8ff', '#c6aeff', '#ffcb85'];
  const plates = [],
    rows = [];
  let css = '';
  layers.forEach(([title, tech], i) => {
    const tint = colors[i];
    const names = i === 1 ? 'Node.js · Python · FastAPI · Socket.IO' : tech;
    const y = small ? 103 + 69 * i : 106 + 67 * i;
    const x = small ? 24 : 362;
    const shape = `<path fill="#0c181d" stroke="currentColor" d="M-112 0 0 44 112 0V11L0 58 -112 11Z"/>
      <path fill="currentColor" opacity=".28" d="M0 47 112 0V11L0 58Z"/>
      <path fill="#12272b" stroke="currentColor" d="M-112 0 0-47 112 0 0 47Z"/>
      <path fill="currentColor" opacity=".16" d="M-112 0 0-47 112 0 0 47Z"/>
      <path fill="none" stroke="currentColor" stroke-width="1" opacity=".75" d="M-94 0 0-39 94 0 0 39Z M-75 0-32 18H-7M75 0 32-18H7M-49 0H-28 M49 0H28"/>
      <path d="M-97 12l16 7" stroke="currentColor" stroke-width="3" stroke-dasharray="4 4"/>
      <path d="M-23 0 0-10 23 0 0 10Z M-14-4 8 6 M-6-8 16 3" stroke="currentColor" stroke-width="2" fill="none"/>`;
    plates.unshift(group(174, 127 + 42 * i, 1, `<g class="plate${i}" color="${tint}">${shape}</g>`));
    rows.push(
      group(
        x,
        y,
        1,
        `
      <circle r="4.6" cy="-6" cx="5" fill="${tint}"/>
      ${label(title, 22, 0, small ? 19 : 20, ink, 'bold')}
      ${label(names, 22, 26, small ? 15.9 : 17.6, dim)}
      ${i < 3 ? line('M0 42H' + (small ? 371 : 490), '#243335') : ''}`,
      ),
    );
    css += `.plate${i}{animation:rise 16s ${i * 4 - 16}s ease-in-out infinite}\n`;
  });
  const body = [
    kicker('ENGINEERING', small ? 22 : 40, small ? 33 : 43, 14),
    label('My stack.', small ? 22 : 40, small ? 70 : 84, small ? 30 : 34, ink, 'bold'),
    arrow(small ? 379 : 849, small ? 22 : 26),
    small ? group(269, -7, 0.285, plates.join('')) : group(42, 64, 0.81, plates.join('')),
    ...rows,
  ];
  save(
    'layers' + (small ? '-mobile' : ''),
    small ? 420 : 900,
    small ? 361 : 366,
    'My stack · Interface, services, data and operations',
    body.join('\n'),
    css +
      '@keyframes rise{0%,20%{transform:translateY(-13px)}25%,95%{transform:translateY(0);color:#688187}100%{transform:translateY(-13px)}}',
    '',
    '#0f1619',
  );
}
stack(false);
stack(true);

const icons = {
  Portfolio:
    '<path d="M4 20 20 4M4 4H20V20" stroke="currentColor" fill="none" stroke-width="2.5" stroke-linejoin="round"/>',
  Email:
    '<g stroke="currentColor" stroke-width="2" fill="none"><rect x="2" y="4" width="20" height="16" rx="3"/><path d="m3 6 9 7 9-7"/></g>',
  Telegram:
    '<path fill="currentColor" d="M2 10.4 21 2.6q2.5-1 2 2l-3.2 16q-.4 2.1-2.3.9l-8-5.8q-.9-.7.1-1.7l8.2-7.3q.6-.7-.3-.3L7.3 13q-.9.6-2.1.3l-3.3-1q-2.7-.8.1-1.9Z"/>',
  Discord:
    '<path fill="currentColor" fill-rule="evenodd" d="M5 4.2 9.2 3l.9 1.8q1.9-.3 3.8 0l.9-1.8L19 4.2Q23.3 10.3 23 17.5q-2.8 2.2-6.3 3.2l-1.4-2.3 2.2-1.1-.6-.5a14 14 0 0 1-9.8 0l-.6.5 2.2 1.1-1.4 2.3Q3.8 19.7 1 17.5.7 10.3 5 4.2ZM6 12.5a2.1 2.5 0 1 0 4.2 0 2.1 2.5 0 1 0-4.2 0Zm7.8 0a2.1 2.5 0 1 0 4.2 0 2.1 2.5 0 1 0-4.2 0Z"/>',
};
for (const [name, icon] of Object.entries(icons)) {
  const primary = name === 'Portfolio',
    fg = primary ? '#0a1f18' : ink;
  const body =
    group(19, 12, 0.8, `<g color="${primary ? fg : green}">${icon}</g>`) +
    label(name, 83, 27, 16, fg, 'body', 'middle');
  save(
    'link-' + name.toLowerCase(),
    132,
    44,
    name,
    body,
    '',
    '',
    primary ? green : '#101718',
    primary ? green : '#334648',
    9,
    3,
  );
}

// Render the portfolio's React covers at build time. The resulting SVGs
// have no external scripts, stylesheets or font requests.
const fromSite = createRequire(resolve(root, 'package.json'));
const { createElement } = fromSite('react');
const { renderToStaticMarkup } = fromSite('react-dom/server');
const jsx = readFileSync(resolve(root, 'src/Artwork.jsx'), 'utf8');
const { code } = fromSite('esbuild').transformSync(jsx, { loader: 'jsx', format: 'esm' });
const imports =
  'import React from ' + JSON.stringify(pathToFileURL(fromSite.resolve('react')).href) + ';';
const { default: Artwork } = await import(
  'data:text/javascript;base64,' + Buffer.from(imports + code).toString('base64')
);

const cards = {
  equityexch: {
    ink: '#83e5ce',
    wash: '#18584c',
    category: 'CLIENT WORK',
    caption: [
      'Peer-to-peer crypto and fiat exchange with',
      'automated settlement and AI ticket review.',
    ],
    short: ['P2P crypto and', 'fiat exchange'],
    motion: `.token{animation:lift 4.8s ease-in-out infinite alternate}.token1{animation-delay:-4.8s}
    @keyframes lift{0%{transform:translateY(8px)}100%{transform:translateY(-9px)}}`,
  },
  urbanflow: {
    ink: '#84cff7',
    wash: '#173e59',
    category: 'RESEARCH',
    caption: ['Uses GPS and TensorFlow to give ambulances', 'priority at the next traffic light.'],
    short: ['Emergency vehicle', 'signal priority'],
    motion: `.enRoute{animation:drive 9s linear infinite}
    @keyframes drive{0%{transform:translate(-264px,37px);opacity:0}5%,90%{opacity:1}32%{transform:translate(-63px,37px)}44%{transform:translate(-63px,-35px)}66%{transform:translate(71px,-35px)}78%{transform:translate(71px,-107px)}98%,100%{transform:translate(205px,-107px);opacity:0}}`,
  },
  jarvisai: {
    ink: '#c2abff',
    wash: '#452970',
    category: 'PERSONAL',
    caption: ['A desktop assistant built in Python. In V2,', 'I moved the interface to a C# client.'],
    short: ['C# desktop client,', 'Python assistant'],
    motion: `.voiceBar{transform-box:fill-box;transform-origin:center;animation:voice 1.7s calc(var(--k)*-.29s) ease-in-out alternate infinite}
    @keyframes voice{0%,10%{transform:scaleY(.26)}68%{transform:scaleY(.8)}100%{transform:scaleY(1)}}`,
  },
  hylist: {
    ink: '#ffbe7e',
    wash: '#653910',
    category: 'ARCHIVE',
    caption: [
      'Fraud reporting for gaming marketplaces.',
      '2,300+ reports helped identify 1,600+ scammers.',
    ],
    short: ['Fraud detection', '2,300+ reports'],
    motion: `.beacon{transform-box:fill-box;transform-origin:center;animation:scan 4s calc(var(--k)*-.04s) ease-out infinite}
    @keyframes scan{0%{opacity:0;transform:scale(.4)}30%{opacity:.85}70%,100%{opacity:0;transform:scale(1.7)}}`,
  },
};

function cover({ id, name }, small) {
  const card = cards[id];
  const w = small ? 190 : 440,
    h = small ? 196 : 302;
  const banner = small ? 97 : 158,
    x = small ? 14 : 23;
  // Retain the aspect ratio of the tokens while widening the surrounding flow lines.
  const scale = round((w * 320) / (600 * banner));
  const coinScale = Math.min(1, 1.25 / scale);

  const art = renderToStaticMarkup(createElement(Artwork, { id }))
    .replace(/^<svg[^>]*>|<\/svg>$/g, '')
    .replace(
      /<g transform="translate\((189|411) (191|129)\)"><g class="token/g,
      (_, cx, cy) =>
        `<g transform="translate(${cx} ${Number(cy) + 10}) scale(${round(coinScale)} ${round(scale * coinScale)})"><g class="token`,
    )
    .replace('class="enRoute"', 'class="enRoute" transform="translate(-130 37)"')
    .replace(/(\d+\.\d{3})\d+/g, '$1');
  const defs = `
    <clipPath id="illustration"><rect width="${w}" height="${banner}"/></clipPath>
    <radialGradient id="glow" r=".72"><stop stop-color="${card.wash}"/><stop offset="1" stop-color="#0b1317"/></radialGradient>
    <pattern id="grid" width="26" height="26" patternUnits="userSpaceOnUse"><path d="M26 0H0V26" fill="none" stroke="${card.ink}" stroke-opacity=".09"/></pattern>`;
  const viewport = id === 'urbanflow' ? '0 -6 600 368' : '0 0 600 320';
  const aspect = id === 'hylist' || id === 'jarvisai' ? 'xMidYMid slice' : 'none';
  const copy = small ? card.short : card.caption;
  const body = [
    `<g clip-path="url(#illustration)"><rect width="${w}" height="${banner}" fill="url(#glow)"/><rect width="${w}" height="${banner}" fill="url(#grid)"/>
    <svg width="${w}" height="${banner}" viewBox="${viewport}" preserveAspectRatio="${aspect}" color="${card.ink}">${art}</svg></g>`,
    line('M0 ' + banner + 'H' + w, '#354344'),
    small ? '' : label(card.category, x, 186, 13, card.ink, 'relay'),
    label(name, x, small ? 128 : 222, small ? 23 : 33, ink, 'bold'),
    group(
      w - (small ? 29 : 42),
      small ? 114 : 202,
      small ? 0.77 : 1,
      arrow(0, 0).replace(green, card.ink),
    ),
    ...copy.map((s, i) => label(s, x, small ? 155 + i * 21 : 255 + i * 24, small ? 15.6 : 17, dim)),
  ];
  save(
    'work-' + id + (small ? '-mobile' : ''),
    w,
    h,
    name + ' · ' + card.caption.join(' '),
    body.join('\n'),
    card.motion,
    defs,
    '#0f1619',
    '#28383a',
    small ? 10 : 17,
  );
}
for (const p of projects.filter((p) => cards[p.id])) {
  cover(p, false);
  cover(p, true);
}
const products = [
  [
    'escrow',
    'Crypto escrow',
    'A wallet for every deal',
    'M5 10H27V26H5ZM10 10V7a6 6 0 0 1 12 0v3M16 16v5',
  ],
  [
    'market',
    'MintMP',
    'Free, open marketplace',
    'M3 13 6 4H26L29 13Q26 19 21 14Q16 19 11 14Q6 19 3 13ZM6 17V28H26V17M12 28V21H20V28',
  ],
  [
    'secure',
    'Mint Secure',
    'Minecraft account transfers',
    'M16 2 27 6V15Q27 24 16 30Q5 24 5 15V6ZM11 15l4 4 7-8',
  ],
];
for (const [id, name, caption, icon] of products) {
  for (const small of [false, true]) {
    const width = small ? 126 : 292;
    const body = [
      group(
        small ? 48 : 18,
        small ? 14 : 28,
        small ? 0.89 : 0.95,
        `<path d="${icon}" fill="none" stroke="${green}" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2"/>`,
      ),
      label(
        name,
        small ? 63 : 62,
        small ? 65 : 39,
        small ? 16 : 20,
        ink,
        'bold',
        small ? 'middle' : 'start',
      ),
      small ? '' : label(caption, 62, 64, 15.2, dim),
      group(small ? 106 : 263, small ? 11 : 19, small ? 0.56 : 0.8, arrow(0, 0)),
    ];
    save(
      'product-' + id + (small ? '-mobile' : ''),
      width,
      small ? 82 : 90,
      name + ' · ' + caption,
      body.join('\n'),
      '',
      '',
      '#101b1c',
      '#2c4342',
      small ? 10 : 14,
    );
  }
}

function galleryHeader(small) {
  const width = small ? 420 : 900;
  const body = [
    kicker('CASE STUDIES', small ? 19 : 28, small ? 28 : 35, small ? 12 : 14),
    label('Selected work.', small ? 18 : 27, small ? 64 : 80, small ? 27 : 38, ink, 'bold'),
    group(
      small ? 257 : 663,
      small ? 21 : 29,
      small ? 0.83 : 1.05,
      `
      <rect width="177" height="50" rx="10" fill="${green}"/>
      <path d="M20 17 32 25 20 33Z" stroke="#0c211b" stroke-linejoin="round" stroke-width="2" fill="none"/>
      ${label('Try all 7 demos', 44, 31, 17, '#0c211b', 'bold')}`,
    ),
  ];
  save(
    'demos' + (small ? '-mobile' : ''),
    width,
    small ? 87 : 110,
    'Selected work · Try all seven demos in the playground',
    body.join('\n'),
  );
}
galleryHeader(false);
galleryHeader(true);

for (const [id, title] of [
  ['brief', 'Start a project'],
  ['resume', 'Résumé PDF'],
]) {
  const primary = id === 'brief',
    fg = primary ? '#0a1f18' : ink;
  const body =
    label(title, 20, 31, 17, fg, 'bold') +
    group(
      151,
      16,
      0.92,
      primary ? arrow(0, 0).replace(green, fg) : line('M8 0V13L2 7M8 13 14 7M0 17H16', green, 2),
    );
  save(
    'link-' + id,
    185,
    49,
    title,
    body,
    '',
    '',
    primary ? green : '#101718',
    primary ? green : '#334648',
    10,
  );
}
