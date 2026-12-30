/**
 * What a stone slug is — decided in the app from `GET /api/stones/:slug/resolve`
 * (the buyer site's proxy does the same: alias → 301, retired / unknown → 410).
 * Pure; tested in resolve.test.ts.
 */
export const STONE_SLUG_RE = /^[a-z0-9-]{2,60}$/;
export const CITY_SLUG_RE = /^[a-z0-9-]{2,40}$/;

/** The slug as the API wants it, or null when it can never be a stone. */
export const cleanStoneSlug = (param: string | string[] | null | undefined): string | null => {
  const slug = String(Array.isArray(param) ? param[0] : (param ?? ''))
    .trim()
    .toLowerCase();
  return STONE_SLUG_RE.test(slug) ? slug : null;
};

export const cleanCitySlug = (param: string | string[] | null | undefined): string | null => {
  const slug = String(Array.isArray(param) ? param[0] : (param ?? ''))
    .trim()
    .toLowerCase();
  return CITY_SLUG_RE.test(slug) ? slug : null;
};

/** `{status:"ok", slug}` | `{status:"redirect", to}` | `{status:"gone"}`. */
export interface ResolveResponse {
  status?: string;
  slug?: string;
  to?: string;
}

export type HubResolution =
  | { kind: 'canonical'; slug: string }
  /** The slug is another stone's old name — replace the route with `to`. */
  | { kind: 'alias'; to: string }
  /** Retired or never existed — the friendly "no longer available" screen. */
  | { kind: 'gone' };

export const hubResolution = (slug: string | null, res: ResolveResponse | null | undefined): HubResolution => {
  if (!slug || !res) return { kind: 'gone' };
  if (res.status === 'ok') {
    const canonical = typeof res.slug === 'string' && STONE_SLUG_RE.test(res.slug) ? res.slug : slug;
    // The API answers "ok" only for the canonical slug; a different one is still a rename.
    return canonical === slug ? { kind: 'canonical', slug } : { kind: 'alias', to: canonical };
  }
  if (res.status === 'redirect' && typeof res.to === 'string' && STONE_SLUG_RE.test(res.to) && res.to !== slug) return { kind: 'alias', to: res.to };
  return { kind: 'gone' };
};
