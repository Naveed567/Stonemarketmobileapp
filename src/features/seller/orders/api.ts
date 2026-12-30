/**
 * Seller orders — `GET /api/orders` (stone) and `GET /api/furniture/orders`
 * (+ `/:id`). Read-only for a seller: the team creates and moves orders, and
 * the dispatch proof is a link the team enters (no seller upload route).
 * Capped at 200 rows, no paging.
 */
import { useQuery } from '@tanstack/react-query';

import { api } from '@/api';
import { privateKey } from '@/session';

import { orderApiBase } from './model';
import type { OrderVertical, SellerOrder } from './types';

/** Orders move rarely; a notification refetches at once, this is the slow fallback while a screen is in front (the web polls every 30 s). */
export const ORDERS_POLL_MS = 45_000;

export const sellerOrderKeys = {
  all: privateKey('seller', 'orders'),
  list: (vertical: OrderVertical) => privateKey('seller', 'orders', 'list', vertical),
  one: (vertical: OrderVertical, id: string) => privateKey('seller', 'orders', 'one', vertical, id),
};

/** `{ success, orders }` — the orders on this seller profile, newest activity first. */
export const useSellerOrders = (vertical: OrderVertical, live: boolean) =>
  useQuery({
    queryKey: sellerOrderKeys.list(vertical),
    refetchInterval: live ? ORDERS_POLL_MS : false,
    queryFn: async ({ signal }): Promise<SellerOrder[]> => (await api.get<{ orders?: SellerOrder[] }>(orderApiBase(vertical), { auth: 'seller', signal })).orders ?? [],
  });

/** `{ success, order }`; 404 "Order not found", 403 "Not your order". */
export const useSellerOrder = (vertical: OrderVertical, id: string | null, live: boolean) =>
  useQuery({
    queryKey: sellerOrderKeys.one(vertical, id ?? ''),
    enabled: !!id,
    refetchInterval: live ? ORDERS_POLL_MS : false,
    queryFn: async ({ signal }): Promise<SellerOrder> => (await api.get<{ order: SellerOrder }>(`${orderApiBase(vertical)}/${id}`, { auth: 'seller', signal })).order,
  });
