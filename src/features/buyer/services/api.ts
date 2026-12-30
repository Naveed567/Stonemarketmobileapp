import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { DEFAULT_ADVANCE_PERCENT } from '@shared/fixers-schema';

import { api, formDataOf, type UploadFile } from '@/api';
import { usePagedFeed } from '@/features/buyer/kit';
import { trackCta } from '@/lib/analytics';
import { privateKey, useIsSignedIn } from '@/session';

import { sortBookings, type BookingBody, type reviewBody } from './model';
import type { BookingCreated, BuyerBooking, ProviderDetail, ProviderPage, Reviewable, ServicesFeed, ServicesSitemap } from './types';

export const SERVICES_PAGE_SIZE = 12;
/** A booking moves when the team moves it; a notification refetches at once, this is the fallback while a screen is in front. */
export const BOOKINGS_POLL_MS = 45_000;
/** The booking thread is re-read this often while its screen is in front. */
export const BOOKING_THREAD_POLL_MS = 20_000;

export const servicesKeys = {
  all: ['services'] as const,
  feed: (query: Record<string, string>) => ['services', 'feed', query] as const,
  sitemap: ['services', 'sitemap'] as const,
  provider: (id: string) => ['services', 'provider', id] as const,
  settings: ['services', 'settings'] as const,
  bookings: () => privateKey('buyer', 'bookings'),
  bookingList: () => privateKey('buyer', 'bookings', 'list'),
  booking: (id: string) => privateKey('buyer', 'bookings', 'detail', id),
  reviewable: (fixerId: string) => privateKey('buyer', 'bookings', 'reviewable', fixerId),
};

/** Live providers, a page at a time (`GET /api/fixers/feed`; default order = rating). */
export const useServicesFeed = (query: Record<string, string>, enabled = true) =>
  usePagedFeed<ServicesFeed>(servicesKeys.feed(query), (page, signal) => api.get<ServicesFeed>('/api/fixers/feed', { auth: 'none', signal, query: { ...query, page, limit: SERVICES_PAGE_SIZE } }), { enabled });

/** Which types / sub-categories / cities have ≥ 1 live provider (`GET /api/fixers/sitemap`). */
export const useServicesSitemap = () =>
  useQuery({
    queryKey: servicesKeys.sitemap,
    staleTime: 10 * 60_000,
    queryFn: async ({ signal }): Promise<ServicesSitemap> => {
      const d = await api.get<Partial<ServicesSitemap>>('/api/fixers/sitemap', { auth: 'none', signal });
      return { providers: d.providers ?? [], types: d.types ?? [], subcategories: d.subcategories ?? [], cities: d.cities ?? [], combos: d.combos ?? [] };
    },
  });

/** One provider with portfolio and reviews (`GET /api/fixers/item/:id` → `{ provider, advancePercent }`; 404 "Provider not found"). */
export const useProvider = (id: string | null) =>
  useQuery({
    queryKey: servicesKeys.provider(id ?? ''),
    enabled: !!id,
    queryFn: async ({ signal }): Promise<ProviderPage> => {
      const d = await api.get<{ provider: ProviderDetail; advancePercent?: number }>(`/api/fixers/item/${id}`, { auth: 'none', signal });
      return {
        provider: { ...d.provider, specialities: d.provider.specialities ?? [], cities: d.provider.cities ?? [], areas: d.provider.areas ?? [], languages: d.provider.languages ?? [], items: d.provider.items ?? [], reviews: d.provider.reviews ?? [] },
        advancePercent: Number(d.advancePercent ?? DEFAULT_ADVANCE_PERCENT),
      };
    },
  });

/** The advance share StoneMarket asks for (`GET /api/fixers/public-settings`). */
export const useAdvancePercent = (): number =>
  useQuery({
    queryKey: servicesKeys.settings,
    staleTime: 5 * 60_000,
    queryFn: async ({ signal }) => Number((await api.get<{ advancePercent?: number }>('/api/fixers/public-settings', { auth: 'none', signal })).advancePercent ?? DEFAULT_ADVANCE_PERCENT),
  }).data ?? DEFAULT_ADVANCE_PERCENT;

/** `POST /api/fixers/bookings` — signed in, or as a guest with name + phone in the body. */
export const useCreateBooking = () => {
  const signedIn = useIsSignedIn('buyer');
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: BookingBody) => api.post<BookingCreated>('/api/fixers/bookings', { auth: signedIn ? 'buyer' : 'none', body }),
    onSuccess: (_data, body) => {
      if (body.fixerId) trackCta(body.fixerId, 'inquiry', 'services');
      void queryClient.invalidateQueries({ queryKey: servicesKeys.bookings() });
    },
  });
};

/** One site photo → its URL for `sitePhotoUrls` (`POST /api/fixers/bookings/site-photo`, multipart `file`; needs an account). */
export const uploadSitePhoto = async (file: UploadFile): Promise<string> => (await api.upload<{ url: string }>('/api/fixers/bookings/site-photo', formDataOf({}, { file }), { auth: 'buyer' })).url;

/** The buyer's bookings (`GET /api/fixers/bookings` → `{ bookings }`, max 100, newest activity first). */
export const useBookings = (live: boolean) => {
  const signedIn = useIsSignedIn('buyer');
  return useQuery({
    queryKey: servicesKeys.bookingList(),
    enabled: signedIn,
    refetchInterval: live ? BOOKINGS_POLL_MS : false,
    queryFn: async ({ signal }) => sortBookings((await api.get<{ bookings?: BuyerBooking[] }>('/api/fixers/bookings', { auth: 'buyer', signal })).bookings),
  });
};

/** One booking with its thread, `review` and `canReview` (`GET /api/fixers/bookings/:id`; 404 "Booking not found", 403 "Not your booking"). */
export const useBooking = (id: string | null, live: boolean) => {
  const signedIn = useIsSignedIn('buyer');
  return useQuery({
    queryKey: servicesKeys.booking(id ?? ''),
    enabled: signedIn && !!id,
    refetchInterval: live ? BOOKING_THREAD_POLL_MS : false,
    queryFn: async ({ signal }) => (await api.get<{ booking: BuyerBooking }>(`/api/fixers/bookings/${id}`, { auth: 'buyer', signal })).booking,
  });
};

const useBookingAction = <V>(run: (variables: V) => Promise<unknown>) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: servicesKeys.bookings() }),
  });
};

/** `POST /api/fixers/bookings/:id/messages { body }` — 400 "This booking is closed" on cancelled / settled. */
export const useSendBookingMessage = (id: string) => useBookingAction((body: string) => api.post(`/api/fixers/bookings/${id}/messages`, { auth: 'buyer', body: { body } }));

/** `POST /api/fixers/bookings/:id/confirm-completion` — the buyer confirms the finished work (the team settles). */
export const useConfirmCompletion = (id: string) => useBookingAction((_: void) => api.post(`/api/fixers/bookings/${id}/confirm-completion`, { auth: 'buyer' }));

/** `POST /api/fixers/bookings/:id/cancel { reason? }` — only before a provider is assigned. */
export const useCancelBooking = (id: string) =>
  useBookingAction((reason: string) => api.post(`/api/fixers/bookings/${id}/cancel`, { auth: 'buyer', body: reason.trim() ? { reason: reason.trim().slice(0, 500) } : {} }));

/** Whether the signed-in buyer has a completed booking with this provider still to rate (`GET /api/fixers/reviewable?fixerId=`). */
export const useReviewable = (fixerId: string | null) => {
  const signedIn = useIsSignedIn('buyer');
  return useQuery({
    queryKey: servicesKeys.reviewable(fixerId ?? ''),
    enabled: signedIn && !!fixerId,
    queryFn: async ({ signal }): Promise<Reviewable> => {
      const d = await api.get<Partial<Reviewable>>('/api/fixers/reviewable', { auth: 'buyer', signal, query: { fixerId: fixerId ?? '' } });
      return { bookingId: d.bookingId ?? null, reviewed: d.reviewed ?? null };
    },
  });
};

/** `POST /api/reviews { bookingId, … }` — the review waits for StoneMarket's approval; one per booking. */
export const useSendBookingReview = () => useBookingAction((body: ReturnType<typeof reviewBody>) => api.post<{ reviewId?: string }>('/api/reviews', { auth: 'buyer', body }));
