/**
 * Seller inquiry threads — `/api/inquiries`, `/api/furniture/inquiries`,
 * `/api/supplies/inquiries` (same four routes each). The API returns only
 * threads StoneMarket has forwarded to this seller. No paging (max 100), no
 * unread markers: lists and threads are polled while in front and refetched
 * at once when a notification arrives. Opening a thread marks the other
 * parties' messages read on the server.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/api';
import { privateKey } from '@/session';

import { inquiryApiBase } from './model';
import type { InquiryMessage, InquiryVertical, SellerInquiry } from './types';

/** The web polls its list every 10 s; the app relies on the notification stream and keeps this as the slow fallback. */
export const LIST_POLL_MS = 45_000;
export const THREAD_POLL_MS = 20_000;

export const sellerInquiryKeys = {
  /** Every list and thread, all sections — a notification or a sent message invalidates this prefix. */
  all: privateKey('seller', 'inquiries'),
  list: (vertical: InquiryVertical) => privateKey('seller', 'inquiries', 'list', vertical),
  thread: (vertical: InquiryVertical, id: string) => privateKey('seller', 'inquiries', 'thread', vertical, id),
};

/** `GET <base>` → `{ success, inquiries }` — forwarded threads, newest activity first, last message only. `live` = the screen is in front. */
export const useSellerInquiries = (vertical: InquiryVertical, live: boolean) =>
  useQuery({
    queryKey: sellerInquiryKeys.list(vertical),
    refetchInterval: live ? LIST_POLL_MS : false,
    queryFn: async ({ signal }): Promise<SellerInquiry[]> => (await api.get<{ inquiries?: SellerInquiry[] }>(inquiryApiBase(vertical), { auth: 'seller', signal })).inquiries ?? [],
  });

/** `GET <base>/:id` → `{ success, inquiry }` (all messages, oldest first). 404 "Inquiry not found", 403 "Not your inquiry" / "This inquiry has not been forwarded to you". */
export const useSellerInquiry = (vertical: InquiryVertical, id: string | null, live: boolean) =>
  useQuery({
    queryKey: sellerInquiryKeys.thread(vertical, id ?? ''),
    enabled: !!id,
    refetchInterval: live ? THREAD_POLL_MS : false,
    queryFn: async ({ signal }): Promise<SellerInquiry> => (await api.get<{ inquiry: SellerInquiry }>(`${inquiryApiBase(vertical)}/${id}`, { auth: 'seller', signal })).inquiry,
  });

/** `POST <base>/:id/messages { body }` → `{ success, message }`; a closed thread answers 400 "This inquiry is closed". */
export const useSendSellerMessage = (vertical: InquiryVertical, id: string) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (body: string): Promise<InquiryMessage> => (await api.post<{ message: InquiryMessage }>(`${inquiryApiBase(vertical)}/${id}/messages`, { auth: 'seller', body: { body } })).message,
    onSuccess: (message) => {
      // Show the reply at once; the refetch then brings the server's copy of the whole thread.
      client.setQueryData<SellerInquiry>(sellerInquiryKeys.thread(vertical, id), (old) =>
        old && !old.messages.some((m) => m.id === message.id) ? { ...old, messages: [...old.messages, message] } : old,
      );
      void client.invalidateQueries({ queryKey: sellerInquiryKeys.thread(vertical, id) });
      void client.invalidateQueries({ queryKey: sellerInquiryKeys.list(vertical) });
    },
  });
};
