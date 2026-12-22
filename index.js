export { freeTrending } from './lib/free.js';
import { call, addr, API, KEY_URL, MemecoinApiError } from './lib/client.js';
import { usd, pct, num, short, ago, yes, table } from './lib/format.js';
export { API, KEY_URL, MemecoinApiError };
export const LISTS = ['trending', 'gainers', 'losers', 'top-volume', 'organic'];
export const WINDOWS = ['5m', '1h', '6h', '24h'];
export const USAGE = 'Usage: memecoin-trending [' + LISTS.join('|') + '] [--window 5m|1h|6h|24h] [--chain solana] [--limit 20] [--json]';

function parseLimit(raw) {
  if (raw === undefined) return 20;
  const isValidInput = typeof raw === 'number' || (typeof raw === 'string' && raw.trim() !== '');
  const n = isValidInput ? Number(raw) : NaN;
  if (!Number.isInteger(n) || n < 1 || n > 50) {
    throw new Error(`Invalid --limit ${JSON.stringify(raw)}: must be an integer between 1 and 50`);
  }
  return n;
}

function parseWindow(raw) {
  if (raw === undefined) return '1h';
  if (typeof raw !== 'string' || !WINDOWS.includes(raw)) {
    throw new Error(`Invalid --window ${JSON.stringify(raw)}: choose one of ${WINDOWS.join(', ')}`);
  }
  return raw;
}

/** One of the market lists: trending, gainers, losers, top-volume, organic. */
export function list(which = 'trending', { window = '1h', limit = 20, chain, ...o } = {}) {
  if (!LISTS.includes(which)) throw new Error('Pick one of: ' + LISTS.join(', '));
  return call('/v1/memecoin/' + which, { ...o, query: { window: parseWindow(window), limit: parseLimit(limit), chain } });
}
export const trending = (o) => list('trending', o);

export const view = (d) => {
  if ((d.coins || []).length === 0) return 'No coins found.';
  return table(d.coins, [
    ['TICKER', (c) => c.symbol], ['PRICE', (c) => usd(c.price_usd)], ['1H', (c) => pct(c.price_change_1h_pct)], ['24H', (c) => pct(c.price_change_24h_pct)],
    ['MCAP', (c) => usd(c.market_cap_usd)], ['VOL 24H', (c) => usd(c.volume_24h_usd)], ['MINT', (c) => c.mint],
  ]);
};

export async function run(args) {
  const limit = parseLimit(args.limit);
  const window = parseWindow(args.window);
  if (args.free) { const { freeTrending } = await import('./lib/free.js'); const data = await freeTrending({ limit }); return { data, text: view(data) }; }
  const data = await list((args._ && args._[0]) || 'trending', { window, limit, chain: args.chain });
  return { data, text: view(data) };
}
