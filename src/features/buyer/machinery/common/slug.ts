/**
 * URL helpers the three sections share (machinery, blocks, supplies). Pure —
 * tested in slug.test.ts. The rules equal the buyer site's: a detail slug ends
 * in the 24-hex id, a city slug is the lower-cased city with dashes.
 */
export type RouteParams = Record<string, string | string[] | undefined>;

/** "/machinery/bridge-saw-cutting-6b07…d3" → the id (the words before it are decoration). */
export const idFromSlug = (param: string | string[] | null | undefined): string | null =>
  /([a-f0-9]{24})$/.exec(String((Array.isArray(param) ? param[0] : param) ?? ''))?.[1] ?? null;

/** One trimmed value of a route / query param (expo-router gives string | string[]). */
export const oneParam = (params: RouteParams, key: string): string => {
  const raw = params[key];
  return String((Array.isArray(raw) ? raw[0] : raw) ?? '').trim();
};

export const citySlug = (city: string): string => city.trim().toLowerCase().replace(/\s+/g, '-');

/** The city whose slug is `slug`, from the cities that really have stock. */
export const cityFromSlug = (slug: string, cities: readonly string[]): string | null => cities.find((c) => citySlug(c) === slug.toLowerCase()) ?? null;

/** "lahore" → "Lahore", "dera-ghazi-khan" → "Dera Ghazi Khan" (shown while the real name loads). */
export const cityNameGuess = (slug: string): string =>
  slug
    .split('-')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

/** A stable key of the params a filter model reads — changes only when one of those values changes. */
export const paramsKey = (params: RouteParams, keys: readonly string[]): string => keys.map((k) => `${k}=${oneParam(params, k)}`).join('&');

export const plural = (n: number, one: string, many: string = `${one}s`): string => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

/** A positive whole number from typed text, or null ("12" → 12, "0", "abc", "" → null). */
export const positiveInt = (raw: string | number | null | undefined, max = 1_000_000): number | null => {
  const n = typeof raw === 'number' ? raw : parseInt(String(raw ?? '').replace(/[,\s]/g, ''), 10);
  return Number.isFinite(n) && n >= 1 && n <= max ? Math.floor(n) : null;
};
