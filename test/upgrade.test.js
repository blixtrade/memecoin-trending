import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { call, MemecoinApiError } from '../lib/client.js';

test('CLI --version and -v print package version without an API key', () => {
  const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const cli = fileURLToPath(new URL('../cli.js', import.meta.url));
  const env = { ...process.env };
  delete env.MEMECOINAPI_KEY;
  for (const flag of ['--version', '-v']) {
    const r = spawnSync(process.execPath, [cli, flag], { encoding: 'utf8', env });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout.trim(), version);
  }
});

test('client supports baseUrl override and opt-in GET retry on 503', async () => {
  const origFetch = globalThis.fetch;
  let attempts = 0;
  globalThis.fetch = async (url) => {
    attempts++;
    assert.ok(String(url).startsWith('https://proxy.example.test/v1/test'));
    if (attempts === 1) return new Response(JSON.stringify({ error: { message: 'busy' } }), { status: 503 });
    return new Response(JSON.stringify({ data: { ok: true } }), { status: 200 });
  };
  try {
    const data = await call('/v1/test', { key: 'test_key', baseUrl: 'https://proxy.example.test/', retry: 1, baseDelayMs: 1 });
    assert.deepEqual(data, { ok: true });
    assert.equal(attempts, 2);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('MemecoinApiError serializes cleanly with toJSON()', () => {
  const err = new MemecoinApiError('rate limited', 429, 'rate_limit', 5);
  assert.deepEqual(err.toJSON(), { name: 'MemecoinApiError', message: 'rate limited', status: 429, code: 'rate_limit', retryAfter: 5 });
});

test('--free fetches trending Solana tokens from DexScreener without an API key', async () => {
  const prevKey = process.env.MEMECOINAPI_KEY;
  const origFetch = globalThis.fetch;
  delete process.env.MEMECOINAPI_KEY;
  globalThis.fetch = async (url) => {
    if (String(url).includes('token-boosts')) return new Response(JSON.stringify([{ chainId: 'solana', tokenAddress: 'Mint111111111111111111111111111111111111111' }]), { status: 200 });
    return new Response(JSON.stringify({ pairs: [{ chainId: 'solana', baseToken: { address: 'Mint111111111111111111111111111111111111111', symbol: 'HOT' }, priceUsd: '0.02', priceChange: { h1: 12, h24: 50 }, marketCap: 500000, volume: { h24: 120000 }, liquidity: { usd: 40000 } }] }), { status: 200 });
  };
  try {
    const { run } = await import('../index.js');
    const out = await run({ _: [], free: true, limit: '5' });
    assert.equal(out.data.coins[0].symbol, 'HOT');
    assert.equal(out.data.source, 'dexscreener');
  } finally {
    globalThis.fetch = origFetch;
    if (prevKey !== undefined) process.env.MEMECOINAPI_KEY = prevKey;
  }
});
