/**
 * Which product lines a seller sees — pure (tested in lines.test.ts).
 *
 * A line shows only while it is APPROVED for the seller AND its feature flag
 * is on (`/api/mobile/config`). Furniture & decor is a sibling of stone, not a
 * line: every verified seller gets it while the furniture flag is on. Stone
 * has no flag. Legacy rows with no `verticals` mean STONE; `IMPORT` reads as
 * BLOCKS (both through `normalizeVerticals` from the shared schema).
 */
import { LINE_TERMS, lineTermsCurrent, normalizeVerticals, type LineTermsRecord, type TermsLine, type Vertical } from '@shared/seller-schema';

export type SellerLineKey = 'stone' | 'furniture' | 'machinery' | 'blocks' | 'services' | 'supplies';

export interface LineFlagsIn {
  machinery: boolean;
  blocks: boolean;
  furniture: boolean;
  services: boolean;
  supplies: boolean;
}

export interface SellerProfileLike {
  verificationStatus?: string | null;
  verticals?: readonly string[] | null;
  requestedVerticals?: readonly string[] | null;
  lineTerms?: readonly { line: string; version: string | number; acceptedAt?: string }[] | null;
}

export interface SellerLine {
  key: SellerLineKey;
  /** Short name for tabs, tiles and headers. */
  label: string;
  /** What the seller lists there ("machine", "block lot"). */
  noun: string;
  /** The `Vertical` behind it (furniture rides on the account, not on a line). */
  vertical: Vertical | null;
  /** Line terms to accept before the first listing; null = none. */
  termsLine: TermsLine | null;
  termsAccepted: boolean;
}

const META: Record<SellerLineKey, Pick<SellerLine, 'label' | 'noun' | 'vertical' | 'termsLine'>> = {
  stone: { label: 'Stone', noun: 'listing', vertical: 'STONE', termsLine: null },
  furniture: { label: 'Furniture & decor', noun: 'piece', vertical: null, termsLine: null },
  machinery: { label: 'Machinery', noun: 'machine', vertical: 'MACHINERY', termsLine: 'MACHINERY' },
  blocks: { label: 'Blocks', noun: 'block lot', vertical: 'BLOCKS', termsLine: 'BLOCKS' },
  services: { label: 'Services', noun: 'service', vertical: 'SERVICES', termsLine: 'SERVICES' },
  supplies: { label: 'Supplies', noun: 'supply listing', vertical: 'SUPPLIES', termsLine: 'SUPPLIES' },
};

export const LINE_ORDER: readonly SellerLineKey[] = ['stone', 'furniture', 'machinery', 'blocks', 'services', 'supplies'];

export const approvedVerticals = (profile: SellerProfileLike | null | undefined): Vertical[] =>
  profile ? normalizeVerticals(profile.verticals ?? [], true) : [];

const termsRecords = (profile: SellerProfileLike | null | undefined): LineTermsRecord[] =>
  (profile?.lineTerms ?? []).map((r) => ({ line: r.line, version: String(r.version), acceptedAt: r.acceptedAt ?? '' })) as unknown as LineTermsRecord[];

export const lineTermsAccepted = (profile: SellerProfileLike | null | undefined, line: TermsLine): boolean => lineTermsCurrent(termsRecords(profile), line);

/** The lines to show, in a fixed order. Nothing for an unverified seller (they are held on onboarding). */
export const sellerLines = (profile: SellerProfileLike | null | undefined, flags: LineFlagsIn): SellerLine[] => {
  if (!profile || profile.verificationStatus !== 'verified') return [];
  const approved = approvedVerticals(profile);
  const on: Record<SellerLineKey, boolean> = {
    stone: approved.includes('STONE'),
    furniture: flags.furniture,
    machinery: flags.machinery && approved.includes('MACHINERY'),
    blocks: flags.blocks && approved.includes('BLOCKS'),
    services: flags.services && approved.includes('SERVICES'),
    supplies: flags.supplies && approved.includes('SUPPLIES'),
  };
  return LINE_ORDER.filter((key) => on[key]).map((key) => {
    const meta = META[key];
    return { key, ...meta, termsAccepted: meta.termsLine ? lineTermsAccepted(profile, meta.termsLine) : true };
  });
};

export const hasLine = (lines: readonly SellerLine[], key: SellerLineKey): boolean => lines.some((l) => l.key === key);

/** Lines asked for but not approved yet ("Machinery — waiting for approval"). */
export const pendingLines = (profile: SellerProfileLike | null | undefined): Vertical[] => {
  if (!profile) return [];
  const approved = approvedVerticals(profile);
  return normalizeVerticals(profile.requestedVerticals ?? [], false).filter((v) => !approved.includes(v));
};

/** Why a line's screens are closed, or null when they are open. */
export type LineBlock = 'not-verified' | 'flag-off' | 'not-approved' | 'terms';
export const lineBlock = (profile: SellerProfileLike | null | undefined, flags: LineFlagsIn, key: SellerLineKey): LineBlock | null => {
  if (!profile || profile.verificationStatus !== 'verified') return 'not-verified';
  if (key !== 'stone' && !flags[key]) return 'flag-off';
  const meta = META[key];
  if (meta.vertical && !approvedVerticals(profile).includes(meta.vertical)) return 'not-approved';
  if (meta.termsLine && !lineTermsAccepted(profile, meta.termsLine)) return 'terms';
  return null;
};

export const lineMeta = (key: SellerLineKey) => META[key];
export const lineTermsText = (line: TermsLine) => LINE_TERMS[line];

/** Where the Listings tab / quick-add lands for this seller (web: `dashboardHomeFor` / `quickAddHrefFor`). */
export const primaryLine = (lines: readonly SellerLine[]): SellerLineKey | null => lines[0]?.key ?? null;
