// Only language totals leave the local gh session. No repository names or source are requested.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const query = `query($owner: String!, $cursor: String) {
  repositoryOwner(login: $owner) {
    repositories(first: 50, after: $cursor, ownerAffiliations: OWNER, isFork: false) {
      totalCount
      pageInfo { hasNextPage endCursor }
      nodes {
        isPrivate
        languages(first: 100) {
          totalSize
          pageInfo { hasNextPage }
          edges { size node { name } }
        }
      }
    }
  }
}`;

export function github(query, variables = {}) {
  // gh uses the signed-in account locally and GH_TOKEN in Actions.
  const input = JSON.stringify({ query, variables });
  let result;
  try {
    result = JSON.parse(
      execFileSync('gh', ['api', 'graphql', '--input', '-'], {
        input,
        encoding: 'utf8',
        stdio: 'pipe',
        timeout: 60000,
        maxBuffer: 8 * 1024 * 1024,
      }),
    );
  } catch {
    throw new Error('GitHub query failed. Check gh access and rate limits.');
  }
  if (result.errors?.length || !result.data) throw new Error('Incomplete GitHub response');
  return result.data;
}

// Explicit allowlist keeps templates (including Vue and Mako), styles and markup
// out of both the visible rows and the denominator.
const programming = new Set([
  'Batchfile',
  'C',
  'C#',
  'C++',
  'Dart',
  'Elixir',
  'Go',
  'Java',
  'JavaScript',
  'Kotlin',
  'Lua',
  'NSIS',
  'Objective-C',
  'PHP',
  'PLpgSQL',
  'PowerShell',
  'Python',
  'R',
  'Ruby',
  'Rust',
  'Scala',
  'Shell',
  'Solidity',
  'Swift',
  'TypeScript',
  'Zig',
]);

export function languages(request = github) {
  const bytes = new Map();
  let total = 0;
  for (const owner of ['hilfing', 'Mint-Enterprises']) {
    let cursor = null,
      count = 0,
      privateAccess = false;
    do {
      const page = request(query, { owner, cursor }).repositoryOwner.repositories;
      for (const repo of page.nodes) {
        count++;
        privateAccess ||= repo.isPrivate;
        const { totalSize, edges, pageInfo } = repo.languages;
        if (pageInfo.hasNextPage || edges.reduce((sum, edge) => sum + edge.size, 0) !== totalSize) {
          throw new Error('Incomplete language data');
        }
        for (const { node, size } of edges) {
          if (!programming.has(node.name)) continue;
          total += size;
          bytes.set(node.name, (bytes.get(node.name) ?? 0) + size);
        }
      }
      cursor = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
      if (!cursor && (count !== page.totalCount || !privateAccess)) {
        throw new Error('Incomplete repository access for ' + owner + '. Keeping the saved mix.');
      }
    } while (cursor);
  }
  if (!Number.isSafeInteger(total) || total <= 0) throw new Error('Missing language totals');
  const sorted = [...bytes].sort(([a, x], [b, y]) => y - x || a.localeCompare(b));
  const top = sorted.slice(0, 5);
  if (sorted.length > 5) top.push(['Other', sorted.slice(5).reduce((sum, [, size]) => sum + size, 0)]);
  // Round to tenths without leaving the displayed total above or below 100%.
  const rows = top.map(([name, size]) => ({
    name,
    units: Math.floor((size * 1000) / total),
    remainder: (size * 1000) % total,
  }));
  const extra = 1000 - rows.reduce((sum, row) => sum + row.units, 0);
  for (const row of [...rows].sort((a, b) => b.remainder - a.remainder).slice(0, extra)) row.units++;
  return rows.map(({ name, units }) => ({ name, pct: units / 10 }));
}

export function refreshLanguages() {
  const mix = languages();
  const data = { asOf: new Date().toISOString().slice(0, 10), mix };
  writeFileSync('scripts/languages.json', JSON.stringify(data, null, 2) + '\n');
  return data;
}
