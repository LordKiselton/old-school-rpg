/** Cache-bust query for stable public/ asset URLs. Keep tiny — imported by sprites + UI. */
export const ASSET_CACHE_VER = '20260727d';

const PUBLIC_BASE = import.meta.env.BASE_URL || '/';

/** Root-relative public path → base-aware URL (required for Electron file:// and Vite base './'). */
export function withPublicBase(path: string): string {
  if (!path || path.startsWith('data:') || path.includes('://')) return path;
  if (!path.startsWith('/')) return path;
  const base = PUBLIC_BASE.endsWith('/') ? PUBLIC_BASE : `${PUBLIC_BASE}/`;
  return `${base}${path.slice(1)}`;
}

/** Normalize to `/sprites/...` for path-kind checks after base resolution. */
export function assetPathKey(url: string): string {
  const bare = (url.split('?')[0] ?? url).replace(/\\/g, '/');
  if (bare.startsWith('/')) return bare;
  if (bare.startsWith('./')) return `/${bare.slice(2)}`;
  return bare.startsWith('sprites/') ? `/${bare}` : bare;
}

export function assetUrl(path: string): string {
  if (!path || path.startsWith('data:') || path.includes('://')) return path;
  const resolved = withPublicBase(path);
  if (resolved.includes(`v=${ASSET_CACHE_VER}`)) return resolved;
  const join = resolved.includes('?') ? '&' : '?';
  return `${resolved}${join}v=${ASSET_CACHE_VER}`;
}
