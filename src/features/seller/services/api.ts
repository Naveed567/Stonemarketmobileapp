/**
 * Services (provider) hooks — `/api/fixers` of the web API
 * (`apps/api/src/modules/fixers`). Every key starts with
 * `privateKey('seller', 'services', …)`; mutations invalidate that prefix.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/api';
import { MEDIA_POLL_MS, mediaIsSettling, uploadImageFile, type LocalFile } from '@/features/media';
import { privateKey } from '@/session';

import type { ProviderAction } from './bookings-model';
import type { ItemPayload } from './item-model';
import type { ProfilePayload } from './profile-model';
import type { BookingMessage, FixerItem, FixerMediaRow, MyFixer, MyFixerResponse, ProviderBooking } from './types';

const root = privateKey('seller', 'services');
export const servicesKeys = {
  all: root,
  me: [...root, 'me'] as const,
  bookings: [...root, 'bookings'] as const,
  booking: (id: string) => [...root, 'booking', id] as const,
};

/** How often the booking screens look for news (the web polls at the same pace). */
const BOOKINGS_POLL_MS = 20_000;
const BOOKING_POLL_MS = 15_000;

/**
 * `GET /api/fixers/me` → the provider row with its media and portfolio items
 * (`fixer` is null until the profile is created) + the advance percent. Polls
 * while a video (intro or item) is uploading / encoding.
 */
export const useMyFixer = () =>
  useQuery({
    queryKey: servicesKeys.me,
    queryFn: () => api.get<MyFixerResponse>('/api/fixers/me', { auth: 'seller' }),
    staleTime: 15_000,
    refetchInterval: (query) => (mediaIsSettling(query.state.data?.fixer?.media) ? MEDIA_POLL_MS : false),
  });

export const useInvalidateServices = (): (() => Promise<void>) => {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: servicesKeys.all });
};

/** `PUT /api/fixers/me` — creates the profile (201) or updates it. `itemsReset` = portfolio items sent back to review by a type change. */
export const useSaveFixer = () => {
  const invalidate = useInvalidateServices();
  return useMutation({
    mutationFn: (body: ProfilePayload) => api.put<{ fixer: MyFixer; itemsReset: number }>('/api/fixers/me', { body, auth: 'seller' }),
    onSuccess: invalidate,
  });
};

/** `POST /api/fixers/me/submit` — draft / rejected → pending review. */
export const useSubmitFixer = () => {
  const invalidate = useInvalidateServices();
  return useMutation({
    mutationFn: () => api.post<{ fixer: MyFixer }>('/api/fixers/me/submit', { body: {}, auth: 'seller' }),
    onSuccess: invalidate,
  });
};

/** `POST /api/fixers/me/photo` (multipart `file`) — replaces the profile photo. */
export const uploadProfilePhoto = (file: LocalFile, onProgress?: (percent: number) => void): Promise<{ media: FixerMediaRow }> =>
  uploadImageFile<{ media: FixerMediaRow }>('/api/fixers/me/photo', file, { onProgress });

/** `DELETE /api/fixers/me/media/:mediaId` — any media row of the provider. */
export const useRemoveFixerMedia = () => {
  const invalidate = useInvalidateServices();
  return useMutation({
    mutationFn: (mediaId: string) => api.delete(`/api/fixers/me/media/${mediaId}`, { auth: 'seller' }),
    onSuccess: invalidate,
  });
};

/** `POST /api/fixers/me/items` (new — starts in review) or `PUT /api/fixers/me/items/:id`. */
export const useSaveItem = () => {
  const invalidate = useInvalidateServices();
  return useMutation({
    mutationFn: async ({ id, body }: { id: string | null; body: ItemPayload }): Promise<FixerItem> =>
      id
        ? (await api.put<{ item: FixerItem }>(`/api/fixers/me/items/${id}`, { body, auth: 'seller' })).item
        : (await api.post<{ item: FixerItem }>('/api/fixers/me/items', { body, auth: 'seller' })).item,
    onSuccess: invalidate,
  });
};

/** `DELETE /api/fixers/me/items/:id` — the item and its media. */
export const useDeleteItem = () => {
  const invalidate = useInvalidateServices();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/api/fixers/me/items/${id}`, { auth: 'seller' }),
    onSuccess: invalidate,
  });
};

/**
 * `GET /api/fixers/bookings` — bookings addressed to this provider, quoted
 * onwards (≤ 100, newest change first). The API answers 404 until the provider
 * profile exists, so the caller enables it only then.
 */
export const useProviderBookings = (enabled = true) =>
  useQuery({
    queryKey: servicesKeys.bookings,
    enabled,
    queryFn: async (): Promise<ProviderBooking[]> => (await api.get<{ bookings?: ProviderBooking[] }>('/api/fixers/bookings', { auth: 'seller' })).bookings ?? [],
    refetchInterval: BOOKINGS_POLL_MS,
  });

/** `GET /api/fixers/bookings/:id` — the provider's view (`shieldBooking(b, "seller")`). */
export const useProviderBooking = (id: string) =>
  useQuery({
    queryKey: servicesKeys.booking(id),
    enabled: !!id,
    queryFn: async (): Promise<ProviderBooking> => (await api.get<{ booking: ProviderBooking }>(`/api/fixers/bookings/${id}`, { auth: 'seller' })).booking,
    refetchInterval: BOOKING_POLL_MS,
  });

/** `POST /api/fixers/bookings/:id/{accept,start,complete}` — each answers with the updated booking. */
export const useBookingAction = (id: string) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (action: ProviderAction): Promise<ProviderBooking> => (await api.post<{ booking: ProviderBooking }>(`/api/fixers/bookings/${id}/${action}`, { body: {}, auth: 'seller' })).booking,
    onSuccess: async (booking) => {
      client.setQueryData(servicesKeys.booking(id), booking);
      await client.invalidateQueries({ queryKey: servicesKeys.all });
    },
  });
};

/** `POST /api/fixers/bookings/:id/messages {body}` — the one thread shared with StoneMarket and the buyer. */
export const useSendBookingMessage = (id: string) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (body: string): Promise<BookingMessage> => (await api.post<{ message: BookingMessage }>(`/api/fixers/bookings/${id}/messages`, { body: { body }, auth: 'seller' })).message,
    onSuccess: () => client.invalidateQueries({ queryKey: servicesKeys.all }),
  });
};
