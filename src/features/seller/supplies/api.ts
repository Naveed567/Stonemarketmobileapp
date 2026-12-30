/**
 * Seller supplies routes (`/api/supplies`, web repo
 * `apps/api/src/modules/supplies/supplies.router.ts`): list, read, create,
 * update, submit, archive, unarchive, delete. The inquiries a seller sees are
 * the forwarded ones, in the seller inbox (`/dashboard/inquiries?vertical=supplies`).
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/api';
import { MEDIA_POLL_MS, mediaIsSettling } from '@/features/media';
import { privateKey } from '@/session';

import { statsKey } from '../stats';
import type { SupplyPayload } from './model';
import type { SupplyOp, SupplyRow } from './types';

export const supplyKeys = {
  all: privateKey('seller', 'supplies'),
  list: privateKey('seller', 'supplies', 'list'),
  one: (id: string) => privateKey('seller', 'supplies', 'one', id),
};

/** `GET /api/supplies/mine` — every listing of the seller, newest change first (not paged). */
export const useMySupplies = () =>
  useQuery({
    queryKey: supplyKeys.list,
    queryFn: async (): Promise<SupplyRow[]> => (await api.get<{ listings?: SupplyRow[] }>('/api/supplies/mine', { auth: 'seller' })).listings ?? [],
  });

/** `GET /api/supplies/mine/:id` — one listing with its media; polls while a video is uploading / encoding. */
export const useSupply = (id: string | null) =>
  useQuery({
    queryKey: supplyKeys.one(id ?? 'new'),
    enabled: !!id,
    queryFn: async (): Promise<SupplyRow> => (await api.get<{ listing: SupplyRow }>(`/api/supplies/mine/${id}`, { auth: 'seller' })).listing,
    refetchInterval: (query) => (mediaIsSettling(query.state.data?.media) ? MEDIA_POLL_MS : false),
  });

/** `POST /api/supplies` (no id → a new draft) or `PUT /api/supplies/:id`. */
export const useSaveSupply = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, body }: { id: string | null; body: SupplyPayload }): Promise<SupplyRow> =>
      id
        ? (await api.put<{ listing: SupplyRow }>(`/api/supplies/${id}`, { body, auth: 'seller' })).listing
        : (await api.post<{ listing: SupplyRow }>('/api/supplies', { body, auth: 'seller' })).listing,
    onSuccess: (row) => {
      // The PUT answer carries media; the POST answer is the bare document (a new draft has none).
      // Neither carries `priceLabel` / `path` — both are dropped so the screen falls back to the shared helpers.
      client.setQueryData<SupplyRow>(supplyKeys.one(row.id), (old) => ({ ...old, ...row, media: row.media ?? old?.media ?? [], priceLabel: undefined, path: undefined }));
      void client.invalidateQueries({ queryKey: supplyKeys.list });
    },
  });
};

/** `POST /api/supplies/:id/{submit,archive,unarchive}` · `DELETE /api/supplies/:id`. */
export const useSupplyAction = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, op }: { id: string; op: SupplyOp }): Promise<void> => {
      if (op === 'delete') await api.delete(`/api/supplies/${id}`, { auth: 'seller' });
      else await api.post(`/api/supplies/${id}/${op}`, { auth: 'seller' });
    },
    onSuccess: (_r, { id, op }) => {
      if (op === 'delete') client.removeQueries({ queryKey: supplyKeys.one(id) });
      void client.invalidateQueries({ queryKey: statsKey('supplies') });
      return client.invalidateQueries({ queryKey: op === 'delete' ? supplyKeys.list : supplyKeys.all });
    },
  });
};
