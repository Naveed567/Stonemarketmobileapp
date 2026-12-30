/**
 * A buyer's orders as the API sends them to a BUYER (web repo
 * `apps/api/src/modules/orders/orders.controller.ts` and
 * `furniture/furniture-orders.controller.ts`, shielded by `order-pipeline.ts`).
 * Orders are created and moved by the StoneMarket team only — the app reads.
 * The buyer view never carries the seller's name or number, admin notes or
 * the commission.
 */

export type OrderVertical = 'stone' | 'furniture';

/** `ORDER_STATUSES` of the API: the pipeline, then the two exits. */
export type OrderStatus = 'new' | 'confirmed' | 'advance_received' | 'sent_to_seller' | 'in_delivery' | 'delivered' | 'settled' | 'cancelled' | 'disputed';

export type PaymentStatus = 'pending' | 'received';

export interface OrderHistoryEntry {
  id: string;
  orderId: string;
  status: string;
  note: string | null;
  at: string;
}

/** Stone sends `{ id, title, stoneName, city }`; furniture adds its own fields (`stoneName` = the stone used) and `path`. */
export interface OrderListing {
  id: string;
  title: string;
  stoneName?: string | null;
  city: string;
  refNumber?: string | null;
  /** Furniture only: public path of the piece. */
  path?: string | null;
}

/** `GET /api/orders[/:id]` and `GET /api/furniture/orders[/:id]` — furniture mirrors the stone fields and adds the optional ones. */
export interface BuyerOrder {
  id: string;
  /** Only furniture rows carry it ("furniture"); a stone row has none. */
  vertical?: string;
  inquiryId: string | null;
  /** Furniture sends null when the piece was removed. */
  listing: OrderListing | null;
  status: string;
  agreedPriceAmount: number | null;
  agreedPriceUnit: string | null;
  quantityDescription: string | null;
  deliveryAddress: string | null;
  deliveryNotes: string | null;
  advanceAmount: number | null;
  advanceStatus: string | null;
  balanceAmount: number | null;
  balanceStatus: string | null;
  createdAt: string;
  updatedAt: string;
  /** Oldest first; the first row is `new`. */
  statusHistory: OrderHistoryEntry[];
  /** "Verified seller — <city>" — all a buyer ever learns about the seller. */
  seller?: { label: string } | null;
  // Furniture only:
  quantity?: number | null;
  unitPriceAmount?: number | null;
  totalAmount?: number | null;
  dispatchProofUrl?: string | null;
  dispatchedAt?: string | null;
}

/** A row of the merged list: the order plus the section it came from. */
export interface OrderRow {
  key: string;
  vertical: OrderVertical;
  order: BuyerOrder;
}
