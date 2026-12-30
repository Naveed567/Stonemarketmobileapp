import { useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';

import { paramsKey, type RouteParams } from './slug';

/**
 * Filter state of a section landing, seeded from the route's query params so
 * the web URL deep-links (`/blocks?origin=abroad&country=IT`). The pure model
 * of each section does the parsing; a NEW link into the mounted screen (the
 * watched params changed) replaces the state — derived during render, no effect.
 */
export function useRouteFilters<F>(keys: readonly string[], parse: (params: RouteParams) => F): [F, (next: F) => void] {
  const params = useLocalSearchParams() as RouteParams;
  const key = paramsKey(params, keys);
  const [state, setState] = useState(() => ({ key, filters: parse(params) }));
  let current = state;
  if (state.key !== key) {
    current = { key, filters: parse(params) };
    setState(current);
  }
  const setFilters = useCallback((filters: F) => setState((prev) => ({ key: prev.key, filters })), []);
  return [current.filters, setFilters];
}
