#!/usr/bin/env node
import { github, refreshLanguages } from './languages.mjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const LOGIN = 'hilfing';
const QUERY = `query {
  user(login: "${LOGIN}") {
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
    }
  }
}`;

const calendar = github(QUERY).user.contributionsCollection.contributionCalendar;
const days = calendar.weeks.flatMap((w) => w.contributionDays);

// -- stats ------------------------------------------------------------------
const totalContribs = calendar.totalContributions;
const active = days.filter((day) => day.contributionCount > 0).length;

// streaks (current streak may still be alive if today has no commits yet)
let longest = 0;
let run = 0;
for (const d of days) {
  run = d.contributionCount > 0 ? run + 1 : 0;
  if (run > longest) longest = run;
}
let current = 0;
for (let i = days.length - 1; i >= 0; i--) {
  if (days[i].contributionCount > 0) current++;
  else if (i === days.length - 1)
    continue; // today empty so far — don't break the streak
  else break;
}

// The standard Actions token cannot read private org repos. Never replace the
// verified mix with the public subset when refreshing the activity calendar.
const { asOf, mix: topLangs } = process.argv.includes('--languages')
  ? refreshLanguages()
  : JSON.parse(readFileSync(new URL('./languages.json', import.meta.url), 'utf8'));

// weekly activity wave
const weekly = calendar.weeks.map((w) =>
  w.contributionDays.reduce((s, d) => s + d.contributionCount, 0),
);

// Keep this renderer dependency-free so the scheduled refresh only needs Node.
const esc = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const carbon = ['#0f1619', '#f1f7f7', '#b2bfc5', '#9adac2', '#293a3c'];
const ivory = ['#f8f8f3', '#101b1a', '#526664', '#05644e', '#cbd5cd'];

function render([bg, ink, dim, mint, line], mobile = false) {
  const width = mobile ? 420 : 900;
  const height = mobile ? 522 : 398;
  const left = mobile ? 24 : 40;
  const right = width - left;
  const text = (x, y, str, size, color = ink, weight = 500, anchor = 'start') =>
    `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" font-weight="${weight}" text-anchor="${anchor}">${esc(str)}</text>`;
  const stats = [
    [totalContribs.toLocaleString('en-US'), 'Contributions'],
    [active, 'Active days'],
    [current, 'Current streak (days)'],
    [longest, 'Best streak (days)'],
  ];
  const values = stats
    .map(([n, name], i) => {
      const x = (mobile ? [left, 210, left, 210] : [left, 244, 442, 687])[i];
      const y = (mobile ? 89 : 119) + (mobile && i >= 2 ? 62 : 0);
      return text(x, y, n, mobile ? 25 : 31, mint, 700) + text(x, y + 22, name, mobile ? 13.5 : 16, dim);
    })
    .join('\n');

  const start = mobile ? left : 531;
  const languages = topLangs
    .map(({ name, pct }, i) => {
      const y = (mobile ? 346 : 222) + i * 25;
      return (
        text(start, y, name, 15, ink, 600) +
        `<rect x="${right - 173}" y="${y - 9}" width="110" height="6" rx="3" fill="${line}"/>
      <rect x="${right - 173}" y="${y - 9}" width="${Math.max(2, pct * 1.1).toFixed(1)}" height="6" rx="3" fill="${mint}"/>` +
        text(right, y, pct.toFixed(1) + '%', 14, dim, 500, 'end')
      );
    })
    .join('\n');
  const baseline = mobile ? 280 : 366;
  const peak = Math.max(...weekly, 1);
  const chartWidth = mobile ? right - left : 435;
  const bars = weekly
    .map((n, i) => {
      const step = chartWidth / weekly.length;
      const h = Math.max(3, Math.round((n / peak) * (mobile ? 58 : 153)));
      return `<rect x="${(left + i * step).toFixed(1)}" y="${baseline - h}" width="${(step - 2).toFixed(1)}" height="${h}" rx="2" fill="${mint}" opacity="${(0.38 + (0.62 * n) / peak).toFixed(2)}"/>`;
    })
    .join('\n');
  const rule = (y) => `<path d="M${left} ${y}H${right}" stroke="${line}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title">
  <title id="title">GitHub activity through ${days.at(-1).date} · ${totalContribs} contributions in the past year</title>
  <rect x=".5" y=".5" width="${width - 1}" height="${height - 1}" rx="18" fill="${bg}" stroke="${line}"/>
  <g font-family="system-ui, sans-serif">
    ${text(left, mobile ? 44 : 60, 'GitHub activity.', mobile ? 24 : 32, ink, 700)}
    ${text(right, mobile ? 43 : 57, 'Past year', 15, dim, 500, 'end')}
    ${values}
    ${rule(mobile ? 191 : 164)}
    ${text(left, mobile ? 215 : 193, 'Weekly contributions', 15, dim)}
    ${bars}
${mobile ? rule(293) : ''}
    ${text(start, mobile ? 319 : 193, 'Programming languages', 15, dim)}
    ${text(right, mobile ? 319 : 193, 'By bytes', 13, dim, 500, 'end')}
    ${languages}
    ${text(start, mobile ? 502 : 377, 'HilFing + Mint-Enterprises · ' + asOf, 13, dim)}
  </g>
</svg>\n`;
}

const root = dirname(dirname(fileURLToPath(import.meta.url)));
mkdirSync(join(root, 'assets'), { recursive: true });
writeFileSync(join(root, 'assets', 'telemetry.svg'), render(carbon));
writeFileSync(join(root, 'assets', 'telemetry-light.svg'), render(ivory));
writeFileSync(join(root, 'assets', 'telemetry-mobile.svg'), render(carbon, true));
console.log(`Activity updated through ${days.at(-1).date} · ${totalContribs} contributions`);
