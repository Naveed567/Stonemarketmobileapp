/**
 * Seller machinery routes (`/api/machinery`, web repo
 * `apps/api/src/modules/machinery/machinery.router.ts`). A seller can list,
 * read, create, update, submit and delete — there is NO seller archive /
 * restore route and NO seller route for the inquiries (counts only).
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/api';
import { MEDIA_POLL_MS, mediaIsSettling } from '@/features/media';
import { privateKey } from '@/session';

import { statsKey } from '../stats';
import type { MachineryPayload } from './model';
import type { MachineryRow } from './types';

export const machineryKeys = {
  all: privateKey('seller', 'machinery'),
  list: privateKey('seller', 'machinery', 'list'),
  one: (id: string) => privateKey('seller', 'machinery', 'one', id),
};

export const useMyMachinery = () =>
  useQuery({
    queryKey: machineryKeys.list,
    queryFn: async (): Promise<MachineryRow[]> => (await api.get<{ listings?: MachineryRow[] }>('/api/machinery/mine', { auth: 'seller' })).listings ?? [],
  });

/** One machine with its media; polls while a video is uploading / encoding. */
export const useMachine = (id: string | null) =>
  useQuery({
    queryKey: machineryKeys.one(id ?? 'new'),
    enabled: !!id,
    queryFn: async (): Promise<MachineryRow> => (await api.get<{ listing: MachineryRow }>(`/api/machinery/mine/${id}`, { auth: 'seller' })).listing,
    refetchInterval: (query) => (mediaIsSettling(query.state.data?.media) ? MEDIA_POLL_MS : false),
  });

/** `POST /api/machinery` (no id → a new draft) or `PUT /api/machinery/:id`. */
export const useSaveMachine = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, body }: { id: string | null; body: MachineryPayload }): Promise<MachineryRow> =>
      id
        ? (await api.put<{ listing: MachineryRow }>(`/api/machinery/${id}`, { body, auth: 'seller' })).listing
        : (await api.post<{ listing: MachineryRow }>('/api/machinery', { body, auth: 'seller' })).listing,
    onSuccess: (row) => {
      // The PUT answer carries media; the POST answer is the bare document (a new draft has none).
      client.setQueryData<MachineryRow>(machineryKeys.one(row.id), (old) => ({ ...old, ...row, media: row.media ?? old?.media ?? [] }));
      void client.invalidateQueries({ queryKey: machineryKeys.list });
    },
  });
};

/** `POST /api/machinery/:id/submit` — draft / rejected → pending_review; refused without a video. */
export const useSubmitMachine = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: string): Promise<MachineryRow> => (await api.post<{ listing: MachineryRow }>(`/api/machinery/${id}/submit`, { auth: 'seller' })).listing,
    onSuccess: () => client.invalidateQueries({ queryKey: machineryKeys.all }),
  });
};

/** `DELETE /api/machinery/:id` — any status; removes the machine, its media and its inquiry records. */
export const useDeleteMachine = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: string): Promise<void> => {
      await api.delete(`/api/machinery/${id}`, { auth: 'seller' });
    },
    onSuccess: (_void, id) => {
      client.removeQueries({ queryKey: machineryKeys.one(id) });
      void client.invalidateQueries({ queryKey: machineryKeys.list });
      void client.invalidateQueries({ queryKey: statsKey('machinery') });
    },
  });
};
