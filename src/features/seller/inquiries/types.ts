/**
 * Inquiry threads as the API sends them to a SELLER (web repo
 * `apps/api/src/modules/inquiries/inquiries.controller.ts`,
 * `furniture/furniture-inquiries.controller.ts`, `supplies/supplies.public.ts`
 * → `serializeSupplyInquiry`; messages through `chatMessageOut` in
 * `pakages/chat-schema`). The seller view never carries the buyer's name,
 * phone or city — `buyer` is always `{ name: "Buyer (via StoneMarket)" }`.
 */
import type { InquiryVertical } from '../routes';

export type { InquiryVertical };

/** `buyer` · `seller` (this account) · `admin` (the StoneMarket team). */
export type MessageSender = 'buyer' | 'seller' | 'admin';

/** A file on a message (`ChatAttachment`): the app shows it as the message's `preview` line. */
export interface InquiryAttachment {
  key: string;
  url: string;
  kind: 'image' | 'video' | 'audio';
  mime?: string | null;
  size?: number | null;
  durationSec?: number | null;
  width?: number | null;
  height?: number | null;
}

export interface InquiryMessage {
  id: string;
  sender: MessageSender;
  /** May be empty when the message is only attachments. */
  body: string;
  createdAt: string;
  attachments?: InquiryAttachment[];
  /** When the other side opened the thread (null = not yet). */
  readAt?: string | null;
  /** The text, else what was attached ("📷 Photo", "🎤 Voice message (0:07)"). */
  preview?: string | null;
}

/** Listing summary inside a thread. Stone sends the price fields; furniture / supplies add `priceLabel` + `path`. */
export interface InquiryListing {
  id: string;
  refNumber: string | null;
  title: string;
  /** The headline — for furniture / supplies the API repeats the title here. */
  stoneName: string;
  city: string;
  priceAmount: number | null;
  priceUnit: string | null;
  /** Stone / furniture: fixed | negotiable | on_request. */
  priceType?: string | null;
  /** Furniture / supplies: the price already worded by the API (shared formatters). */
  priceLabel?: string | null;
  /** Supplies. */
  currency?: string | null;
  brand?: string | null;
  category?: string | null;
  /** Furniture. */
  stoneUsed?: string | null;
  coverUrl: string | null;
  /** Public path of the item (furniture / supplies). */
  path?: string | null;
}

/**
 * `GET /api/inquiries` · `/api/furniture/inquiries` · `/api/supplies/inquiries`
 * → `{ success, inquiries }` (max 100, newest activity first, only the LAST
 * message per row); `GET …/:id` → `{ success, inquiry }` with every message,
 * oldest first.
 * A seller gets stone / furniture threads in `forwarded` / `converted_to_order`
 * only, and supplies threads the desk has forwarded (any status: new ·
 * contacted · quoted · won · lost).
 */
export interface SellerInquiry {
  id: string;
  vertical?: 'furniture' | 'supplies';
  refNumber: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
  /** Furniture: pieces asked for. Supplies: quantity in the listing's unit (may be null). */
  quantity?: number | null;
  /** Furniture. */
  madeToOrder?: boolean;
  /** Supplies sends null when the listing was removed. */
  listing: InquiryListing | null;
  /** Always the masked label — never an identity. */
  buyer?: { name: string } | null;
  messages: InquiryMessage[];
}
