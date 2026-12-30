import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * StoneMarket — one app, two modes (Buyer / Seller).
 *
 * Native projects are generated from this file (`npx expo prebuild`). Nothing in
 * `android/` is edited by hand: change this file (or add a config plugin) and
 * regenerate. See README → "Regenerating the native projects".
 */
const BRAND_GREEN = '#085E3C';
const APP_ID = 'pk.stonemarket.app';

/** Web hosts whose links the app can open (App Links / Universal Links). */
const BUYER_HOSTS = ['stonemarket.pk', 'www.stonemarket.pk'];
const SELLER_HOSTS = ['seller.stonemarket.pk'];
/** Only paths the app has a screen for — everything else stays in the browser. Keep in step with src/navigation/route-map.ts. */
const BUYER_PATH_PREFIXES = [
  '/listing/',
  '/stone/',
  '/inquiries',
  '/search',
  '/saved',
  '/orders',
  '/bookings',
  '/reels',
  '/notifications',
  '/review',
  '/categories',
  '/rate-list',
  '/calculator',
  '/faq',
  '/machinery',
  '/blocks',
  '/furniture',
  '/supplies',
  '/services',
];
/** Expo push needs the EAS project id (`eas init` prints it). It is public; set EAS_PROJECT_ID in `.env` / the EAS environment. */
const EAS_PROJECT_ID = process.env.EAS_PROJECT_ID?.trim() || undefined;
const SELLER_PATH_PREFIXES = ['/dashboard', '/onboarding'];

const appLinkData = [
  ...BUYER_HOSTS.flatMap((host) => BUYER_PATH_PREFIXES.map((pathPrefix) => ({ scheme: 'https', host, pathPrefix }))),
  ...SELLER_HOSTS.flatMap((host) => SELLER_PATH_PREFIXES.map((pathPrefix) => ({ scheme: 'https', host, pathPrefix }))),
];

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'StoneMarket',
  slug: 'stonemarket',
  version: '1.0.0',
  scheme: 'stonemarket',
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  icon: './assets/images/icon.png',
  backgroundColor: '#F7F5EF',
  primaryColor: BRAND_GREEN,
  platforms: ['android', 'ios'],
  ios: {
    bundleIdentifier: APP_ID,
    buildNumber: '1',
    supportsTablet: false,
    // Needs https://stonemarket.pk/.well-known/apple-app-site-association before links open the app (M4).
    associatedDomains: [...BUYER_HOSTS, ...SELLER_HOSTS].map((h) => `applinks:${h}`),
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    package: APP_ID,
    versionCode: 1,
    adaptiveIcon: {
      backgroundColor: BRAND_GREEN,
      foregroundImage: './assets/images/android-icon-foreground.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    // Minimal: camera (listing photos / videos, M3) and notifications (M4).
    // The photo picker needs no storage permission on modern Android.
    permissions: ['android.permission.CAMERA', 'android.permission.POST_NOTIFICATIONS'],
    blockedPermissions: [
      'android.permission.RECORD_AUDIO',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.SYSTEM_ALERT_WINDOW',
    ],
    // autoVerify only takes effect once https://<host>/.well-known/assetlinks.json lists this
    // package + the release signing certificate (M4). Until then the links open in the browser.
    intentFilters: [
      {
        action: 'VIEW',
        autoVerify: true,
        data: appLinkData,
        category: ['BROWSABLE', 'DEFAULT'],
      },
    ],
  },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      {
        backgroundColor: BRAND_GREEN,
        image: './assets/images/splash-icon.png',
        imageWidth: 140,
      },
    ],
    'expo-secure-store',
    'expo-video',
    [
      'expo-image-picker',
      {
        photosPermission: 'StoneMarket uses your photos so you can add pictures to a listing or an inquiry.',
        cameraPermission: 'StoneMarket uses the camera so you can photograph and film your stone for a listing.',
        microphonePermission: false,
      },
    ],
    [
      'expo-notifications',
      {
        icon: './assets/images/notification-icon.png',
        color: BRAND_GREEN,
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    ...config.extra,
    router: {},
    ...(EAS_PROJECT_ID ? { eas: { projectId: EAS_PROJECT_ID } } : {}),
  },
});
