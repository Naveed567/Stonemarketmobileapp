/* eslint-disable */
// @generated — synced from the web repo (pakages/notify-schema/index.ts) — do not edit.
// Change the file in the web repo, then run `npm run shared:sync`. Drift check: `npm run shared:check`.

/**
 * Notification catalogue — PURE (tested in notify-schema.test.ts). One list of
 * events for the three audiences; the API (`modules/notifications`) fans each
 * event out to in-app rows, email and SMS, the admin + seller apps render the
 * settings matrices and inboxes from the same list.
 *
 * Copy rules (CLAUDE.md): admin copy may say "dealer"; seller and buyer copy
 * says "seller", never "dealer". Seller copy never carries buyer contact
 * details (every CTA lands in admin); buyer copy never names the seller.
 * Links are paths inside the TARGET app (admin → admin console, seller →
 * seller portal, buyer → stonemarket.pk).
 */

export const NOTIFY_AUDIENCES = ["admin", "seller", "buyer"] as const;
export type NotifyAudience = (typeof NOTIFY_AUDIENCES)[number];

export const NOTIFY_GROUPS = ["Leads", "Listings", "Sellers", "Orders", "Reviews", "Community", "Services", "Account", "System"] as const;
export type NotifyGroup = (typeof NOTIFY_GROUPS)[number];

export const NOTIFY_CHANNELS = ["inApp", "email", "sms"] as const;
export type NotifyChannel = (typeof NOTIFY_CHANNELS)[number];
export type Channels = Record<NotifyChannel, boolean>;

export interface Rendered {
  title: string;
  body: string;
  link: string | null;
}

export type NotifyPayload = Record<string, any>;

export interface NotifyEventDef {
  key: string;
  label: string;
  description: string;
  audience: NotifyAudience;
  group: NotifyGroup;
  /** Seller / buyer: the recipient's defaults. Admin: the TEAM channel defaults. */
  defaults: Channels;
  render: (p: NotifyPayload) => Rendered;
}

/* ---------------- copy helpers ---------------- */

export type NotifyVertical = "stone" | "furniture" | "machinery" | "blocks" | "services" | "supplies";

const VERTICAL_NAMES: Record<NotifyVertical, string> = {
  stone: "Stone",
  furniture: "Furniture",
  machinery: "Machinery",
  blocks: "Blocks",
  services: "Services",
  supplies: "Supplies",
};
const verticalOf = (v: unknown): NotifyVertical => (typeof v === "string" && v in VERTICAL_NAMES ? (v as NotifyVertical) : "stone");
export const verticalName = (v: unknown) => VERTICAL_NAMES[verticalOf(v)];

/** "Q-10023 · Ziarat White slab" — refs and titles only, never contact details. */
const refTitle = (...parts: unknown[]) =>
  parts
    .map((p) => (typeof p === "string" ? p.trim() : typeof p === "number" ? String(p) : ""))
    .filter(Boolean)
    .join(" · ");

const clip = (s: unknown, max = 160) => {
  const t = typeof s === "string" ? s.replace(/\s+/g, " ").trim() : "";
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};

const humanStatus = (s: unknown) => (typeof s === "string" ? s.replace(/_/g, " ") : "updated");

/** The seller-facing word for an item in each vertical. */
const ITEM_WORD: Record<NotifyVertical, string> = {
  stone: "listing",
  furniture: "furniture piece",
  machinery: "machine",
  blocks: "block lot",
  services: "portfolio item",
  supplies: "supply listing",
};

/** "Stone listing", "Furniture piece", "Machine", "Supply listing"… (no doubled vertical name). */
const submittedItemLabel = (v: unknown) => {
  const key = verticalOf(v);
  const word = key === "stone" ? "stone listing" : ITEM_WORD[key];
  return word.charAt(0).toUpperCase() + word.slice(1);
};

/** Seller portal page for each vertical's items. */
const SELLER_ITEMS_PATH: Record<NotifyVertical, string> = {
  stone: "/dashboard",
  furniture: "/dashboard/furniture",
  machinery: "/dashboard/machinery",
  blocks: "/dashboard/blocks",
  services: "/dashboard/services/portfolio",
  supplies: "/dashboard/supplies",
};

/** Admin console review queue for each vertical. */
const ADMIN_QUEUE_PATH: Record<NotifyVertical, string> = {
  stone: "/dashboard/listings?status=pending_review",
  furniture: "/dashboard/furniture",
  machinery: "/dashboard/machinery",
  blocks: "/dashboard/blocks",
  services: "/dashboard/services?tab=items",
  supplies: "/dashboard/supplies",
};

const LINE_NAMES: Record<string, string> = { STONE: "Stone", MACHINERY: "Machinery", BLOCKS: "Blocks", IMPORT: "Blocks", SERVICES: "Services", SUPPLIES: "Supplies" };
const LINE_PATHS: Record<string, string> = {
  STONE: "/dashboard",
  MACHINERY: "/dashboard/machinery",
  BLOCKS: "/dashboard/blocks",
  IMPORT: "/dashboard/blocks",
  SERVICES: "/dashboard/services",
  SUPPLIES: "/dashboard/supplies",
};
const linesText = (lines: unknown) =>
  Array.isArray(lines) && lines.length ? [...new Set(lines.map((l) => LINE_NAMES[String(l)] ?? String(l)))].join(", ") : "";

/** Thread verticals with their own path segment (stone threads have none). */
const threadSegment = (p: NotifyPayload) => {
  const v = verticalOf(p.vertical);
  return v === "furniture" || v === "supplies" ? `${v}/` : "";
};
const sellerInquiryPath = (p: NotifyPayload) =>
  p.inquiryId ? `/dashboard/inquiries/${threadSegment(p)}${p.inquiryId}` : "/dashboard/inquiries";
const sellerOrderPath = (p: NotifyPayload) =>
  p.orderId ? (verticalOf(p.vertical) === "furniture" ? `/dashboard/orders/furniture/${p.orderId}` : `/dashboard/orders/${p.orderId}`) : "/dashboard/orders";
const adminLeadPath = (p: NotifyPayload) => {
  const v = verticalOf(p.vertical);
  if (v === "furniture") return p.inquiryId ? `/dashboard/leads/furniture/${p.inquiryId}` : "/dashboard/leads?vertical=furniture";
  if (v === "supplies") return p.inquiryId ? `/dashboard/leads/supplies/${p.inquiryId}` : "/dashboard/leads?vertical=supplies";
  if (v === "stone") return p.inquiryId ? `/dashboard/leads/${p.inquiryId}` : "/dashboard/leads";
  if (v === "machinery") return "/dashboard/machinery?tab=inquiries";
  if (v === "blocks") return "/dashboard/leads?vertical=blocks";
  return "/dashboard/services?tab=bookings";
};
const adminOrderPath = (p: NotifyPayload) => {
  const v = verticalOf(p.vertical);
  if (v === "services") return "/dashboard/services?tab=bookings";
  return v === "furniture" ? "/dashboard/orders?vertical=furniture" : "/dashboard/orders";
};

const on = (inApp: boolean, email: boolean, sms: boolean): Channels => ({ inApp, email, sms });

/** Account security notices (password / phone / email changed) — same copy for sellers and buyers. */
const SECURITY_TITLES: Record<string, string> = {
  password: "Your password was changed",
  phone: "Your phone number was changed",
  email: "Your email was changed",
};
const securityRender = (p: NotifyPayload, link: string) => ({
  title: SECURITY_TITLES[String(p.kind)] ?? "Your account details were changed",
  body: "If this wasn't you, contact StoneMarket support right away.",
  link,
});

const PROFILE_FIELD_NAMES: Record<string, string> = {
  name: "name",
  businessName: "business name",
  contactName: "contact person",
  city: "city",
  marketArea: "address",
  whatsappNumber: "WhatsApp number",
  description: "about text",
  website: "website",
};
const profileFieldsText = (fields: unknown) =>
  Array.isArray(fields) && fields.length ? fields.map((f) => PROFILE_FIELD_NAMES[String(f)] ?? String(f)).join(", ") : "";

/* ---------------- the catalogue ---------------- */

export const NOTIFY_EVENTS: readonly NotifyEventDef[] = [
  /* ======== admin ======== */
  {
    key: "new_lead",
    label: "New stone lead",
    description: "A buyer sent an inquiry on a stone listing.",
    audience: "admin",
    group: "Leads",
    defaults: on(true, true, false),
    render: (p) => ({
      title: `New lead${p.inquiryRef ? ` ${p.inquiryRef}` : ""}`,
      body: refTitle(p.listingRef, p.listingTitle, p.buyerName ? `from ${p.buyerName}` : ""),
      link: adminLeadPath({ ...p, vertical: "stone" }),
    }),
  },
  {
    key: "new_furniture_inquiry",
    label: "New furniture lead",
    description: "A buyer sent an inquiry on a furniture piece.",
    audience: "admin",
    group: "Leads",
    defaults: on(true, true, false),
    render: (p) => ({
      title: `New furniture lead${p.inquiryRef ? ` ${p.inquiryRef}` : ""}`,
      body: refTitle(p.listingRef, p.listingTitle, p.buyerName ? `from ${p.buyerName}` : ""),
      link: adminLeadPath({ ...p, vertical: "furniture" }),
    }),
  },
  {
    key: "new_supply_inquiry",
    label: "New supplies inquiry",
    description: "A buyer sent an inquiry on a supply listing (tools, abrasives, chemicals, accessories).",
    audience: "admin",
    group: "Leads",
    defaults: on(true, true, false),
    render: (p) => ({
      title: `New supplies inquiry${p.inquiryRef ? ` ${p.inquiryRef}` : ""}`,
      body: refTitle(p.listingRef, p.listingTitle, p.buyerName ? `from ${p.buyerName}` : ""),
      link: adminLeadPath({ ...p, vertical: "supplies" }),
    }),
  },
  {
    key: "new_machinery_inquiry",
    label: "New machinery inquiry",
    description: "A buyer asked about a machine (or posted a wanted request).",
    audience: "admin",
    group: "Leads",
    defaults: on(true, true, false),
    render: (p) => ({
      title: `New machinery inquiry${p.inquiryRef ? ` ${p.inquiryRef}` : ""}`,
      body: refTitle(p.listingRef, p.listingTitle || "Wanted request", p.buyerName ? `from ${p.buyerName}` : ""),
      link: adminLeadPath({ vertical: "machinery" }),
    }),
  },
  {
    key: "new_block_inquiry",
    label: "New block RFQ",
    description: "A buyer requested a quote on a block lot.",
    audience: "admin",
    group: "Leads",
    defaults: on(true, true, false),
    render: (p) => ({
      title: `New block RFQ${p.inquiryRef ? ` ${p.inquiryRef}` : ""}`,
      body: refTitle(p.listingRef, p.listingTitle, p.buyerName ? `from ${p.buyerName}` : ""),
      link: adminLeadPath({ vertical: "blocks" }),
    }),
  },
  {
    key: "new_service_booking",
    label: "New service booking",
    description: "A buyer requested a service booking.",
    audience: "admin",
    group: "Services",
    defaults: on(true, true, false),
    render: (p) => ({
      title: `New service booking${p.bookingRef ? ` ${p.bookingRef}` : ""}`,
      body: refTitle(humanStatus(p.serviceType), p.city, p.buyerName ? `from ${p.buyerName}` : ""),
      link: "/dashboard/services?tab=bookings",
    }),
  },
  {
    key: "lead_message",
    label: "New message on a lead",
    description: "A buyer or dealer wrote in a stone, furniture or supplies inquiry thread.",
    audience: "admin",
    group: "Leads",
    defaults: on(true, false, false),
    render: (p) => ({
      title: `New ${p.from === "seller" ? "dealer" : "buyer"} message${p.inquiryRef ? ` on ${p.inquiryRef}` : ""}`,
      body: refTitle(p.listingTitle),
      link: adminLeadPath(p),
    }),
  },
  {
    key: "new_seller_signup",
    label: "New dealer sign-up",
    description: "A dealer created a seller profile and is waiting for verification.",
    audience: "admin",
    group: "Sellers",
    defaults: on(true, true, false),
    render: (p) => ({
      title: `New dealer sign-up: ${clip(p.businessName, 80) || "dealer"}`,
      body: refTitle(p.city, p.country && p.country !== "PK" ? p.country : "", linesText(p.lines) ? `lines: ${linesText(p.lines)}` : ""),
      link: p.sellerProfileId ? `/dashboard/sellers/${p.sellerProfileId}` : "/dashboard/sellers?status=pending",
    }),
  },
  {
    key: "seller_line_requested",
    label: "Dealer requested a product line",
    description: "A verified dealer asked for another product line (Machinery, Blocks, Services, Supplies).",
    audience: "admin",
    group: "Sellers",
    defaults: on(true, false, false),
    render: (p) => ({
      title: `${clip(p.businessName, 80) || "A dealer"} requested ${linesText(p.lines) || "a product line"}`,
      body: "Approve the line on the dealer's Capabilities card.",
      link: p.sellerProfileId ? `/dashboard/sellers/${p.sellerProfileId}` : "/dashboard/sellers",
    }),
  },
  {
    key: "password_reset_request",
    label: "Password reset requested",
    description: "A dealer tapped “Forgot password” in the seller portal.",
    audience: "admin",
    group: "Sellers",
    defaults: on(true, true, false),
    render: (p) => ({
      title: `Password reset requested: ${clip(p.businessName, 80) || "dealer"}`,
      body: "Send them a reset link from the requests page.",
      link: "/dashboard/resets",
    }),
  },
  {
    key: "seller_profile_changed",
    label: "Verified dealer edited their profile",
    description: "A verified dealer changed their profile details (city, address, about, WhatsApp, website…) from their Account page.",
    audience: "admin",
    group: "Sellers",
    defaults: on(true, false, false),
    render: (p) => ({
      title: `Profile updated: ${clip(p.businessName, 80) || "dealer"}`,
      body: profileFieldsText(p.fields) ? `Changed: ${profileFieldsText(p.fields)}.` : "Profile details changed.",
      link: p.sellerProfileId ? `/dashboard/sellers/${p.sellerProfileId}` : "/dashboard/sellers",
    }),
  },
  {
    key: "account_deletion_requested",
    label: "Account deletion requested",
    description: "A buyer or seller asked for their account to be deleted (from the app or the site). Handle it within the promised number of days.",
    audience: "admin",
    group: "Account",
    defaults: on(true, true, false),
    render: (p) => ({
      title: `Account deletion requested: ${clip(p.businessName || p.name, 80) || (p.role === "seller" ? "a dealer" : "a buyer")}`,
      body: `${p.role === "seller" ? "Dealer" : "Buyer"} account — delete it within ${Number(p.days) > 0 ? Number(p.days) : 30} days, then mark the request handled.`,
      link: "/dashboard/deletions",
    }),
  },
  {
    key: "seller_onboarding_submitted",
    label: "Dealer application submitted",
    description: "A new dealer finished the onboarding wizard (business, lines, documents, terms) and is waiting for review.",
    audience: "admin",
    group: "Sellers",
    defaults: on(true, true, false),
    render: (p) => ({
      title: `Dealer application ready: ${clip(p.businessName, 80) || "dealer"}`,
      body: refTitle(p.city, p.country && p.country !== "PK" ? p.country : "", linesText(p.lines) ? `lines: ${linesText(p.lines)}` : "", typeof p.documents === "number" ? `${p.documents} document${p.documents === 1 ? "" : "s"}` : ""),
      link: p.sellerProfileId ? `/dashboard/sellers/onboarding/${p.sellerProfileId}` : "/dashboard/sellers/onboarding",
    }),
  },
  {
    key: "listing_submitted",
    label: "Listing submitted for review",
    description: "A dealer submitted a listing (stone, furniture, machinery, blocks, supplies or a services portfolio item).",
    audience: "admin",
    group: "Listings",
    defaults: on(true, false, false),
    render: (p) => ({
      title: `${submittedItemLabel(p.vertical)} to review`,
      body: refTitle(p.ref, p.title, p.sellerName ? `by ${p.sellerName}` : ""),
      link: ADMIN_QUEUE_PATH[verticalOf(p.vertical)],
    }),
  },
  {
    key: "provider_submitted",
    label: "Provider profile to review",
    description: "A dealer submitted (or edited) a Services provider profile.",
    audience: "admin",
    group: "Services",
    defaults: on(true, false, false),
    render: (p) => ({
      title: `Provider profile to review: ${clip(p.displayName, 80) || "provider"}`,
      body: p.changes ? "Changes to a live profile." : "New profile waiting for approval.",
      link: "/dashboard/services?tab=providers",
    }),
  },
  {
    key: "new_review",
    label: "New review submitted",
    description: "A review is waiting for moderation.",
    audience: "admin",
    group: "Reviews",
    defaults: on(true, true, false),
    render: (p) => ({
      title: `New review: ${"★".repeat(Math.max(0, Math.min(5, Number(p.rating) || 0)))} from ${clip(p.reviewerName, 60) || "a buyer"}`,
      body: clip(p.snippet, 140),
      link: "/dashboard/reviews",
    }),
  },
  {
    key: "community_reported",
    label: "Community content reported",
    description: "A post or comment in the community was reported for the first time, or hidden after several reports.",
    audience: "admin",
    group: "Community",
    defaults: on(true, false, false),
    render: (p) => ({
      title: `${p.hidden ? "Hidden after several reports" : "Reported"} in c/${clip(p.community, 40)}`,
      body: refTitle(p.reason, clip(p.snippet, 120)),
      link: "/dashboard/community",
    }),
  },
  {
    key: "order_attention",
    label: "Order needs action",
    description: "An order or booking was disputed, a provider accepted a quote, a job was marked finished, or a buyer cancelled.",
    audience: "admin",
    group: "Orders",
    defaults: on(true, true, false),
    render: (p) => ({
      title: `${verticalName(p.vertical)} ${p.vertical === "services" ? "booking" : "order"} needs action`,
      body: refTitle(p.ref, p.title, clip(p.reason, 100) || humanStatus(p.status)),
      link: adminOrderPath(p),
    }),
  },
  {
    key: "message_delivery_failed",
    label: "Message delivery failed",
    description: "An SMS or email could not be delivered (at most one alert per provider every 15 minutes).",
    audience: "admin",
    group: "System",
    defaults: on(true, false, false),
    render: (p) => ({
      title: `${p.channel === "sms" ? "SMS" : "Email"} delivery failed (${p.provider ?? "provider"})`,
      body: clip(p.error, 200) || "Check the delivery log.",
      link: `/dashboard/settings/messages?status=failed${p.channel ? `&channel=${p.channel}` : ""}`,
    }),
  },

  /* ======== seller ======== */
  {
    key: "account_verified",
    label: "Account verified",
    description: "StoneMarket verified your seller account — you can start listing.",
    audience: "seller",
    group: "Account",
    defaults: on(true, true, true),
    render: (p) => ({
      title: "Your seller account is verified",
      body: linesText(p.lines) ? `Approved lines: ${linesText(p.lines)}. You can add listings now.` : "You can add listings now.",
      link: "/dashboard",
    }),
  },
  {
    key: "account_rejected",
    label: "Account not approved",
    description: "StoneMarket could not verify your seller account.",
    audience: "seller",
    group: "Account",
    defaults: on(true, true, false),
    render: (p) => ({
      title: "Your seller account was not approved",
      body: clip(p.reason, 200) || "Contact StoneMarket for details.",
      link: "/onboarding",
    }),
  },
  {
    key: "line_approved",
    label: "Product line approved",
    description: "A product line (Machinery, Blocks, Services…) was approved for your account.",
    audience: "seller",
    group: "Account",
    defaults: on(true, true, false),
    render: (p) => {
      const first = Array.isArray(p.lines) && p.lines.length ? String(p.lines[0]) : "";
      return {
        title: `${linesText(p.lines) || "A product line"} approved`,
        body: "Accept the line's terms once, then add your first listing.",
        link: LINE_PATHS[first] ?? "/dashboard",
      };
    },
  },
  {
    key: "onboarding_received",
    label: "Application received",
    description: "We received your seller application and will review it.",
    audience: "seller",
    group: "Account",
    defaults: on(true, true, false),
    render: () => ({
      title: "We received your seller application",
      body: "We usually review within 1 working day. We'll let you know as soon as your account is verified.",
      link: "/onboarding",
    }),
  },
  {
    key: "onboarding_changes_requested",
    label: "Changes requested on your application",
    description: "StoneMarket needs something changed or added before verifying your account.",
    audience: "seller",
    group: "Account",
    defaults: on(true, true, true),
    render: (p) => ({
      title: "StoneMarket needs a few changes to your application",
      body: clip(p.message, 200) || "Open your application to see what to change.",
      link: "/onboarding",
    }),
  },
  {
    key: "onboarding_reminder",
    label: "Finish your application",
    description: "A reminder when your seller application is not finished yet.",
    audience: "seller",
    group: "Account",
    defaults: on(true, true, false),
    render: (p) => ({
      title: "Finish setting up your seller account",
      body: typeof p.percent === "number" ? `You're ${p.percent}% done${p.nextLabel ? ` — next: ${clip(p.nextLabel, 60)}` : ""}. It takes a few minutes.` : "It takes a few minutes.",
      link: "/onboarding",
    }),
  },
  {
    key: "document_rejected",
    label: "Document not accepted",
    description: "A verification document you uploaded was not accepted.",
    audience: "seller",
    group: "Account",
    defaults: on(true, true, false),
    render: (p) => ({
      title: `Your ${clip(p.kindLabel, 60) || "document"} was not accepted`,
      body: clip(p.reason, 200) ? `${clip(p.reason, 200)} — please upload a new one.` : "Please upload a clearer copy.",
      link: "/onboarding",
    }),
  },
  {
    key: "account_security",
    label: "Account security",
    description: "Your password, phone number or email was changed — so you know at once if it wasn't you.",
    audience: "seller",
    group: "Account",
    defaults: on(true, true, true),
    render: (p) => securityRender(p, "/dashboard/account"),
  },
  {
    key: "listing_approved",
    label: "Listing approved",
    description: "Your listing (any section) was approved.",
    audience: "seller",
    group: "Listings",
    defaults: on(true, true, false),
    render: (p) => ({
      title: `Your ${ITEM_WORD[verticalOf(p.vertical)]} is approved`,
      body: refTitle(p.ref, p.title, p.pendingEncode ? "goes live as soon as the video finishes processing" : "now live"),
      link: SELLER_ITEMS_PATH[verticalOf(p.vertical)],
    }),
  },
  {
    key: "listing_rejected",
    label: "Listing needs changes",
    description: "Your listing (any section) was not approved — the reason is included.",
    audience: "seller",
    group: "Listings",
    defaults: on(true, true, false),
    render: (p) => ({
      title: `Your ${ITEM_WORD[verticalOf(p.vertical)]} needs changes`,
      body: refTitle(p.title, clip(p.reason, 160)),
      link: SELLER_ITEMS_PATH[verticalOf(p.vertical)],
    }),
  },
  {
    key: "video_failed",
    label: "Video failed — re-upload",
    description: "A video could not be processed (too long, upload incomplete or encoding error).",
    audience: "seller",
    group: "Listings",
    defaults: on(true, true, false),
    render: (p) => ({
      title: "A video needs to be re-uploaded",
      body: refTitle(p.title, clip(p.reason, 160) || "The video failed to process — remove it and upload it again."),
      link: SELLER_ITEMS_PATH[verticalOf(p.vertical)],
    }),
  },
  {
    key: "inquiry_forwarded",
    label: "Inquiry forwarded to you",
    description: "StoneMarket forwarded a buyer inquiry on your listing.",
    audience: "seller",
    group: "Leads",
    defaults: on(true, true, false),
    render: (p) => ({
      title: `New inquiry${p.inquiryRef ? ` ${p.inquiryRef}` : ""} forwarded to you`,
      body: refTitle(p.listingTitle, "via StoneMarket"),
      link: sellerInquiryPath(p),
    }),
  },
  {
    key: "inquiry_message",
    label: "New message in an inquiry",
    description: "A new message in an inquiry thread StoneMarket shared with you.",
    audience: "seller",
    group: "Leads",
    defaults: on(true, false, false),
    render: (p) => ({
      title: `New message${p.inquiryRef ? ` on ${p.inquiryRef}` : ""}`,
      body: refTitle(p.listingTitle),
      link: sellerInquiryPath(p),
    }),
  },
  {
    key: "order_created",
    label: "New order",
    description: "StoneMarket created an order for one of your listings.",
    audience: "seller",
    group: "Orders",
    defaults: on(true, true, true),
    render: (p) => ({
      title: "New order for your listing",
      body: refTitle(p.title, "via StoneMarket"),
      link: sellerOrderPath(p),
    }),
  },
  {
    key: "order_update",
    label: "Order status changed",
    description: "An order on your listing moved to a new status.",
    audience: "seller",
    group: "Orders",
    defaults: on(true, true, false),
    render: (p) => ({
      title: `Order ${humanStatus(p.status)}`,
      body: refTitle(p.title, clip(p.note, 120)),
      link: sellerOrderPath(p),
    }),
  },
  {
    key: "review_published",
    label: "Review published",
    description: "A buyer review of your services was published.",
    audience: "seller",
    group: "Reviews",
    defaults: on(true, false, false),
    render: (p) => ({
      title: `New ${Math.max(1, Math.min(5, Number(p.rating) || 5))}-star review published`,
      body: clip(p.snippet, 140),
      link: "/dashboard/services",
    }),
  },
  {
    key: "provider_reviewed",
    label: "Provider profile reviewed",
    description: "StoneMarket approved or rejected your Services provider profile.",
    audience: "seller",
    group: "Services",
    defaults: on(true, true, false),
    render: (p) => ({
      title: p.approved ? "Your provider profile is approved" : "Your provider profile needs changes",
      body: p.approved ? "It goes live once a portfolio item is approved." : clip(p.reason, 200) || "Open your profile for details.",
      link: "/dashboard/services/profile",
    }),
  },
  {
    key: "booking_offered",
    label: "Booking offered to you",
    description: "StoneMarket offered you a service booking — review the quote and accept.",
    audience: "seller",
    group: "Services",
    defaults: on(true, true, false),
    render: (p) => ({
      title: `Booking${p.bookingRef ? ` ${p.bookingRef}` : ""} offered to you`,
      body: refTitle(humanStatus(p.serviceType), p.city, "review the quote and accept"),
      link: p.bookingId ? `/dashboard/services/bookings/${p.bookingId}` : "/dashboard/services/bookings",
    }),
  },
  {
    key: "booking_assigned",
    label: "Booking assigned",
    description: "A booking is assigned to you — the buyer's site details are now in the booking.",
    audience: "seller",
    group: "Services",
    defaults: on(true, true, true),
    render: (p) => ({
      title: `Booking${p.bookingRef ? ` ${p.bookingRef}` : ""} assigned to you`,
      body: refTitle(humanStatus(p.serviceType), p.city, "open the booking for the site details"),
      link: p.bookingId ? `/dashboard/services/bookings/${p.bookingId}` : "/dashboard/services/bookings",
    }),
  },
  {
    key: "booking_update",
    label: "Booking status changed",
    description: "A booking of yours moved to a new status.",
    audience: "seller",
    group: "Services",
    defaults: on(true, false, false),
    render: (p) => ({
      title: `Booking${p.bookingRef ? ` ${p.bookingRef}` : ""} ${humanStatus(p.status)}`,
      body: refTitle(humanStatus(p.serviceType), clip(p.note, 120)),
      link: p.bookingId ? `/dashboard/services/bookings/${p.bookingId}` : "/dashboard/services/bookings",
    }),
  },

  /* ======== buyer (API + preferences only for now) ======== */
  {
    key: "inquiry_reply",
    label: "Reply to your inquiry",
    description: "StoneMarket or the seller replied in your inquiry thread.",
    audience: "buyer",
    group: "Leads",
    defaults: on(true, true, false),
    render: (p) => ({
      title: `New reply${p.inquiryRef ? ` on ${p.inquiryRef}` : ""}`,
      body: refTitle(p.listingTitle),
      link: p.inquiryId ? `/inquiries/${threadSegment(p)}${p.inquiryId}` : "/inquiries",
    }),
  },
  {
    key: "buyer_order_update",
    label: "Order status changed",
    description: "Your order moved to a new status.",
    audience: "buyer",
    group: "Orders",
    defaults: on(true, true, false),
    render: (p) => ({
      title: `Your order is ${humanStatus(p.status)}`,
      body: refTitle(p.title),
      link: "/orders",
    }),
  },
  {
    key: "booking_quote_ready",
    label: "Booking quote ready",
    description: "StoneMarket sent the quote for your service booking.",
    audience: "buyer",
    group: "Services",
    defaults: on(true, true, true),
    render: (p) => ({
      title: `Your quote${p.bookingRef ? ` for ${p.bookingRef}` : ""} is ready`,
      body: refTitle(humanStatus(p.serviceType), p.totalAmount ? `total Rs ${Number(p.totalAmount).toLocaleString("en-US")}` : ""),
      link: p.bookingId ? `/bookings/${p.bookingId}` : "/bookings",
    }),
  },
  {
    key: "buyer_account_security",
    label: "Account security",
    description: "Your password, phone number or email was changed — so you know at once if it wasn't you.",
    audience: "buyer",
    group: "Account",
    defaults: on(true, true, true),
    render: (p) => securityRender(p, "/profile"),
  },
];

const BY_KEY = new Map(NOTIFY_EVENTS.map((e) => [e.key, e]));

export const notifyEvent = (key: string): NotifyEventDef | undefined => BY_KEY.get(key);
export const eventsFor = (audience: NotifyAudience): NotifyEventDef[] => NOTIFY_EVENTS.filter((e) => e.audience === audience);
export const eventKeysInGroup = (audience: NotifyAudience, group: string): string[] =>
  eventsFor(audience)
    .filter((e) => e.group === group)
    .map((e) => e.key);

/** Render an event; unknown keys render as a plain line (never throws). */
export const renderEvent = (key: string, payload: NotifyPayload = {}): Rendered => {
  const def = BY_KEY.get(key);
  if (!def) return { title: key.replace(/_/g, " "), body: "", link: null };
  try {
    const r = def.render(payload ?? {});
    return { title: clip(r.title, 160) || def.label, body: clip(r.body, 300), link: r.link || null };
  } catch {
    return { title: def.label, body: "", link: null };
  }
};

/* ---------------- preferences (personal) ---------------- */

/**
 * A recipient's own defaults. Admin events: in-app as the team default,
 * personal email/SMS copies OFF (the team inbox / team phones carry them).
 */
export const personalDefaults = (def: NotifyEventDef): Channels =>
  def.audience === "admin" ? on(def.defaults.inApp, false, false) : { ...def.defaults };

const asBool = (v: unknown, fallback: boolean) => (typeof v === "boolean" ? v : fallback);

/** Stored prefs laid over the defaults; only this audience's events, unknown keys dropped. */
export const mergePrefs = (audience: NotifyAudience, stored: unknown): Record<string, Channels> => {
  const raw = stored && typeof stored === "object" && !Array.isArray(stored) ? (stored as Record<string, any>) : {};
  const out: Record<string, Channels> = {};
  for (const def of eventsFor(audience)) {
    const d = personalDefaults(def);
    const s = raw[def.key] && typeof raw[def.key] === "object" ? raw[def.key] : {};
    out[def.key] = { inApp: asBool(s.inApp, d.inApp), email: asBool(s.email, d.email), sms: asBool(s.sms, d.sms) };
  }
  return out;
};

/** Only the values that differ from the defaults are worth storing. */
export const prefsDiff = (audience: NotifyAudience, prefs: Record<string, Channels>): Record<string, Partial<Channels>> => {
  const out: Record<string, Partial<Channels>> = {};
  for (const def of eventsFor(audience)) {
    const d = personalDefaults(def);
    const p = prefs[def.key];
    if (!p) continue;
    const diff: Partial<Channels> = {};
    for (const c of NOTIFY_CHANNELS) if (typeof p[c] === "boolean" && p[c] !== d[c]) diff[c] = p[c];
    if (Object.keys(diff).length) out[def.key] = diff;
  }
  return out;
};

/* ---------------- team routing (admin events) ---------------- */

export interface TeamRecipients {
  /** Every admin user (Chunk 3: "every admin with the event's permission"). */
  allAdmins: boolean;
  /** Picked admin users when allAdmins is false. */
  userIds: string[];
  /** Settings → Email team inbox (the pre-notification team email recipients). */
  teamInbox: boolean;
  extraEmails: string[];
  extraPhones: string[];
}

export interface TeamRoute {
  channels: Channels;
  recipients: TeamRecipients;
}

export const defaultTeamRecipients = (): TeamRecipients => ({ allAdmins: true, userIds: [], teamInbox: true, extraEmails: [], extraPhones: [] });

const strList = (v: unknown, max: number): string[] =>
  Array.isArray(v) ? [...new Set(v.map((s) => String(s ?? "").trim()).filter(Boolean))].slice(0, max) : [];

/** Stored routing (possibly partial / older) over the defaults, for every admin event. */
export const mergeTeamRouting = (stored: unknown): Record<string, TeamRoute> => {
  const raw = stored && typeof stored === "object" && !Array.isArray(stored) ? (stored as Record<string, any>) : {};
  const out: Record<string, TeamRoute> = {};
  for (const def of eventsFor("admin")) {
    const s = raw[def.key] && typeof raw[def.key] === "object" ? raw[def.key] : {};
    const ch = s.channels && typeof s.channels === "object" ? s.channels : {};
    const r = s.recipients && typeof s.recipients === "object" ? s.recipients : {};
    const d = defaultTeamRecipients();
    out[def.key] = {
      channels: { inApp: asBool(ch.inApp, def.defaults.inApp), email: asBool(ch.email, def.defaults.email), sms: asBool(ch.sms, def.defaults.sms) },
      recipients: {
        allAdmins: asBool(r.allAdmins, d.allAdmins),
        userIds: strList(r.userIds, 50).filter((id) => /^[a-f0-9]{24}$/.test(id)),
        teamInbox: asBool(r.teamInbox, d.teamInbox),
        extraEmails: strList(Array.isArray(r.extraEmails) ? r.extraEmails.map((s: unknown) => String(s ?? "").toLowerCase()) : [], 20),
        extraPhones: strList(r.extraPhones, 20),
      },
    };
  }
  return out;
};

/** Admin users who receive an event personally (in-app, personal email/SMS copies). */
export const pickTeamAdmins = <A extends { id: string }>(route: TeamRoute, admins: A[]): A[] =>
  route.recipients.allAdmins ? admins : admins.filter((a) => route.recipients.userIds.includes(a.id));

/* ---------------- channel decision ---------------- */

export interface Availability {
  email: boolean;
  sms: boolean;
}

/**
 * Channels one USER receives an event on: their own prefs ∧ (admin events:
 * the team channel switch) ∧ provider availability ∧ having an address.
 * In-app needs nothing but the switches.
 */
export const decideChannels = (opts: {
  prefs: Channels;
  team?: Channels | null;
  available: Availability;
  contact: { email: boolean; phone: boolean };
}): Channels => {
  const t = opts.team ?? on(true, true, true);
  return {
    inApp: opts.prefs.inApp && t.inApp,
    email: opts.prefs.email && t.email && opts.available.email && opts.contact.email,
    sms: opts.prefs.sms && t.sms && opts.available.sms && opts.contact.phone,
  };
};

/* ---------------- quiet hours (Asia/Karachi, SMS only) ---------------- */

export interface QuietHours {
  enabled: boolean;
  /** "HH:MM" Pakistan time. */
  start: string;
  end: string;
}

export const DEFAULT_QUIET_HOURS: QuietHours = { enabled: false, start: "22:00", end: "08:00" };
const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;
/** Pakistan has no DST: PKT = UTC+5 all year. */
const PKT_OFFSET_MIN = 5 * 60;

export const isHHMM = (s: unknown): s is string => typeof s === "string" && HHMM.test(s);
const toMin = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));

export const normalizeQuietHours = (raw: unknown): QuietHours => {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    enabled: r.enabled === true,
    start: isHHMM(r.start) ? r.start : DEFAULT_QUIET_HOURS.start,
    end: isHHMM(r.end) ? r.end : DEFAULT_QUIET_HOURS.end,
  };
};

const pktMinuteOfDay = (now: Date) => (((now.getUTCHours() * 60 + now.getUTCMinutes() + PKT_OFFSET_MIN) % 1440) + 1440) % 1440;

/** True while `now` is inside the window (wraps past midnight; start == end = never). */
export const inQuietHours = (qh: QuietHours | null | undefined, now: Date): boolean => {
  if (!qh?.enabled || !isHHMM(qh.start) || !isHHMM(qh.end)) return false;
  const s = toMin(qh.start);
  const e = toMin(qh.end);
  if (s === e) return false;
  const m = pktMinuteOfDay(now);
  return s < e ? m >= s && m < e : m >= s || m < e;
};

/** When a deferred SMS may go: `now` outside the window, else the window's end (PKT). */
export const smsSendAt = (qh: QuietHours | null | undefined, now: Date): Date => {
  if (!inQuietHours(qh, now)) return now;
  const m = pktMinuteOfDay(now);
  const e = toMin(qh!.end);
  const wait = (e - m + 1440) % 1440;
  const at = new Date(now.getTime() + wait * 60_000);
  at.setUTCSeconds(0, 0);
  return at;
};

/** SMS text: one line, title + body, capped to two segments. */
export const smsText = (r: Rendered, linkBase?: string): string => {
  const link = r.link && linkBase ? ` ${linkBase.replace(/\/$/, "")}${r.link}` : "";
  const text = `StoneMarket: ${r.title}${r.body ? ` — ${r.body}` : ""}`;
  const max = 300 - link.length;
  return (text.length > max ? `${text.slice(0, max - 1)}…` : text) + link;
};
