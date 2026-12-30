import { Share } from 'react-native';

import { webUrl } from '@/navigation/links';
import { showToast } from '@/ui';

/** Public URL of a live item on the buyer site, tagged like the web's "Copy link" (`?utm_source=seller`). */
export const publicUrlFor = (path: string): string => `${webUrl('buyer', path)}${path.includes('?') ? '&' : '?'}utm_source=seller`;

/**
 * Opens the system share sheet with the item's public link (WhatsApp, copy,
 * anything). Only for live items — a draft has no public page.
 */
export const sharePublicLink = async (path: string, title?: string): Promise<void> => {
  const url = publicUrlFor(path);
  try {
    await Share.share({ message: title ? `${title}\n${url}` : url, url, title });
  } catch {
    showToast({ kind: 'error', message: 'Could not open the share sheet.' });
  }
};
