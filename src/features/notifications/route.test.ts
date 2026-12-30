import { eventsFor, renderEvent } from '@shared/notify-schema';

import { filterId, filterQuery, groupLabel, groupsFor, inboxPath, notificationTarget } from './route';

const ID = '6b211242a9009249e38fedf7';

describe('notification → app path', () => {
  it('opens the buyer screens the API names', () => {
    expect(notificationTarget('buyer', { route: `/inquiries/${ID}`, link: `/inquiries/${ID}` })).toBe(`/inquiries/${ID}`);
    expect(notificationTarget('buyer', { route: `/inquiries/furniture/${ID}`, link: null })).toBe(`/inquiries/furniture/${ID}`);
    expect(notificationTarget('buyer', { route: '/orders', link: '/orders' })).toBe('/orders');
    expect(notificationTarget('buyer', { route: `/bookings/${ID}`, link: null })).toBe(`/bookings/${ID}`);
    // the site's /profile is the app's account tab
    expect(notificationTarget('buyer', { route: '/profile', link: '/profile' })).toBe('/account');
  });

  it('derives the route from the web link when the API sent none', () => {
    expect(notificationTarget('buyer', { link: `/inquiries/supplies/${ID}` })).toBe(`/inquiries/supplies/${ID}`);
    expect(notificationTarget('seller', { link: `/dashboard/inquiries/${ID}` })).toBe(`/dashboard/inquiries/${ID}`);
  });

  it('stays on the list for the inbox itself, unknown pages and unsafe values', () => {
    expect(notificationTarget('buyer', { route: '/notifications', link: null })).toBeNull();
    expect(notificationTarget('seller', { route: '/dashboard/notifications', link: null })).toBeNull();
    expect(notificationTarget('buyer', { link: '/somewhere/else' })).toBeNull();
    expect(notificationTarget('buyer', { link: null })).toBeNull();
    expect(notificationTarget('buyer', { route: 'https://evil.example/inquiries', link: null })).toBeNull();
    expect(notificationTarget('buyer', { route: '//evil.example', link: null })).toBeNull();
    expect(notificationTarget('buyer', { route: '   ', link: null })).toBeNull();
  });

  it('never crosses to the other side of the app', () => {
    expect(notificationTarget('buyer', { route: '/dashboard/orders', link: null })).toBeNull();
    expect(notificationTarget('seller', { route: `/inquiries/${ID}`, link: null })).toBeNull();
  });

  it('opens the seller screens', () => {
    expect(notificationTarget('seller', { route: '/dashboard/listings', link: null })).toBe('/dashboard/listings');
    expect(notificationTarget('seller', { route: `/dashboard/orders/${ID}`, link: null })).toBe(`/dashboard/orders/${ID}`);
  });

  it('resolves every link the catalogue can render, for both roles, without throwing', () => {
    for (const role of ['buyer', 'seller'] as const) {
      for (const event of eventsFor(role)) {
        const { link } = renderEvent(event.key, { inquiryId: ID, orderId: ID, bookingId: ID, listingId: ID, vertical: 'stone' });
        const target = notificationTarget(role, { link });
        if (target !== null) {
          expect(target.startsWith('/')).toBe(true);
          expect(target.startsWith(role === 'seller' ? '/dashboard' : '/') || target === '/onboarding').toBe(true);
          if (role === 'buyer') expect(target.startsWith('/dashboard')).toBe(false);
        }
      }
    }
  });
});

describe('inbox filters', () => {
  it('knows each role inbox path', () => {
    expect(inboxPath('buyer')).toBe('/notifications');
    expect(inboxPath('seller')).toBe('/dashboard/notifications');
  });

  it('offers only the groups a role can receive', () => {
    expect(groupsFor('buyer')).toEqual(['Leads', 'Orders', 'Services', 'Account']);
    const seller = groupsFor('seller');
    expect(seller).toContain('Listings');
    expect(seller).not.toContain('Sellers');
    expect(groupLabel('Leads')).toBe('Inquiries');
    expect(groupLabel('Orders')).toBe('Orders');
  });

  it('turns a filter into the API query', () => {
    expect(filterQuery({ kind: 'all' })).toEqual({});
    expect(filterQuery({ kind: 'unread' })).toEqual({ unread: '1' });
    expect(filterQuery({ kind: 'group', group: 'Orders' })).toEqual({ group: 'Orders' });
    expect(filterId({ kind: 'group', group: 'Orders' })).toBe('group:Orders');
    expect(filterId({ kind: 'unread' })).toBe('unread');
  });
});
