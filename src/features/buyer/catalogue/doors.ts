/**
 * Doors of the buyer Home and Help screens, and where a link inside an FAQ
 * answer leads. Pure; tested in doors.test.ts.
 */
import { appRoutes, resolveLink } from '@/navigation/route-map';

export type SectionKey = 'furniture' | 'machinery' | 'supplies' | 'blocks' | 'services';

export interface Door {
  key: string;
  label: string;
  caption?: string;
  /** Ionicons name. */
  icon: 'grid-outline' | 'pricetags-outline' | 'calculator-outline' | 'cafe-outline' | 'cog-outline' | 'color-fill-outline' | 'cube-outline' | 'construct-outline' | 'film-outline' | 'star-outline';
  path: string;
}

/** Always shown on Home: the category browser and the two price tools. */
export const TOOL_DOORS: readonly Door[] = [
  { key: 'categories', label: 'Categories', caption: 'Browse by type', icon: 'grid-outline', path: appRoutes.categories },
  { key: 'rate-list', label: 'Rate list', caption: "This month's prices", icon: 'pricetags-outline', path: appRoutes.rateList },
  { key: 'calculator', label: 'Calculator', caption: 'Sq ft and cost', icon: 'calculator-outline', path: appRoutes.calculator },
];

/** Always shown beside the section doors: the video feed and what buyers say. */
export const MORE_DOORS: readonly Door[] = [
  { key: 'reels', label: 'Stone videos', icon: 'film-outline', path: appRoutes.reels() },
  { key: 'reviews', label: 'Reviews', icon: 'star-outline', path: appRoutes.reviews },
];

const SECTION_DOORS: readonly (Door & { key: SectionKey })[] = [
  { key: 'furniture', label: 'Furniture & decor', icon: 'cafe-outline', path: appRoutes.furniture() },
  { key: 'machinery', label: 'Machinery', icon: 'cog-outline', path: appRoutes.machinery() },
  { key: 'supplies', label: 'Supplies', icon: 'color-fill-outline', path: appRoutes.supplies() },
  { key: 'blocks', label: 'Blocks', icon: 'cube-outline', path: appRoutes.blocks() },
  { key: 'services', label: 'Services', icon: 'construct-outline', path: appRoutes.services() },
];

/** The chrome rule: a section's door exists only while `visible[key]` (flag on AND ≥ 1 live item). */
export const sectionDoors = (visible: Partial<Record<SectionKey, boolean>> | null | undefined): Door[] => SECTION_DOORS.filter((d) => visible?.[d.key] === true);

/** The calculator with a stone preselected (the site's `/calculator?stone=<ref>`). */
export const calculatorPath = (refNumber?: string | null): string => (refNumber ? `${appRoutes.calculator}?stone=${encodeURIComponent(refNumber)}` : appRoutes.calculator);

export type LinkTarget =
  /** A screen of the app. */
  | { kind: 'app'; path: string }
  /** The StoneMarket desk on WhatsApp (the number comes from the remote config, not from the link). */
  | { kind: 'whatsapp' }
  /** A page that has no screen — opened in the in-app browser. `url` is absolute, or a buyer-site path. */
  | { kind: 'web'; url: string };

/** Where a link inside an FAQ answer (`[text](/rate-list)`, `[text](https://…)`) leads. Null for anything that is not a link we open. */
export const linkTarget = (link: string | null | undefined): LinkTarget | null => {
  const raw = String(link ?? '').trim();
  if (!raw) return null;
  if (/^https:\/\/(wa\.me|api\.whatsapp\.com)\//i.test(raw)) return { kind: 'whatsapp' };
  const inApp = raw.startsWith('/') || /^https?:\/\//i.test(raw) ? resolveLink(raw) : null;
  if (inApp && inApp.mode !== 'seller') return { kind: 'app', path: inApp.path };
  if (raw.startsWith('/') || /^https:\/\//i.test(raw)) return { kind: 'web', url: raw };
  return null;
};
