import { readFileSync, writeFileSync } from 'node:fs';

const minute = 60000;
const month = 30 * 24 * 60 * minute;
const valid = (value) => Number.isSafeInteger(value) && value > 0;

export function snapshot({ volume, deals, traders, checked, history }, now = Date.now()) {
  const time = Date.parse(checked);
  if (
    ![volume, deals, traders].every(valid) ||
    !Number.isFinite(time) ||
    time > now + 5 * minute ||
    now - time > 90 * minute
  ) {
    throw new Error('Invalid or stale portfolio totals');
  }
  // Compare cumulative volume with the closest observation at or just before the cutoff.
  const cutoff = time - month;
  const baseline =
    Array.isArray(history) &&
    history
      .filter(
        (p) =>
          Array.isArray(p) &&
          valid(p[0]) &&
          valid(p[1]) &&
          p[0] <= cutoff &&
          cutoff - p[0] <= 30 * minute,
      )
      .sort((a, b) => b[0] - a[0])[0];
  const last30 = baseline && volume >= baseline[1] ? volume - baseline[1] : null;
  return { date: new Date(time).toISOString().slice(0, 10), volume, deals, traders, last30 };
}

function rows({ volume, deals, traders, last30 }) {
  const fmt = (n) => n.toLocaleString('en-US');
  return [
    ['$' + fmt(volume), 'Volume settled'],
    [fmt(deals), 'Deals settled'],
    [fmt(traders), 'Traders'],
    last30 === null ? ['$400K+', 'Monthly estimate'] : ['$' + fmt(last30), 'Last 30 days'],
  ];
}

function summary(totals) {
  return (
    'AutoMint · ' +
    totals.date +
    ' UTC · ' +
    rows(totals)
      .map(([v, k]) => v + ' ' + k.toLowerCase())
      .join(' · ')
  );
}

// The design generator packs Forge outlines and advance widths into each SVG.
// Scheduled updates only need to lay out the current digits and captions.
export function counters(totals, small, font) {
  const xs = small ? [22, 226, 22, 226] : [40, 302, 489, 665];
  const right = small ? 398 : 860;
  const stamp =
    '<text x="' +
    right +
    '" y="' +
    (small ? 296 : 209) +
    '" font-family="monospace" font-size="12" fill="#96aaa9" text-anchor="end">AS OF ' +
    totals.date +
    ' UTC</text>';
  const result = rows(totals).map(([value, caption], i) => {
    const x = xs[i],
      y = small ? (i < 2 ? 346 : 418) : 274;
    const available = xs[i + 1] > x ? xs[i + 1] - x - 22 : right - x;
    let width = 0;
    const digits = Array.from(value, (c) => {
      const offset = width;
      const advance = font.widths[c];
      if (!advance) throw Error('Missing counter glyph');
      width += advance - 0.025 * font.em;
      return `<use x="${offset}" xlink:href="#f${c.codePointAt(0)}"/>`;
    }).join('');
    const scale = Math.min((small ? 28 : 31) / font.em, available / (width + 0.025 * font.em));
    return `<g fill="#9adac2" transform="translate(${x} ${y}) scale(${scale} -${scale})">${digits}</g>
<text x="${x}" y="${y + (small ? 23 : 27)}" font-family="system-ui, sans-serif" font-weight="500" font-size="${small ? 14 : 16}" fill="#b2bfc5">${caption}</text>`;
  });
  return ['<!-- totals -->', stamp, ...result, '<!-- /totals -->'].join('\n');
}

export function render(svg, totals, small) {
  const font = JSON.parse(svg.match(/<metadata id="forge">(.+?)<\/metadata>/)?.[1]);
  const region = /<!-- totals -->[\s\S]*?<!-- \/totals -->/;
  if (!region.test(svg)) throw Error('Missing AutoMint counter region');
  return svg
    .replace(region, () => counters(totals, small, font))
    .replace(
      /<title id="title">.*?<\/title>/,
      () => '<title id="title">' + summary(totals) + '</title>',
    );
}

export function publish(totals) {
  const read = (path) => readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
  const files = ['assets/escrow.svg', 'assets/escrow-mobile.svg'].map((path, i) => [
    path,
    render(read(path), totals, i === 1),
  ]);
  const alt =
    'AutoMint — co-founder and sole developer since 2024. ' +
    summary(totals).slice('AutoMint · '.length) +
    '. Read the case study.';
  const readme = read('README.md').replace(/alt="AutoMint — [^"]*"/, () => 'alt="' + alt + '"');
  if (!readme.includes(alt)) throw Error('Missing AutoMint alt text');
  files.push(['README.md', readme], ['scripts/totals.json', JSON.stringify(totals, null, 2) + '\n']);
  for (const [path, content] of files) writeFileSync(path, content);
}

// Same three public counters as the portfolio's backend/stats.js.
export function parseCounters(html) {
  const [volume, deals, traders] = ['TOTAL VOLUME SETTLED', 'DEALS SETTLED', 'TRADERS'].map((label) => {
    const marker = '>' + label + '</span>';
    const index = html.indexOf(marker);
    if (index < 0) throw Error('Missing AutoMint field');
    const raw = html
      .slice(index + marker.length, index + marker.length + 250)
      .split('</div>')[0]
      .replace(/<[^>]*>/g, '')
      .replace(/[$,\s]/g, '');
    if (!/^\d+$/.test(raw) || !valid(Number(raw))) throw Error('Unexpected AutoMint counter');
    return Number(raw);
  });
  return { volume, deals, traders };
}

// Retain one close per UTC day in case only AutoMint's public page is reachable.
// Two closes 30 days apart give the last 30 completed days of settled volume.
export function withCloses(totals, previous) {
  if (totals.date < previous.date) throw Error('Older observation received');
  const day = (offset) =>
    new Date(Date.parse(totals.date) - offset * 86400000).toISOString().slice(0, 10);
  const first = day(31),
    last = day(1);
  const closes = Object.fromEntries(
    Object.entries(previous.closes ?? {}).filter(([date]) => date >= first && date <= last),
  );
  if (previous.date >= first && previous.date <= last) closes[previous.date] = previous.volume;
  const complete = valid(closes[first]) && valid(closes[last]) && closes[last] >= closes[first];
  return {
    ...totals,
    last30: totals.last30 ?? (complete ? closes[last] - closes[first] : null),
    closes,
  };
}
