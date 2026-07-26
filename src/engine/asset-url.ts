/** Cache-bust query for stable public/ asset URLs. Keep tiny — imported by sprites + UI. */
export const ASSET_CACHE_VER = '20260727b';

export function assetUrl(path: string): string {
  if (!path || path.startsWith('data:') || path.includes('://')) return path;
  if (path.includes(`v=${ASSET_CACHE_VER}`)) return path;
  const join = path.includes('?') ? '&' : '?';
  return `${path}${join}v=${ASSET_CACHE_VER}`;
}
