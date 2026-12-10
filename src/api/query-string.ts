export type QueryValue = string | number | boolean | null | undefined;
export type QueryParams = Record<string, QueryValue | readonly QueryValue[]>;

/**
 * Builds "?a=1&b=x&b=y". Arrays repeat the key (the API reads repeatable
 * filters that way); undefined, null and "" are skipped; booleans become
 * "true"/"false"; keys keep their insertion order.
 */
export const buildQuery = (params?: QueryParams | null): string => {
  if (!params) return '';
  const parts: string[] = [];
  const add = (key: string, value: QueryValue) => {
    if (value === undefined || value === null || value === '') return;
    if (typeof value === 'number' && !Number.isFinite(value)) return;
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  };
  for (const [key, value] of Object.entries(params)) {
    if (Array.isArray(value)) for (const item of value) add(key, item as QueryValue);
    else add(key, value as QueryValue);
  }
  return parts.length ? `?${parts.join('&')}` : '';
};

/** Joins the base URL and a path without doubling or dropping slashes. */
export const joinUrl = (base: string, path: string): string => {
  if (/^https?:\/\//i.test(path)) return path;
  return `${base.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
};
