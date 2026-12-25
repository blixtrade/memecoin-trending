import test from 'node:test';
import assert from 'node:assert/strict';
import { run, list, view } from '../index.js';

test('view() returns a friendly empty-state message when no coins match', () => {
  assert.equal(view({ coins: [] }), 'No coins found.');
  assert.equal(view({}), 'No coins found.');
});

test('run() rejects invalid --window values before making API calls', async () => {
  for (const badWindow of ['2h', '10m', '', 'invalid']) {
    await assert.rejects(
      () => run({ _: [], window: badWindow }),
      /Invalid --window/
    );
  }
});

test('run() rejects invalid --limit values before making API calls', async () => {
  for (const badLimit of [-5, 0, 51, 1.5, 'abc', '']) {
    await assert.rejects(
      () => run({ _: [], limit: badLimit }),
      /Invalid --limit/
    );
  }
});

test('run() validates --limit even when --free is passed', async () => {
  await assert.rejects(
    () => run({ _: [], free: true, limit: 'abc' }),
    /Invalid --limit/
  );
});

test('valid --window and --limit pass validation and invoke fetch', async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = process.env.MEMECOINAPI_KEY;
  process.env.MEMECOINAPI_KEY = 'test-key';
  let capturedUrl = '';
  globalThis.fetch = async (url) => {
    capturedUrl = String(url);
    return new Response(JSON.stringify({ ok: true, data: { coins: [] }, coins: [] }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  };
  try {
    await run({ _: ['trending'], window: '6h', limit: '15' });
    assert.match(capturedUrl, /window=6h/);
    assert.match(capturedUrl, /limit=15/);

    // Defaults when omitted
    await list('gainers');
    assert.match(capturedUrl, /window=1h/);
    assert.match(capturedUrl, /limit=20/);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.MEMECOINAPI_KEY;
    else process.env.MEMECOINAPI_KEY = originalKey;
  }
});
