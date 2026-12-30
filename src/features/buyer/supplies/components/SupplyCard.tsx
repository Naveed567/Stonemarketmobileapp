import { hasVideo } from '../../machinery/common/media';
import { SectionCard } from '../../machinery/common/SectionCard';
import { supplyBrandLine, supplyKind, supplyPlaceLabel, supplyPrice, supplyPriceOnRequest, supplyStock } from '../model';
import type { PublicSupply } from '../types';

export interface SupplyCardProps {
  item: PublicSupply;
  /** `row` = the feed's full-width row (as the site on a phone), `grid` = a cell of a related strip. */
  layout?: 'grid' | 'row';
  onPress: (id: string) => void;
}

/**
 * A supply in a feed: what it is, title, brand (+ model) and "Made in", the
 * price per unit, stock, the place. Brand and origin ARE shown for supplies;
 * the seller never is.
 */
export function SupplyCard({ item, layout = 'row', onPress }: SupplyCardProps) {
  return (
    <SectionCard
      id={item.id}
      coverUrl={item.coverUrl}
      video={hasVideo(item.media)}
      badge={supplyKind(item)}
      title={item.title}
      lines={[supplyBrandLine(item)]}
      price={supplyPrice(item)}
      priceOnRequest={supplyPriceOnRequest(item)}
      place={[supplyPlaceLabel(item), supplyStock(item)].filter(Boolean).join(' · ')}
      layout={layout}
      onPress={onPress}
    />
  );
}
