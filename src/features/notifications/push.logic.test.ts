import { permissionStep, pushOpenPlan } from './push.logic';

const both = { buyer: true, seller: true };
const ID = '6b07c9a32735c13fd02ccbd3';

describe('pushOpenPlan', () => {
  it('opens the buyer screen of a buyer notification', () => {
    expect(pushOpenPlan({ route: `/inquiries/${ID}`, link: `/inquiries/${ID}`, notificationId: ID }, both)).toEqual({
      role: 'buyer',
      path: `/inquiries/${ID}`,
      notificationId: ID,
    });
  });

  it('reads the seller side from a /dashboard path', () => {
    const plan = pushOpenPlan({ route: `/dashboard/inquiries/${ID}`, notificationId: ID }, both);
    expect(plan?.role).toBe('seller');
    expect(plan?.path).toBe(`/dashboard/inquiries/${ID}`);
  });

  it('falls back to the inbox when the app has no screen for it', () => {
    expect(pushOpenPlan({ link: '/some/unknown/page' }, both)).toEqual({ role: 'buyer', path: '/notifications', notificationId: null });
    expect(pushOpenPlan({ route: '/dashboard/notifications' }, both)?.path).toBe('/dashboard/notifications');
  });

  it('never navigates to an absolute URL from a payload', () => {
    expect(pushOpenPlan({ route: 'https://evil.example/x' }, both)?.path).toBe('/notifications');
    expect(pushOpenPlan({ route: '//evil.example/x' }, both)?.path).toBe('/notifications');
  });

  it('does nothing when that side is signed out, or the payload is empty', () => {
    expect(pushOpenPlan({ route: `/dashboard/orders/${ID}` }, { buyer: true, seller: false })).toBeNull();
    expect(pushOpenPlan({ route: '/orders' }, { buyer: false, seller: true })).toBeNull();
    expect(pushOpenPlan({}, both)).toBeNull();
    expect(pushOpenPlan(null, both)).toBeNull();
  });

  it('ignores a notification id that is not an id', () => {
    expect(pushOpenPlan({ route: '/orders', notificationId: '../read-all' }, both)?.notificationId).toBeNull();
  });
});

describe('permissionStep', () => {
  it('asks only while the system prompt is still available', () => {
    expect(permissionStep({ granted: true, canAskAgain: false })).toBe('granted');
    expect(permissionStep({ granted: false, canAskAgain: true })).toBe('ask');
    expect(permissionStep({ granted: false, canAskAgain: false })).toBe('blocked');
  });
});
