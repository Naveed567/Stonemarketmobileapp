/**
 * Seller block-lot routes (`/api/blocks`, web repo
 * `apps/api/src/modules/blocks/blocks.router.ts`; `/api/import` is an alias).
 * A seller can list, read, create, update, submit and delete — there is NO
 * seller archive / restore route and NO seller route for the quote requests
 * (counts only).
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/api';
import { MEDIA_POLL_MS, mediaIsSettling } from '@/features/media';
import { privateKey } from '@/session';

import { statsKey } from '../stats';
import type { BlockPayload } from './model';
import type { BlockRow } from './types';

export const blockKeys = {
  all: privateKey('seller', 'blocks'),
  list: privateKey('seller', 'blocks', 'list'),
  one: (id: string) => privateKey('seller', 'blocks', 'one', id),
};

export const useMyBlocks = () =>
  useQuery({
    queryKey: blockKeys.list,
    queryFn: async (): Promise<BlockRow[]> => (await api.get<{ listings?: BlockRow[] }>('/api/blocks/mine', { auth: 'seller' })).listings ?? [],
  });

/** One lot with its media; polls while a video is uploading / encoding. */
export const useBlock = (id: string | null) =>
  useQuery({
    queryKey: blockKeys.one(id ?? 'new'),
    enabled: !!id,
    queryFn: async (): Promise<BlockRow> => (await api.get<{ listing: BlockRow }>(`/api/blocks/mine/${id}`, { auth: 'seller' })).listing,
    refetchInterval: (query) => (mediaIsSettling(query.state.data?.media) ? MEDIA_POLL_MS : false),
  });

/** `POST /api/blocks` (no id → a new draft) or `PUT /api/blocks/:id`. */
export const useSaveBlock = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, body }: { id: string | null; body: BlockPayload }): Promise<BlockRow> =>
      id
        ? (await api.put<{ listing: BlockRow }>(`/api/blocks/${id}`, { body, auth: 'seller' })).listing
        : (await api.post<{ listing: BlockRow }>('/api/blocks', { body, auth: 'seller' })).listing,
    onSuccess: (row) => {
      // The PUT answer carries media; the POST answer is the bare document (a new draft has none).
      client.setQueryData<BlockRow>(blockKeys.one(row.id), (old) => ({ ...old, ...row, media: row.media ?? old?.media ?? [] }));
      void client.invalidateQueries({ queryKey: blockKeys.list });
    },
  });
};

/** `POST /api/blocks/:id/submit` — draft / rejected → pending_review; refused without a video. */
export const useSubmitBlock = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: string): Promise<BlockRow> => (await api.post<{ listing: BlockRow }>(`/api/blocks/${id}/submit`, { auth: 'seller' })).listing,
    onSuccess: () => client.invalidateQueries({ queryKey: blockKeys.all }),
  });
};

/** `DELETE /api/blocks/:id` — any status; removes the lot, its media and its quote-request records. */
export const useDeleteBlock = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: string): Promise<void> => {
      await api.delete(`/api/blocks/${id}`, { auth: 'seller' });
    },
    onSuccess: (_void, id) => {
      client.removeQueries({ queryKey: blockKeys.one(id) });
      void client.invalidateQueries({ queryKey: blockKeys.list });
      void client.invalidateQueries({ queryKey: statsKey('blocks') });
    },
  });
};
