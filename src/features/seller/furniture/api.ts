import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/api';
import { MEDIA_POLL_MS, mediaIsSettling } from '@/features/media';
import { privateKey } from '@/session';

import { statsKey } from '../stats';
import type { FurnitureBase, FurnitureListRow, FurnitureOp, FurniturePayload, FurnitureRow } from './types';

/** Seller routes of `/api/furniture` (every verified seller while the furniture flag is on). */
export const furnitureKeys = {
  all: privateKey('seller', 'furniture'),
  list: privateKey('seller', 'furniture', 'list'),
  item: (id: string) => privateKey('seller', 'furniture', 'item', id),
};

/** `GET /api/furniture/mine` — every piece of the seller, newest change first (not paged). */
export const useFurnitureList = () =>
  useQuery({
    queryKey: furnitureKeys.list,
    queryFn: async () => (await api.get<{ listings: FurnitureListRow[] }>('/api/furniture/mine', { auth: 'seller' })).listings ?? [],
  });

/** `GET /api/furniture/mine/:id` — polls while a video is uploading / encoding. */
export const useFurnitureItem = (id: string | null) =>
  useQuery({
    queryKey: furnitureKeys.item(id ?? ''),
    enabled: !!id,
    queryFn: async () => (await api.get<{ listing: FurnitureRow }>(`/api/furniture/mine/${id}`, { auth: 'seller' })).listing,
    refetchInterval: (query) => (mediaIsSettling(query.state.data?.media) ? MEDIA_POLL_MS : false),
  });

/** `POST /api/furniture` (new draft) or `PUT /api/furniture/:id`. Returns the saved row (id + status). */
export const useSaveFurniture = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, body }: { id: string | null; body: FurniturePayload }): Promise<FurnitureBase> =>
      id
        ? (await api.put<{ listing: FurnitureRow }>(`/api/furniture/${id}`, { body, auth: 'seller' })).listing
        : (await api.post<{ listing: FurnitureBase }>('/api/furniture', { body, auth: 'seller' })).listing,
    onSuccess: () => client.invalidateQueries({ queryKey: furnitureKeys.all }),
  });
};

/** `POST /api/furniture/:id/{submit,archive,sold,unarchive}` · `DELETE /api/furniture/:id`. */
export const useFurnitureAction = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, op }: { id: string; op: FurnitureOp }): Promise<void> => {
      if (op === 'delete') await api.delete(`/api/furniture/${id}`, { auth: 'seller' });
      else await api.post(`/api/furniture/${id}/${op}`, { auth: 'seller' });
    },
    onSuccess: (_r, { id, op }) => {
      if (op === 'delete') client.removeQueries({ queryKey: furnitureKeys.item(id) });
      void client.invalidateQueries({ queryKey: statsKey('furniture') });
      return client.invalidateQueries({ queryKey: op === 'delete' ? furnitureKeys.list : furnitureKeys.all });
    },
  });
};
