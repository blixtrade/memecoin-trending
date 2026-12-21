export { freeTrending } from './lib/free.js';
import { call, addr, API, KEY_URL, MemecoinApiError } from './lib/client.js';
import { usd, pct, num, short, ago, yes, table } from './lib/format.js';
export { API, KEY_URL, MemecoinApiError };
export const LISTS = ['trending', 'gainers', 'losers', 'top-volume', 'organic'];
export const USAGE = 'Usage: memecoin-trending [' + LISTS.join('|') + '] [--window 5m|1h|6h|24h] [--chain solana] [--limit 20] [--json]';

/** One of the market lists: trending, gainers, losers, top-volume, organic. */
export function list(which = 'trending', { window = '1h', limit = 20, chain, ...o } = {}) {
  if (!LISTS.includes(which)) throw new Error('Pick one of: ' + LISTS.join(', '));
  return call('/v1/memecoin/' + which, { ...o, query: { window, limit, chain } });
}
export const trending = (o) => list('trending', o);

export const view = (d) => table(d.coins || [], [
  ['TICKER', (c) => c.symbol], ['PRICE', (c) => usd(c.price_usd)], ['1H', (c) => pct(c.price_change_1h_pct)], ['24H', (c) => pct(c.price_change_24h_pct)],
  ['MCAP', (c) => usd(c.market_cap_usd)], ['VOL 24H', (c) => usd(c.volume_24h_usd)], ['MINT', (c) => c.mint],
]);

export async function run(args) {
  if (args.free) { const { freeTrending } = await import('./lib/free.js'); const data = await freeTrending({ limit: Number(args.limit) || 20 }); return { data, text: view(data) }; }
  const data = await list(args._[0] || 'trending', { window: args.window || '1h', limit: Number(args.limit) || 20, chain: args.chain });
  return { data, text: view(data) };
}
