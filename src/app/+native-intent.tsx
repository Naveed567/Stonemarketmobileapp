import { resolveLink } from '@/navigation/route-map';

/**
 * Every link that opens the app passes through here first: a web URL
 * (https://stonemarket.pk/listing/…, https://seller.stonemarket.pk/dashboard/…)
 * or a `stonemarket://` link is rewritten to the app's own path by the route
 * map. Links the app has no screen for open the start screen.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    return resolveLink(path)?.path ?? '/';
  } catch {
    return '/';
  }
}
