/**
 * Counts a detail-page view of a section item (`POST /api/stats/view` — the
 * counter behind the seller's "Views"). Same request and the same anonymous
 * install id as `recordListingView` does for stone; `vertical` picks the
 * section ("furniture" by piece id, "services" by provider id).
 * Fire-and-forget: the API dedupes one visitor per item per 30 minutes and
 * counts live items only.
 */
import { api } from '@/api';
import { STORAGE_KEYS, secureStorage } from '@/lib/storage';

let visitorId: Promise<string> | null = null;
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

export const recordSectionView = (vertical: 'furniture' | 'services', itemId: string): void => {
  void getVisitorId()
    .then((id) => api.post('/api/stats/view', { auth: 'none', body: { vertical, listingId: itemId, visitorId: id }, timeoutMs: 8000 }))
    .catch(() => undefined);
};
