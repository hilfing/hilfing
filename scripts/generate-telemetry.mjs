#!/usr/bin/env node
// Regenerates the Carbon, Ivory and mobile activity panels
// from live GitHub data. Runs in CI (see .github/workflows/telemetry.yml)
// with GH_TOKEN set.

import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const LOGIN = 'hilfing';
const TOKEN = process.env.GH_TOKEN;
if (!TOKEN) {
  console.error('GH_TOKEN is required');
  process.exit(1);
}

const QUERY = `query {
  user(login: "${LOGIN}") {
    repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false) {
      totalCount
      nodes {
        stargazerCount
        languages(first: 6, orderBy: { field: SIZE, direction: DESC }) {
          edges { size node { name } }
        }
      }
    }
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
    }
  }
}`;

const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: {
    Authorization: `bearer ${TOKEN}`,
    'Content-Type': 'application/json',
    'User-Agent': `${LOGIN}-telemetry`,
  },
  body: JSON.stringify({ query: QUERY }),
});
const json = await res.json();
if (!json.data?.user) {
  console.error('GraphQL error:', JSON.stringify(json.errors ?? json).slice(0, 500));
  process.exit(1);
}

const user = json.data.user;
const calendar = user.contributionsCollection.contributionCalendar;
const days = calendar.weeks.flatMap((w) => w.contributionDays);

// -- stats ------------------------------------------------------------------
const totalContribs = calendar.totalContributions;
const stars = user.repositories.nodes.reduce((s, r) => s + r.stargazerCount, 0);
const repoCount = user.repositories.totalCount;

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

// top languages by aggregated byte size
const langBytes = new Map();
for (const repo of user.repositories.nodes) {
  for (const edge of repo.languages.edges) {
    langBytes.set(edge.node.name, (langBytes.get(edge.node.name) ?? 0) + edge.size);
  }
}
const langTotal = [...langBytes.values()].reduce((a, b) => a + b, 0) || 1;
const topLangs = [...langBytes.entries()]
  .sort((a, b) => b[1] - a[1])
  .slice(0, 5)
  .map(([name, bytes]) => ({ name, pct: (bytes / langTotal) * 100 }));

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
  const height = mobile ? 442 : 316;
  const left = mobile ? 24 : 40;
  const right = width - left;
  const text = (x, y, str, size, color = ink, weight = 500, anchor = 'start') =>
    `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" font-weight="${weight}" text-anchor="${anchor}">${esc(str)}</text>`;
  const stats = [
    [totalContribs.toLocaleString('en-US'), 'Contributions'],
    [repoCount, 'Public repos'],
    [stars, 'Stars'],
    [current + ' / ' + longest, 'Streak · current / best (days)'],
  ];
  const values = stats
    .map(([n, name], i) => {
      const x = (mobile ? [left, 210, left, 210] : [left, 268, 463, 632])[i];
      const y = (mobile ? 89 : 119) + (mobile && i >= 2 ? 62 : 0);
      return text(x, y, n, mobile ? 25 : 31, mint, 700) + text(x, y + 22, name, mobile ? 13.5 : 16, dim);
    })
    .join('\n');

  const start = mobile ? left : 562;
  const languages = topLangs
    .map(({ name, pct }, i) => {
      const y = (mobile ? 315 : 193) + i * 25;
      return (
        text(start, y, name, 15, ink, 600) +
        `<rect x="${right - 173}" y="${y - 9}" width="110" height="6" rx="3" fill="${line}"/>
      <rect x="${right - 173}" y="${y - 9}" width="${Math.max(2, pct * 1.1).toFixed(1)}" height="6" rx="3" fill="${mint}"/>` +
        text(right, y, pct.toFixed(1) + '%', 14, dim, 500, 'end')
      );
    })
    .join('\n');
  const baseline = mobile ? 280 : 291;
  const peak = Math.max(...weekly, 1);
  const chartWidth = mobile ? right - left : 461;
  const bars = weekly
    .map((n, i) => {
      const step = chartWidth / weekly.length;
      const h = Math.max(3, Math.round((n / peak) * (mobile ? 58 : 83)));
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
    ${mobile ? rule(293) : ''}${languages}
  </g>
</svg>\n`;
}

const root = dirname(dirname(fileURLToPath(import.meta.url)));
mkdirSync(join(root, 'assets'), { recursive: true });
writeFileSync(join(root, 'assets', 'telemetry.svg'), render(carbon));
writeFileSync(join(root, 'assets', 'telemetry-light.svg'), render(ivory));
writeFileSync(join(root, 'assets', 'telemetry-mobile.svg'), render(carbon, true));
console.log(`Activity updated through ${days.at(-1).date} · ${totalContribs} contributions`);
