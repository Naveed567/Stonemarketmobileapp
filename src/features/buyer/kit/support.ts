import { useMobileConfig } from '@/config/hooks';
import { trackCta, type EventVertical } from '@/lib/analytics';
import { openExternal, whatsappUrl } from '@/navigation/links';
import { showToast } from '@/ui';

export interface TeamContact {
  /** Digits with country code, or null when the owner has not set one. */
  whatsappNumber: string | null;
  supportPhone: string | null;
  /** Opens WhatsApp to the StoneMarket desk with a prefilled message. `listing` adds the CTA event the web sends. */
  openWhatsApp: (text: string, listing?: { id: string; vertical: EventVertical }) => void;
  /** Dials the StoneMarket support line. */
  call: (listing?: { id: string; vertical: EventVertical }) => void;
}

/**
 * The ONLY contact a buyer ever gets: the StoneMarket desk (numbers from
 * `/api/mobile/config`). No listing in any section carries a seller's phone —
 * never build a wa.me / tel: link from anything else.
 */
export const useTeamContact = (): TeamContact => {
  const { config } = useMobileConfig();
  const { whatsappNumber, supportPhone } = config;
  return {
    whatsappNumber,
    supportPhone,
    openWhatsApp: (text, listing) => {
      if (!whatsappNumber) return;
      if (listing) trackCta(listing.id, 'whatsapp', listing.vertical);
      void openExternal(whatsappUrl(whatsappNumber, text)).then((ok) => {
        if (!ok) showToast({ kind: 'error', message: 'WhatsApp could not be opened on this phone.' });
      });
    },
    call: (listing) => {
      if (!supportPhone) return;
      if (listing) trackCta(listing.id, 'call', listing.vertical);
      void openExternal(`tel:+${supportPhone.replace(/[^\d]/g, '')}`);
    },
  };
};
