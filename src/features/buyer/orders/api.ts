import { useQuery } from '@tanstack/react-query';

import { api } from '@/api';
import { useFlags } from '@/config/hooks';
import { privateKey, useIsSignedIn } from '@/session';

import type { BuyerOrder, OrderVertical } from './types';

/** Orders move rarely (the team moves them); a notification refetches at once, this is the slow fallback while a screen is in front. */
export const ORDERS_POLL_MS = 45_000;

export const orderKeys = {
  all: () => privateKey('buyer', 'orders'),
  list: (vertical: OrderVertical) => privateKey('buyer', 'orders', 'list', vertical),
  detail: (vertical: OrderVertical, id: string) => privateKey('buyer', 'orders', vertical, id),
};

const base = (vertical: OrderVertical): string => (vertical === 'furniture' ? '/api/furniture/orders' : '/api/orders');

/**
 * The buyer's orders: stone always (`GET /api/orders`), furniture while its
 * flag is on (`GET /api/furniture/orders` — the router answers 404 otherwise).
 * Both answer `{ success, orders }`, capped at 200, newest activity first.
 */
export const useBuyerOrders = (live: boolean) => {
  const signedIn = useIsSignedIn('buyer');
  const furnitureOn = useFlags().furniture;
  const stone = useQuery({
    queryKey: orderKeys.list('stone'),
    enabled: signedIn,
    refetchInterval: live ? ORDERS_POLL_MS : false,
    queryFn: async ({ signal }) => (await api.get<{ orders?: BuyerOrder[] }>(base('stone'), { auth: 'buyer', signal })).orders ?? [],
  });
  const furniture = useQuery({
    queryKey: orderKeys.list('furniture'),
    enabled: signedIn && furnitureOn,
    refetchInterval: live ? ORDERS_POLL_MS : false,
    queryFn: async ({ signal }) => (await api.get<{ orders?: BuyerOrder[] }>(base('furniture'), { auth: 'buyer', signal })).orders ?? [],
  });
  return { stone, furniture, furnitureOn };
};

/** One order (`GET /api/orders/:id` or `GET /api/furniture/orders/:id` → `{ success, order }`; 404 "Order not found", 403 "Not your order"). */
export const useBuyerOrder = (id: string | null, vertical: OrderVertical, live: boolean) => {
  const signedIn = useIsSignedIn('buyer');
  return useQuery({
    queryKey: orderKeys.detail(vertical, id ?? ''),
    enabled: signedIn && !!id,
    refetchInterval: live ? ORDERS_POLL_MS : false,
    queryFn: async ({ signal }) => (await api.get<{ order: BuyerOrder }>(`${base(vertical)}/${id}`, { auth: 'buyer', signal })).order,
  });
};
