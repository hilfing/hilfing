import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { snapshot, render, parseCounters } from './automint.mjs';
const checked = '2026-12-17T15:00:00Z';
const now = Date.parse(checked);
const feed = { checked, volume: 6900000, traders: 11122, deals: 78999 };
test('reject missing, invalid and stale portfolio responses', () => {
  for (const change of [
    { checked: null },
    { volume: 0 },
    { deals: 1.5 },
    { traders: '123' },
    { checked: 'bogus' },
  ])
    assert.throws(() => snapshot({ ...feed, ...change }, now));
  assert.throws(() => snapshot(feed, now + 2 * 3600000));
  assert.throws(() => snapshot(feed, now - 3600000));
});
test('use the 30-day delta only with a recent enough baseline', () => {
  const day = 86400000,
    cutoff = now - day * 30;
  assert.equal(snapshot(feed, now).last30, null);
  const history = [
    [cutoff - day, 4000000],
    [cutoff - 300000, 6500000],
    [now, feed.volume],
  ];
  assert.equal(snapshot({ ...feed, history }, now).last30, 400000);
  assert.equal(snapshot({ ...feed, history: history.slice(0, 1) }, now).last30, null);
});
for (const small of [true, false])
  test('preserve the design through repeat refreshes on ' + (small ? 'mobile' : 'desktop'), () => {
    const svg = readFileSync('assets/escrow' + (small ? '-mobile' : '') + '.svg', 'utf8').replaceAll(
      '\r\n',
      '\n',
    );
    const totals = JSON.parse(readFileSync('scripts/totals.json', 'utf8'));
    assert.equal(render(svg, totals, small), svg);
    const next = render(svg, { ...snapshot(feed, now), volume: 1234567890, last30: 400000 }, small);
    assert.match(next, /\$1,234,567,890 volume settled/);
    assert.match(next, /\$400,000 last 30 days/);
    assert.doesNotMatch(next, /Monthly estimate|NaN/);
    for (const [, id] of next.matchAll(/xlink:href="#(f\d+)"/g))
      assert.ok(next.includes('id="' + id + '"'));
    assert.equal(render(next, totals, small), svg);
  });

test('parse only the three expected AutoMint counters', () => {
  const html =
    '<div><span>TOTAL VOLUME SETTLED</span><strong>$6,123,456</strong></div><div><span>DEALS SETTLED</span>71,234</div><div><span>TRADERS</span>11,123</div>';
  assert.deepEqual(parseCounters(html), { volume: 6123456, deals: 71234, traders: 11123 });
  assert.throws(() => parseCounters(html.replace('TRADERS', 'UNKNOWN')));
  assert.throws(() => parseCounters(html.replace('71,234', '0')));
});
