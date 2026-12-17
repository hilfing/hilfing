import { snapshot, publish, parseCounters } from './automint.mjs';
import { readFileSync } from 'node:fs';

async function get(url, accept) {
  const response = await fetch(url, {
    headers: {
      'User-Agent': 'HilFing-Profile/1.0 (+https://github.com/hilfing/hilfing)',
      Accept: accept,
    },
    signal: AbortSignal.timeout(20000),
    redirect: 'error',
  });
  if (!response.ok) throw Error(new URL(url).hostname + ' returned ' + response.status);
  return response;
}

async function refresh() {
  try {
    const data = await (await get('https://hilfing.dev/api/automint', 'application/json')).json();
    return snapshot(data);
  } catch (error) {
    console.warn(error.message + '. Checking public AutoMint counters.');
    const response = await get('https://automint.online/', 'text/html');
    const data = parseCounters(await response.text());
    return snapshot({ ...data, checked: response.headers.get('date') || new Date().toISOString() });
  }
}

const totals = await refresh();
const previous = JSON.parse(readFileSync('scripts/totals.json', 'utf8'));
if (totals.date < previous.date) throw Error('Older observation received');
publish(totals);
console.log('AutoMint totals updated through ' + totals.date + ' UTC');
