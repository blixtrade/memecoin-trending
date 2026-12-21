// Zero-key public fallback using DexScreener top boosted Solana tokens.
export async function freeTrending({ limit = 20, timeoutMs = 15000 } = {}) {
  const res = await fetch('https://api.dexscreener.com/token-boosts/top/v1', {
    headers: { accept: 'application/json', 'user-agent': 'blixtrade-oss' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`DexScreener HTTP ${res.status}`);
  const boosts = (await res.json()) || [];
  const mints = [...new Set(boosts.filter((b) => b.chainId === 'solana' && b.tokenAddress).map((b) => b.tokenAddress))].slice(0, Math.min(30, limit));
  if (!mints.length) return { coins: [], source: 'dexscreener' };
  const pr = await fetch('https://api.dexscreener.com/latest/dex/tokens/' + mints.join(','), {
    headers: { accept: 'application/json', 'user-agent': 'blixtrade-oss' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  const pj = pr.ok ? await pr.json() : { pairs: [] };
  const best = new Map();
  for (const p of pj.pairs || []) {
    if (p.chainId !== 'solana' || !p.baseToken?.address) continue;
    const prev = best.get(p.baseToken.address);
    if (!prev || (p.liquidity?.usd || 0) > (prev.liquidity?.usd || 0)) best.set(p.baseToken.address, p);
  }
  const coins = mints.map((m) => {
    const p = best.get(m);
    return {
      mint: m,
      symbol: p?.baseToken?.symbol || m.slice(0, 6),
      price_usd: p?.priceUsd != null ? Number(p.priceUsd) : null,
      price_change_1h_pct: p?.priceChange?.h1 != null ? Number(p.priceChange.h1) : null,
      price_change_24h_pct: p?.priceChange?.h24 != null ? Number(p.priceChange.h24) : null,
      market_cap_usd: p?.marketCap ?? p?.fdv ?? null,
      volume_24h_usd: p?.volume?.h24 ?? null,
    };
  });
  return { coins, source: 'dexscreener' };
}
