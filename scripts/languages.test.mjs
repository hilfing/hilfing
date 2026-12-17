import test from 'node:test';
import assert from 'node:assert/strict';
import { languages } from './languages.mjs';
function page(breakdown, { count = 1, next = null, isPrivate = true } = {}) {
  const edges = Object.entries(breakdown).map(([name, size]) => ({ size, node: { name } }));
  return {
    repositoryOwner: {
      repositories: {
        totalCount: count,
        pageInfo: { hasNextPage: !!next, endCursor: next },
        nodes: [
          {
            isPrivate,
            languages: {
              totalSize: Object.values(breakdown).reduce((a, b) => a + b, 0),
              pageInfo: { hasNextPage: false },
              edges,
            },
          },
        ],
      },
    },
  };
}
test('weights programming bytes across both owners and all pages', () => {
  const result = languages((query, { owner, cursor }) => {
    assert.match(query, /isFork: false/);
    if (owner === 'Mint-Enterprises') return page({ TypeScript: 40, HTML: 4000, Vue: 400, Mako: 220 });
    if (!cursor)
      return page({ TypeScript: 20, CSS: 380 }, { count: 2, next: 'second', isPrivate: false });
    assert.equal(cursor, 'second');
    return page({ Python: 20, Java: 20 }, { count: 2 });
  });
  assert.deepEqual(result, [
    { name: 'TypeScript', pct: 60 },
    { name: 'Java', pct: 20 },
    { name: 'Python', pct: 20 },
  ]);
});
test('rejects public-only access and incomplete language totals', () => {
  assert.throws(
    () => languages((q, { owner }) => page({ Python: 2 }, { isPrivate: owner === 'hilfing' })),
    /Mint-Enterprises/,
  );
  const partial = page({ Java: 2 });
  partial.repositoryOwner.repositories.nodes[0].languages.pageInfo.hasNextPage = true;
  assert.throws(() => languages(() => partial), /Incomplete language/);
});
test('groups the long tail and rounds to exactly 100 percent', () => {
  const mix = languages(() =>
    page({ Java: 1, JavaScript: 1, Python: 1, TypeScript: 1, Go: 1, Shell: 1, Kotlin: 1 }),
  );
  assert.equal(mix.at(-1).name, 'Other');
  assert.equal(
    mix.reduce((n, r) => n + Math.round(r.pct * 10), 0),
    1000,
  );
});
