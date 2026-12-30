import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/api';
import { MEDIA_POLL_MS, mediaIsSettling } from '@/features/media';
import { privateKey } from '@/session';

import { statsKey } from '../stats';
import type { ListingOp, ListingPayload, SellerListing, SellerListingBase, SellerListingRow } from './types';

/** Seller routes of `/api/listings` (a verified seller with the STONE line). */
export const listingKeys = {
  all: privateKey('seller', 'listings'),
  list: privateKey('seller', 'listings', 'list'),
  item: (id: string) => privateKey('seller', 'listings', 'item', id),
};

/** `GET /api/listings/mine` — every listing of the seller, newest change first (not paged). */
export const useMyListings = () =>
  useQuery({
    queryKey: listingKeys.list,
    queryFn: async () => (await api.get<{ listings: SellerListingRow[] }>('/api/listings/mine', { auth: 'seller' })).listings ?? [],
  });

/** `GET /api/listings/mine/:id` — polls while a video is uploading / encoding. */
export const useMyListing = (id: string | null) =>
  useQuery({
    queryKey: listingKeys.item(id ?? ''),
    enabled: !!id,
    queryFn: async () => (await api.get<{ listing: SellerListing }>(`/api/listings/mine/${id}`, { auth: 'seller' })).listing,
    refetchInterval: (query) => (mediaIsSettling(query.state.data?.media) ? MEDIA_POLL_MS : false),
  });

/** `POST /api/listings` (new draft) or `PUT /api/listings/:id`. Returns the saved row (id + status; no media). */
export const useSaveListing = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, body }: { id: string | null; body: ListingPayload }): Promise<SellerListingBase> =>
      id
        ? (await api.put<{ listing: SellerListingBase }>(`/api/listings/${id}`, { body, auth: 'seller' })).listing
        : (await api.post<{ listing: SellerListingBase }>('/api/listings', { body, auth: 'seller' })).listing,
    onSuccess: () => client.invalidateQueries({ queryKey: listingKeys.all }),
  });
};

/** `POST /api/listings/:id/{submit,archive,sold,unarchive}` · `DELETE /api/listings/:id`. */
export const useListingAction = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, op }: { id: string; op: ListingOp }): Promise<void> => {
      if (op === 'delete') await api.delete(`/api/listings/${id}`, { auth: 'seller' });
      else await api.post(`/api/listings/${id}/${op}`, { auth: 'seller' });
    },
    onSuccess: (_r, { id, op }) => {
      if (op === 'delete') client.removeQueries({ queryKey: listingKeys.item(id) });
      void client.invalidateQueries({ queryKey: statsKey('stone') });
      return client.invalidateQueries({ queryKey: op === 'delete' ? listingKeys.list : listingKeys.all });
    },
  });
};

/**
 * `GET /api/stones/colour-of?name=` — the colour of the stone hub a typed name
 * belongs to (public; a suggestion only, so a failure answers null).
 */
export const fetchColourOf = async (name: string, signal?: AbortSignal): Promise<string | null> => {
  try {
    return (await api.get<{ colour?: string | null }>('/api/stones/colour-of', { query: { name }, auth: 'none', signal })).colour ?? null;
  } catch {
    return null;
  }
};
