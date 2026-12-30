import { useRouter } from 'expo-router';

import { useFlags } from '@/config/hooks';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { Button } from '@/ui';

import { orderCanBookService } from '../model';

export interface OrderServiceCtaProps {
  orderId: string;
  /** The order's section — the booking form reads the stone, city and delivery address from it. */
  vertical: 'stone' | 'furniture';
  orderStatus: string;
}

/**
 * "Book fixing or polishing for this order" — the buyer site's line on an
 * order card: shown while the Services flag is on
 * and the order is not cancelled / disputed. Opens the booking form linked to
 * the order. Renders nothing otherwise, so it can be dropped in as is.
 */
export function OrderServiceCta({ orderId, vertical, orderStatus }: OrderServiceCtaProps) {
  const router = useRouter();
  const flags = useFlags();
  if (!flags.services || !orderCanBookService(orderStatus)) return null;
  return (
    <Button
      label="Book fixing or polishing for this order"
      variant="secondary"
      icon="hammer-outline"
      iconRight="chevron-forward"
      onPress={() => router.push(href(appRoutes.serviceBook({ order: orderId, vertical })))}
    />
  );
}
