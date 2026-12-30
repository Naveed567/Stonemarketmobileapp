/**
 * Orders as the API sends them to a SELLER (web repo
 * `apps/api/src/modules/orders/orders.controller.ts`,
 * `furniture/furniture-orders.controller.ts`, both through `shieldOrder` in
 * `orders/order-pipeline.ts`). Read-only: the StoneMarket team creates and
 * moves every order. The buyer is always `{ name: "Buyer (via StoneMarket)" }`;
 * `adminNotes` and the commission never reach a seller.
 */
import type { OrderVertical } from '../routes';

export type { OrderVertical };

/** new → confirmed → advance_received → sent_to_seller → in_delivery → delivered → settled; exits cancelled / disputed. */
export type OrderStatus = 'new' | 'confirmed' | 'advance_received' | 'sent_to_seller' | 'in_delivery' | 'delivered' | 'settled' | 'cancelled' | 'disputed';

export interface OrderHistoryEntry {
  id: string;
  orderId?: string;
  status: string;
  note: string | null;
  at: string;
}

/** Stone: `{ id, title, stoneName, city }`. Furniture adds the piece fields; `stoneName` = the stone used. */
export interface OrderListing {
  id: string;
  title: string;
  stoneName?: string | null;
  city?: string | null;
  refNumber?: string | null;
  stoneUsed?: string | null;
  category?: string | null;
  /** Furniture: pieces in stock. */
  quantity?: number | null;
  madeToOrder?: boolean;
  path?: string | null;
}

/**
 * `GET /api/orders` · `/api/furniture/orders` → `{ success, orders }` (max 200,
 * newest activity first); `GET …/:id` → `{ success, order }`.
 */
export interface SellerOrder {
  id: string;
  vertical?: 'furniture';
  inquiryId: string | null;
  /** Furniture sends null when the piece was deleted. */
  listing: OrderListing | null;
  status: string;
  agreedPriceAmount: number | null;
  agreedPriceUnit: string | null;
  quantityDescription: string | null;
  /**
   * Null until the order is handed over to the seller (`sent_to_seller`,
   * `in_delivery`, `delivered`, `settled`, `disputed`) — the API hides where
   * the goods go before that.
   */
  deliveryAddress: string | null;
  deliveryNotes: string | null;
  advanceAmount: number | null;
  advanceStatus: string | null;
  balanceAmount: number | null;
  balanceStatus: string | null;
  createdAt: string;
  updatedAt: string;
  statusHistory: OrderHistoryEntry[];
  buyer?: { name: string } | null;
  /* ---- furniture only ---- */
  quantity?: number | null;
  unitPriceAmount?: number | null;
  totalAmount?: number | null;
  /** Entered by the team (a link) — there is no seller upload route. */
  dispatchProofUrl?: string | null;
  /** Set when the team moves the order to `in_delivery`. */
  dispatchedAt?: string | null;
  /** "Ordered 5, only 2 in stock" — more ordered than in stock and the piece is not made to order. */
  stockWarning?: string | null;
}
