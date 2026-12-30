/**
 * A buyer's inquiries as the API sends them to a BUYER (web repo
 * `apps/api/src/modules/{inquiries,furniture,supplies,machinery,blocks}`).
 * The buyer view never carries the seller, a quote figure or admin notes.
 */

export type InquiryVertical = 'stone' | 'furniture' | 'supplies' | 'machinery' | 'blocks';

/** Who wrote a message. The buyer sees "StoneMarket" for the team and "Seller" for a seller — never a name. */
export type MessageSender = 'buyer' | 'seller' | 'admin';

export interface InquiryMessage {
  id: string;
  sender: MessageSender;
  body: string;
  createdAt: string;
  /** The text, else what was attached ("📷 Photo", "🎤 Voice message (0:07)") — the API's one-line summary (`chatMessageOut`). */
  preview?: string | null;
}

/** Listing summary inside a thread. Stone sends the price fields; furniture / supplies add `priceLabel` + `path`. */
export interface ThreadListing {
  id: string;
  refNumber: string | null;
  title: string;
  /** The headline: the stone name — for furniture / supplies the API repeats the title here. */
  stoneName: string;
  city: string;
  priceAmount: number | null;
  priceUnit: string | null;
  priceType?: string | null;
  priceLabel?: string | null;
  coverUrl: string | null;
  /** Public path of the item (furniture / supplies). */
  path?: string | null;
}

/**
 * A message thread: `GET /api/inquiries`, `/api/furniture/inquiries`, `/api/supplies/inquiries`.
 * Lists carry only the LAST message; `GET …/:id` carries all, oldest first.
 * Stone / furniture status: new · admin_reviewing · forwarded · converted_to_order · closed.
 * Supplies status: new · contacted · quoted · won · lost.
 */
export interface ThreadInquiry {
  id: string;
  refNumber: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
  /** Furniture: pieces asked for; supplies: quantity (may be null). */
  quantity?: number | null;
  madeToOrder?: boolean;
  /** Supplies sends null when the listing was removed. */
  listing: ThreadListing | null;
  messages: InquiryMessage[];
}

/** `GET /api/machinery/my-inquiries` — a status-only lead (no thread). `wanted` = a "wanted" request without a listing. */
export interface MachineryLead {
  id: string;
  refNumber: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
  message: string | null;
  wanted: boolean;
  listing: { id: string; refNumber: string | null; title: string; location: string | null; priceAmount: number | null; currency: string | null; coverUrl: string | null; path: string } | null;
}

/** `GET /api/blocks/my-inquiries` — a block quote request (status-only lead). */
export interface BlockLead {
  id: string;
  refNumber: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
  message: string | null;
  /** Older rows; newer ones send `quantity` + `quantityUnit` (blocks | tonnes | m3). */
  blocksWanted: number | null;
  quantity: number | null;
  quantityUnit: string | null;
  targetPriceUsd: number | null;
  listing: { id: string; refNumber: string | null; title: string; originCountry: string | null; direction: string | null; priceLabel: string | null; coverUrl: string | null; path: string } | null;
}
