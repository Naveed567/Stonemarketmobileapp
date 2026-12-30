import { publicListingPath } from '@shared/listing-schema';

import { accountFor, appRoutes, homeFor, idFromListingParam, resolveLink } from './route-map';

const ID = '6b07c9a32735c13fd02ccbd3';

describe('appRoutes', () => {
  it('builds auth paths with role and optional phone', () => {
    expect(appRoutes.signIn('buyer')).toBe('/sign-in?role=buyer');
    expect(appRoutes.signUp('seller', '03001234567')).toBe('/sign-up?role=seller&phone=03001234567');
    expect(appRoutes.forgotPassword('seller', '+971 50 1')).toBe('/forgot-password?role=seller&phone=%2B971%2050%201');
  });
  it('uses the shared listing path, so app and web URLs stay equal', () => {
    const listing = { id: ID, stoneName: 'Black Galaxy', stoneCategory: 'granite', city: 'Lahore' };
    expect(appRoutes.listing(listing)).toBe(publicListingPath(listing));
    expect(appRoutes.listing(listing)).toBe(`/listing/black-galaxy-granite-lahore-${ID}`);
    expect(appRoutes.listingById(ID)).toBe(`/listing/${ID}`);
  });
  it('builds search paths', () => {
    expect(appRoutes.search()).toBe('/search');
    expect(appRoutes.search({ q: 'ziarat white', node: 'marble' })).toBe('/search?q=ziarat%20white&node=marble');
  });
  it('knows each mode’s home and account', () => {
    expect(homeFor('buyer')).toBe('/');
    expect(homeFor('seller')).toBe('/dashboard');
    expect(accountFor('buyer')).toBe('/account');
    expect(accountFor('seller')).toBe('/dashboard/account');
  });
});

describe('idFromListingParam', () => {
  it('takes the id from a slug or a bare id', () => {
    expect(idFromListingParam(`black-galaxy-granite-lahore-${ID}`)).toBe(ID);
    expect(idFromListingParam(ID)).toBe(ID);
  });
  it('refuses anything else', () => {
    expect(idFromListingParam('black-galaxy')).toBeNull();
    expect(idFromListingParam(`${ID}-x`)).toBeNull();
    expect(idFromListingParam(undefined)).toBeNull();
  });
});

describe('resolveLink — buyer site', () => {
  it('opens a listing link in the app', () => {
    expect(resolveLink(`https://stonemarket.pk/listing/black-galaxy-granite-lahore-${ID}`)).toEqual({ path: `/listing/black-galaxy-granite-lahore-${ID}`, mode: 'buyer' });
    expect(resolveLink(`https://www.stonemarket.pk/listing/${ID}/?utm_source=seller#top`)).toEqual({ path: `/listing/${ID}`, mode: 'buyer' });
  });
  it('keeps the search query', () => {
    expect(resolveLink('https://stonemarket.pk/search?q=onyx&city=Lahore')).toEqual({ path: '/search?q=onyx&city=Lahore', mode: 'buyer' });
  });
  it('opens stone hubs and stone × city pages', () => {
    expect(resolveLink('https://stonemarket.pk/stone/ziarat-white-marble')).toEqual({ path: '/stone/ziarat-white-marble', mode: 'buyer' });
    expect(resolveLink('https://stonemarket.pk/stone/ziarat-white-marble/lahore')?.path).toBe('/stone/ziarat-white-marble/lahore');
  });
  it('maps account pages', () => {
    expect(resolveLink('https://stonemarket.pk/')).toEqual({ path: '/', mode: 'buyer' });
    expect(resolveLink('https://stonemarket.pk')).toEqual({ path: '/', mode: 'buyer' });
    expect(resolveLink('https://stonemarket.pk/saved')?.path).toBe('/saved');
    expect(resolveLink('https://stonemarket.pk/inquiries')?.path).toBe('/inquiries');
    expect(resolveLink(`https://stonemarket.pk/inquiries/${ID}`)?.path).toBe(`/inquiries/${ID}`);
    expect(resolveLink(`https://stonemarket.pk/inquiries/furniture/${ID}`)?.path).toBe(`/inquiries/furniture/${ID}`);
    expect(resolveLink(`https://stonemarket.pk/inquiries/supplies/${ID}`)?.path).toBe(`/inquiries/supplies/${ID}`);
    expect(resolveLink('https://stonemarket.pk/inquiries/furniture/abc')?.path).toBe('/inquiries');
    expect(resolveLink('https://stonemarket.pk/profile')?.path).toBe('/account');
    expect(resolveLink('https://stonemarket.pk/login')).toEqual({ path: '/sign-in?role=buyer', mode: null });
    expect(resolveLink('https://stonemarket.pk/signup')).toEqual({ path: '/sign-up?role=buyer', mode: null });
  });
  it('maps every buyer page that has a screen (M2)', () => {
    const cases: [web: string, app: string][] = [
      ['/orders', '/orders'],
      ['/orders?vertical=furniture', '/orders?vertical=furniture'],
      ['/bookings', '/bookings'],
      [`/bookings/${ID}`, `/bookings/${ID}`],
      ['/reels', '/reels'],
      ['/reviews', '/reviews'],
      ['/review/abcDEF123', '/review/abcDEF123'],
      ['/categories', '/categories'],
      ['/categories/pavers', '/categories/pavers'],
      ['/natural-stone', '/categories/natural-stone'],
      ['/marble', '/categories/marble'],
      ['/sintered-stone', '/categories/sintered-stone'],
      ['/marble/white', '/colour/marble/white'],
      ['/marble-in-lahore', '/landing/marble-in-lahore'],
      ['/sintered_stone-in-dera-ismail-khan', '/landing/sintered_stone-in-dera-ismail-khan'],
      ['/rate-list', '/rate-list'],
      ['/calculator', '/calculator'],
      ['/faq', '/faq'],
      ['/contact', '/help'],
      ['/machinery', '/machinery'],
      ['/machinery/cutting', '/machinery/cutting'],
      ['/machinery/cutting/lahore', '/machinery/cutting/lahore'],
      [`/machinery/bridge-saw-lahore-${ID}`, `/machinery/bridge-saw-lahore-${ID}`],
      ['/blocks', '/blocks'],
      ['/blocks?origin=abroad&country=IT', '/blocks?origin=abroad&country=IT'],
      [`/blocks/white-carrara-${ID}`, `/blocks/white-carrara-${ID}`],
      ['/import', '/blocks'],
      [`/import/white-carrara-${ID}`, `/blocks/white-carrara-${ID}`],
      ['/furniture', '/furniture'],
      ['/furniture/dining-tables', '/furniture/dining-tables'],
      ['/furniture/dining-tables/lahore', '/furniture/dining-tables/lahore'],
      ['/supplies', '/supplies'],
      [`/supplies/diamond-blade-lahore-${ID}`, `/supplies/diamond-blade-lahore-${ID}`],
      ['/services', '/services'],
      ['/services/book?fixer=abc', '/services/book?fixer=abc'],
      ['/services/fixing-installation', '/services/fixing-installation'],
      ['/services/fixing-installation/flooring', '/services/fixing-installation/flooring'],
      ['/services/fixing-installation/flooring/lahore', '/services/fixing-installation/flooring/lahore'],
      ['/signup?claim=1&phone=03001234567', '/sign-up?role=buyer&phone=03001234567'],
    ];
    for (const [web, app] of cases) expect([web, resolveLink(`https://stonemarket.pk${web}`)?.path]).toEqual([web, app]);
  });
  it('builds the same paths from appRoutes', () => {
    expect(appRoutes.inquiryThread('stone', ID)).toBe(`/inquiries/${ID}`);
    expect(appRoutes.inquiryThread('supplies', ID)).toBe(`/inquiries/supplies/${ID}`);
    expect(appRoutes.order(ID)).toBe(`/orders/${ID}`);
    expect(appRoutes.order(ID, 'furniture')).toBe(`/orders/${ID}?vertical=furniture`);
    expect(appRoutes.machinery()).toBe('/machinery');
    expect(appRoutes.machinery('cutting', 'lahore')).toBe('/machinery/cutting/lahore');
    expect(appRoutes.services('fixing-installation', 'flooring', 'lahore')).toBe('/services/fixing-installation/flooring/lahore');
    expect(appRoutes.serviceBook({ fixer: 'abc' })).toBe('/services/book?fixer=abc');
    expect(appRoutes.inquirySent({ ref: 'Q-10001', vertical: 'stone', guest: '1', account: 'new', phone: '03001234567' })).toBe(
      '/inquiry-sent?ref=Q-10001&vertical=stone&guest=1&account=new&phone=03001234567',
    );
    // every app path resolves to itself (notification routes, in-app links)
    for (const path of [appRoutes.notifications, appRoutes.accountProfile, appRoutes.accountDelete, appRoutes.help, appRoutes.colourHub('marble', 'white'), appRoutes.cityLanding('marble-in-lahore'), appRoutes.machineryWanted, appRoutes.rateList])
      expect(resolveLink(path)?.path).toBe(path);
  });
  it('leaves pages without a screen to the browser', () => {
    for (const path of ['/about', '/guarantee', '/privacy', '/fixers/join', '/not-a-material', '/not-a-material/white', '/foo-in-lahore', '/listing', '/listing/a/b'])
      expect(resolveLink(`https://stonemarket.pk${path}`)).toBeNull();
  });
});

describe('resolveLink — seller web app', () => {
  it('maps dashboard paths to the seller tabs', () => {
    expect(resolveLink('https://seller.stonemarket.pk/dashboard')).toEqual({ path: '/dashboard', mode: 'seller' });
    expect(resolveLink('https://seller.stonemarket.pk/')).toEqual({ path: '/dashboard', mode: 'seller' });
    // M3: the app mirrors the seller web paths one to one (every row is tested in features/seller/routes.test.ts)
    expect(resolveLink(`https://seller.stonemarket.pk/dashboard/listings/${ID}/edit`)).toEqual({ path: `/dashboard/listings/${ID}/edit`, mode: 'seller' });
    expect(resolveLink(`https://seller.stonemarket.pk/dashboard/inquiries/supplies/${ID}`)?.path).toBe(`/dashboard/inquiries/supplies/${ID}`);
    expect(resolveLink(`https://seller.stonemarket.pk/dashboard/orders/${ID}`)?.path).toBe(`/dashboard/orders/${ID}`);
    expect(resolveLink('https://seller.stonemarket.pk/dashboard/account')?.path).toBe('/dashboard/account');
    expect(resolveLink('https://seller.stonemarket.pk/dashboard/reports')?.path).toBe('/dashboard/reports');
    expect(resolveLink('https://seller.stonemarket.pk/dashboard/machinery/new?id=abc')?.path).toBe('/dashboard/machinery/new?id=abc');
    expect(resolveLink('https://seller.stonemarket.pk/dashboard/no-such-page')?.path).toBe('/dashboard');
    expect(resolveLink('https://seller.stonemarket.pk/onboarding?step=documents')).toEqual({ path: '/onboarding?step=documents', mode: 'seller' });
  });
  it('maps the seller auth pages', () => {
    expect(resolveLink('https://seller.stonemarket.pk/login')).toEqual({ path: '/sign-in?role=seller', mode: null });
    expect(resolveLink('https://seller.stonemarket.pk/signup?line=services')?.path).toBe('/sign-up?role=seller');
    expect(resolveLink('https://seller.stonemarket.pk/forgot-password')?.path).toBe('/forgot-password?role=seller');
  });
  it('does not treat a buyer path on the seller host as a listing', () => {
    expect(resolveLink(`https://seller.stonemarket.pk/listing/${ID}`)).toBeNull();
  });
});

describe('resolveLink — app scheme, bare paths, strangers', () => {
  it('accepts stonemarket:// links', () => {
    expect(resolveLink(`stonemarket://listing/${ID}`)).toEqual({ path: `/listing/${ID}`, mode: 'buyer' });
    expect(resolveLink('stonemarket://dashboard/orders')).toEqual({ path: '/dashboard/orders', mode: 'seller' });
    expect(resolveLink('stonemarket://sign-in?role=seller')).toEqual({ path: '/sign-in?role=seller', mode: null });
    expect(resolveLink('stonemarket://')).toEqual({ path: '/', mode: 'buyer' });
  });
  it('accepts bare paths (in-app navigation, notification payloads)', () => {
    expect(resolveLink(`/listing/${ID}`)?.path).toBe(`/listing/${ID}`);
    expect(resolveLink('/dashboard/inquiries/abc')).toEqual({ path: '/dashboard/inquiries/abc', mode: 'seller' });
    expect(resolveLink('/account')).toEqual({ path: '/account', mode: 'buyer' });
    expect(resolveLink('/dev/gallery')).toEqual({ path: '/dev/gallery', mode: null });
  });
  it('refuses other hosts and schemes', () => {
    expect(resolveLink(`https://evil.example/listing/${ID}`)).toBeNull();
    expect(resolveLink(`https://stonemarket.pk.evil.example/listing/${ID}`)).toBeNull();
    expect(resolveLink('exp://10.0.2.2:8081')).toBeNull();
    expect(resolveLink('javascript://stonemarket.pk/')).toBeNull();
    expect(resolveLink('')).toBeNull();
    expect(resolveLink(null)).toBeNull();
  });
  it('honours custom hosts (remote config can move the sites)', () => {
    const hosts = { buyer: ['buyer.test'], seller: ['seller.test'] };
    expect(resolveLink('https://buyer.test/saved', hosts)?.path).toBe('/saved');
    expect(resolveLink('https://seller.test:3001/dashboard', hosts)?.path).toBe('/dashboard');
    expect(resolveLink('https://stonemarket.pk/saved', hosts)).toBeNull();
  });
});
