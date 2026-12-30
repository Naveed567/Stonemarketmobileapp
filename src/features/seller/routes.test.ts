import { MOBILE_ROUTES, mobileRouteFor } from '@shared/mobile-schema';

import { resolveLink } from '@/navigation/route-map';

import { sellerPathFor, sellerRoutes } from './routes';

const ID = '6b07c9a32735c13fd02ccbd3';

describe('sellerRoutes', () => {
  it('mirrors the seller web paths', () => {
    expect(sellerRoutes.listingEdit(ID)).toBe(`/dashboard/listings/${ID}/edit`);
    expect(sellerRoutes.sectionForm('machinery')).toBe('/dashboard/machinery/new');
    expect(sellerRoutes.sectionForm('blocks', ID)).toBe(`/dashboard/blocks/new?id=${ID}`);
    expect(sellerRoutes.inquiries()).toBe('/dashboard/inquiries');
    expect(sellerRoutes.inquiries('supplies')).toBe('/dashboard/inquiries?vertical=supplies');
    expect(sellerRoutes.inquiry(ID)).toBe(`/dashboard/inquiries/${ID}`);
    expect(sellerRoutes.inquiry(ID, 'furniture')).toBe(`/dashboard/inquiries/furniture/${ID}`);
    expect(sellerRoutes.order(ID, 'furniture')).toBe(`/dashboard/orders/furniture/${ID}`);
    expect(sellerRoutes.orders('furniture')).toBe('/dashboard/orders?vertical=furniture');
    expect(sellerRoutes.servicesPortfolioForm(ID)).toBe(`/dashboard/services/portfolio/new?id=${ID}`);
    expect(sellerRoutes.onboarding('documents')).toBe('/onboarding?step=documents');
  });
});

describe('sellerPathFor — every seller route the API can send has a screen', () => {
  it('accepts every pattern of MOBILE_ROUTES.seller (the notification contract)', () => {
    for (const pattern of MOBILE_ROUTES.seller) {
      const path = pattern.replace(':id', ID);
      expect({ pattern, to: sellerPathFor(path) }).toEqual({ pattern, to: path });
      // …and the route the API computes for that link opens the same screen
      expect(sellerPathFor(mobileRouteFor('seller', path))).toBe(path);
    }
  });

  it('keeps query strings and maps the web-only pages', () => {
    expect(sellerPathFor('/dashboard/inquiries', '?vertical=supplies')).toBe('/dashboard/inquiries?vertical=supplies');
    expect(sellerPathFor('/onboarding', '?step=terms')).toBe('/onboarding?step=terms');
    expect(sellerPathFor('/dashboard/machinery/new', `?id=${ID}`)).toBe(`/dashboard/machinery/new?id=${ID}`);
    expect(sellerPathFor(`/dashboard/listings/${ID}/preview`)).toBe(`/dashboard/listings/${ID}/edit`);
    expect(sellerPathFor('/dashboard/')).toBe('/dashboard');
    expect(sellerPathFor('/')).toBe('/dashboard');
  });

  it('returns null for pages the app does not have', () => {
    expect(sellerPathFor('/dashboard/nope')).toBeNull();
    expect(sellerPathFor('/filming-guide')).toBeNull();
    expect(sellerPathFor(`/dashboard/orders/furniture/${ID}/extra`)).toBeNull();
  });

  it('is what resolveLink uses for seller links (unknown dashboard pages fall back to the dashboard)', () => {
    expect(resolveLink(`https://seller.stonemarket.pk/dashboard/services/bookings/${ID}`)).toEqual({ path: `/dashboard/services/bookings/${ID}`, mode: 'seller' });
    expect(resolveLink('stonemarket://dashboard/settings/notifications')).toEqual({ path: '/dashboard/settings/notifications', mode: 'seller' });
    expect(resolveLink('/dashboard/unknown/page')).toEqual({ path: '/dashboard', mode: 'seller' });
    expect(resolveLink(`/dashboard/inquiries/furniture/${ID}`)?.path).toBe(`/dashboard/inquiries/furniture/${ID}`);
  });

  it('the fallback route for unknown notification links is a seller screen', () => {
    expect(sellerPathFor(mobileRouteFor('seller', '/somewhere/else'))).toBe('/dashboard/notifications');
  });
});
