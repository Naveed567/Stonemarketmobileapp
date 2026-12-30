/**
 * Keeps the public part of the query cache on disk (one JSON file in the
 * app's cache folder): restored before the first screen, rewritten a few
 * seconds after the cache changes. Restored data is "stale", so every screen
 * refetches as soon as there is a connection. Never throws.
 */
import { dehydrate, hydrate, type QueryClient } from '@tanstack/react-query';
import { File, Paths } from 'expo-file-system';

import { logger } from '@/lib/logger';

import { SNAPSHOT_MAX_BYTES, makeSnapshot, shouldPersistKey, usableState } from './persist.logic';

const FILE_NAME = 'sm-query-cache.json';
const WRITE_DELAY_MS = 4000;

const cacheFile = (): File => new File(Paths.cache, FILE_NAME);

/** Puts the stored public data back into the client. Call once, before the first screen renders. */
export const restoreQueryCache = async (client: QueryClient, appVersion: string, now: number = Date.now()): Promise<void> => {
  try {
    const file = cacheFile();
    if (!file.exists) return;
    const state = usableState(await file.text(), appVersion, now);
    if (state) hydrate(client, state);
    else file.delete();
  } catch (e) {
    logger.debug('query cache: could not restore', { error: String(e) });
  }
};

const write = (client: QueryClient, appVersion: string): void => {
  try {
    const state = dehydrate(client, {
      shouldDehydrateQuery: (query) => query.state.status === 'success' && shouldPersistKey(query.queryKey),
      shouldDehydrateMutation: () => false,
    });
    const text = JSON.stringify(makeSnapshot(state, appVersion, Date.now()));
    if (text.length > SNAPSHOT_MAX_BYTES) return;
    const file = cacheFile();
    if (!file.exists) file.create({ overwrite: true, intermediates: true });
    file.write(text);
  } catch (e) {
    logger.debug('query cache: could not write', { error: String(e) });
  }
};

/** Starts writing the cache after changes (debounced). Returns the stop function. */
export const persistQueryCache = (client: QueryClient, appVersion: string): (() => void) => {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const unsubscribe = client.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' && event.type !== 'removed') return;
    if (event.type === 'updated' && event.action.type !== 'success') return;
    if (!shouldPersistKey(event.query.queryKey)) return;
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      write(client, appVersion);
    }, WRITE_DELAY_MS);
  });
  return () => {
    unsubscribe();
    if (timer) clearTimeout(timer);
  };
};
