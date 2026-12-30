import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/api';
import { privateKey, useIsSignedIn } from '@/session';

import { blockRow, enabledVerticals, machineryRow, threadRow, type InquiryRow, type SectionFlags } from './list-model';
import type { BlockLead, InquiryMessage, InquiryVertical, MachineryLead, ThreadInquiry } from './types';

/** The lists are re-read this often while the tab is in front (a notification refetches them at once). */
export const LIST_POLL_MS = 45_000;
/** A thread is re-read this often while its screen is in front. */
export const THREAD_POLL_MS = 20_000;

export const inquiryKeys = {
  /** Every inquiry list / thread of the buyer, all sections — a new inquiry or message invalidates this prefix. */
  all: () => privateKey('buyer', 'inquiries'),
  list: (vertical: InquiryVertical) => privateKey('buyer', 'inquiries', 'list', vertical),
  thread: (id: string) => privateKey('buyer', 'inquiries', 'stone', id),
};

/** One section's list, already folded into rows. All five routes answer `{ success, inquiries: [...] }`, capped (100), newest activity first. */
const fetchRows = async (vertical: InquiryVertical, signal: AbortSignal): Promise<InquiryRow[]> => {
  switch (vertical) {
    case 'stone':
      return ((await api.get<{ inquiries?: ThreadInquiry[] }>('/api/inquiries', { auth: 'buyer', signal })).inquiries ?? []).map((i) => threadRow('stone', i));
    case 'furniture':
      return ((await api.get<{ inquiries?: ThreadInquiry[] }>('/api/furniture/inquiries', { auth: 'buyer', signal })).inquiries ?? []).map((i) => threadRow('furniture', i));
    case 'supplies':
      return ((await api.get<{ inquiries?: ThreadInquiry[] }>('/api/supplies/inquiries', { auth: 'buyer', signal })).inquiries ?? []).map((i) => threadRow('supplies', i));
    case 'machinery':
      return ((await api.get<{ inquiries?: MachineryLead[] }>('/api/machinery/my-inquiries', { auth: 'buyer', signal })).inquiries ?? []).map(machineryRow);
    case 'blocks':
      return ((await api.get<{ inquiries?: BlockLead[] }>('/api/blocks/my-inquiries', { auth: 'buyer', signal })).inquiries ?? []).map(blockRow);
  }
};

export interface BuyerInquiries {
  /** Sections asked for (stone + every section whose flag is on). */
  verticals: InquiryVertical[];
  /** One list per section, in the order of `verticals`; undefined until it loaded (or when it failed). */
  lists: (InquiryRow[] | undefined)[];
  /** Nothing has loaded yet. */
  isPending: boolean;
  /** The stone list failed and nothing else is there to show. */
  error: unknown;
  /** Sections that failed while others loaded — the list is incomplete. */
  failed: InquiryVertical[];
  isRefetching: boolean;
  refetch: () => Promise<unknown>;
}

/**
 * The buyer's inquiries of every enabled section, one request each (a section
 * whose flag is off answers 404, so it is never asked). `live` = the screen is
 * in front (polls).
 */
export const useBuyerInquiries = (flags: SectionFlags, live: boolean): BuyerInquiries => {
  const signedIn = useIsSignedIn('buyer');
  const verticals = enabledVerticals(flags);
  const results = useQueries({
    queries: verticals.map((vertical) => ({
      queryKey: inquiryKeys.list(vertical),
      enabled: signedIn,
      refetchInterval: live ? LIST_POLL_MS : (false as const),
      queryFn: ({ signal }: { signal: AbortSignal }) => fetchRows(vertical, signal),
    })),
  });
  const lists = results.map((r) => r.data);
  const loadedAny = lists.some((rows) => rows !== undefined);
  const failed = verticals.filter((_, i) => results[i]?.isError && lists[i] === undefined);
  const settled = results.every((r) => !r.isPending);
  return {
    verticals,
    lists,
    isPending: !loadedAny && !settled,
    error: !loadedAny && settled ? (results.find((r) => r.isError)?.error ?? null) : null,
    failed: loadedAny ? failed : [],
    isRefetching: results.some((r) => r.isRefetching),
    refetch: () => Promise.all(results.map((r) => r.refetch())),
  };
};

/** A stone inquiry thread of the signed-in buyer (`GET /api/inquiries/:id` — all messages, oldest first); polls while `live`. */
export const useInquiryThread = (id: string | null, live: boolean) => {
  const signedIn = useIsSignedIn('buyer');
  return useQuery({
    queryKey: inquiryKeys.thread(id ?? ''),
    enabled: signedIn && !!id,
    refetchInterval: live ? THREAD_POLL_MS : false,
    queryFn: async ({ signal }) => (await api.get<{ inquiry: ThreadInquiry }>(`/api/inquiries/${id}`, { auth: 'buyer', signal })).inquiry,
  });
};

/** `POST /api/inquiries/:id/messages { body }` → `{ message }`; a closed inquiry answers 400 "This inquiry is closed". */
export const useSendInquiryMessage = (id: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => api.post<{ message: InquiryMessage }>(`/api/inquiries/${id}/messages`, { auth: 'buyer', body: { body } }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: inquiryKeys.thread(id) });
      void queryClient.invalidateQueries({ queryKey: inquiryKeys.list('stone') });
    },
  });
};
