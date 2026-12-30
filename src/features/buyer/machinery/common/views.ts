import { api } from '@/api';
import { STORAGE_KEYS, secureStorage } from '@/lib/storage';

let visitorId: Promise<string> | null = null;
/** The install's anonymous visitor id — the SAME stored value the stone listing screen uses. */
const getVisitorId = (): Promise<string> => {
  visitorId ??= (async () => {
    const stored = await secureStorage.get(STORAGE_KEYS.visitorId);
    if (stored) return stored;
    const fresh = `m-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
    await secureStorage.set(STORAGE_KEYS.visitorId, fresh);
    return fresh;
  })();
  return visitorId;
};

/**
 * Counts a detail-page view of a section item (`POST /api/stats/view` — the
 * counter behind the seller's "Views"). Fire-and-forget; the API dedupes one
 * visitor per item per 30 minutes and counts live items only.
 */
export const recordSectionView = (vertical: 'machinery' | 'blocks' | 'supplies' | 'services', listingId: string): void => {
  void getVisitorId()
    .then((id) => api.post('/api/stats/view', { auth: 'none', body: { vertical, listingId, visitorId: id }, timeoutMs: 8000 }))
    .catch(() => undefined);
};
