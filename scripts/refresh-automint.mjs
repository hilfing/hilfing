import { snapshot, publish } from './automint.mjs';
import { readFileSync } from 'node:fs';

const response = await fetch('https://hilfing.dev/api/automint', {
  signal: AbortSignal.timeout(20000),
  redirect: 'error',
});
if (!response.ok) throw Error('Portfolio returned ' + response.status);
const totals = snapshot(await response.json());
const previous = JSON.parse(readFileSync('scripts/totals.json', 'utf8'));
if (totals.date < previous.date) throw Error('Older observation received');
publish(totals);
console.log('AutoMint totals updated through ' + totals.date + ' UTC');
