import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';

import { api, errorMessage } from '@/api';
import { listingKeys } from '@/features/listings/api';
import type { ListingDetail, PublicListing } from '@/features/listings/types';
import { haptic } from '@/lib/haptics';
import { privateKey, useIsSignedIn } from '@/session';
import { showToast } from '@/ui';

import { applySaved, isSavedIn, positionOf, rollbackSaved, savedToastText } from './saved-set';

/** The buyer's saved listings — private, removed on sign-out with every other `privateKey` entry. */
export const savedKey = () => privateKey('buyer', 'saved');

/** `GET /api/listings/saved/mine` — live listings the buyer saved, newest first (not paged). */
export const useSavedListings = () => {
  const signedIn = useIsSignedIn('buyer');
  return useQuery({
    queryKey: savedKey(),
    enabled: signedIn,
    staleTime: 60_000,
    queryFn: async ({ signal }) => (await api.get<{ listings?: PublicListing[] }>('/api/listings/saved/mine', { auth: 'buyer', signal })).listings ?? [],
  });
};

/**
 * Whether the signed-in buyer saved a listing. `fallback` is the detail
 * payload's own `saved`, used until the list has loaded. `ready` is false
 * while a signed-in buyer's list is still loading (the heart waits).
 */
export const useIsSaved = (listingId: string, fallback = false): { saved: boolean; ready: boolean; signedIn: boolean } => {
  const signedIn = useIsSignedIn('buyer');
  const { data } = useSavedListings();
  return { saved: signedIn && isSavedIn(data, listingId, fallback), ready: !signedIn || data !== undefined, signedIn };
};

interface ToggleInput {
  listing: PublicListing;
  saved: boolean;
  /** Offer "Undo" on the toast (the Saved tab, where the card disappears). */
  undoable?: boolean;
}

/**
 * Save / unsave (`POST` / `DELETE /api/listings/:id/save`), optimistic: the
 * list in the cache changes at once and is put back if the API refuses.
 * A plain function (not tied to a mounted component) so "Undo" still works
 * after the card that offered it has left the screen.
 */
const runToggle = async (queryClient: QueryClient, { listing, saved, undoable }: ToggleInput): Promise<void> => {
  const patchDetail = (value: boolean) => queryClient.setQueryData<ListingDetail>(listingKeys.detail(listing.id, true), (old) => (old ? { ...old, saved: value } : old));
  await queryClient.cancelQueries({ queryKey: savedKey() });
  const previousIndex = positionOf(queryClient.getQueryData<PublicListing[]>(savedKey()), listing.id);
  queryClient.setQueryData<PublicListing[]>(savedKey(), (old) => applySaved(old, listing, saved));
  patchDetail(saved);
  try {
    if (saved) await api.post(`/api/listings/${listing.id}/save`, { auth: 'buyer' });
    else await api.delete(`/api/listings/${listing.id}/save`, { auth: 'buyer' });
    showToast({
      kind: 'success',
      message: savedToastText(saved),
      ...(undoable && !saved ? { actionLabel: 'Undo', onAction: () => void runToggle(queryClient, { listing, saved: true }) } : {}),
    });
  } catch (error) {
    queryClient.setQueryData<PublicListing[]>(savedKey(), (old) => rollbackSaved(old, listing, previousIndex));
    patchDetail(!saved);
    haptic('error');
    showToast({ kind: 'error', message: errorMessage(error) });
  } finally {
    void queryClient.invalidateQueries({ queryKey: savedKey() });
  }
};

/** The mutation behind the heart; `isPending` blocks a second tap on the same control. Never rejects — failures are toasted and rolled back. */
export const useToggleSaved = () => {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (input: ToggleInput) => runToggle(queryClient, input) });
};
