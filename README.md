# StoneMarket mobile app

One app, two modes (Buyer and Seller), for Android first and ready for iOS.
Application id `pk.stonemarket.app`. Built with Expo SDK 58 / React Native 0.88 / TypeScript.

The app talks to the same API as the websites. Nothing else is needed on the server.

- Working notes for developers and Claude: [`CLAUDE.md`](CLAUDE.md)
- What is built and what comes next: [`docs/ROADMAP.md`](docs/ROADMAP.md)

---

## 1. What you need (once)

| Tool | Notes |
| --- | --- |
| Node 22 + npm 10 | already installed |
| Android Studio (latest stable) | installs the Java runtime (JBR) and the emulator. No separate JDK needed. |
| Android SDK | already at `C:\Users\<you>\AppData\Local\Android\Sdk` — Android Studio finds it by itself |

In Android Studio's SDK Manager make sure these are ticked (it offers to install anything missing the first
time the project syncs — accept): one Android SDK Platform, Android SDK Build-Tools, **NDK (Side by side)**,
**CMake**, Android Emulator, Platform-Tools.

For command-line builds (`npx expo run:android`) Windows also needs two environment variables
(System → Environment variables → New):

```
ANDROID_HOME = C:\Users\<you>\AppData\Local\Android\Sdk
JAVA_HOME    = C:\Program Files\Android\Android Studio\jbr
```

and `%ANDROID_HOME%\platform-tools` added to `Path`. Open a NEW terminal afterwards.
Android Studio's own Run button does not need them.

## 2. First run, step by step

1. Open a terminal in this folder and install the packages:
   ```
   npm install
   ```
2. Copy `.env.example` to `.env`. Leave `EXPO_PUBLIC_API_URL` as it is to use the live API, or set it to
   your local API (see section 4).
3. Start the JavaScript server (Metro) and leave it running:
   ```
   npm start
   ```
4. Open **Android Studio → Open →** choose the `android` folder inside this project (not the project root).
   Wait for "Gradle sync finished" — the first sync downloads Gradle and the libraries and can take
   10–20 minutes.
5. Pick a device in the toolbar (the emulator `Medium Phone API 37` already exists on this computer, or
   create one in Device Manager) and press **Run ▶**.
6. The app installs, opens and loads its JavaScript from Metro (step 3). Edit a file under `src/` and
   the screen updates by itself.

Without Android Studio's window: with Metro stopped, `npx expo run:android` does steps 3–6 in one go
(needs the two environment variables above).

The debug build is a normal app: it does not need Expo Go.

## 3. Everyday commands

| Command | What it does |
| --- | --- |
| `npm start` | Metro (the JavaScript server) |
| `npm run android` | build + install + run on the emulator / connected phone |
| `npm run typecheck` | TypeScript, strict |
| `npm run lint` | ESLint (Expo rules) |
| `npm test` | Jest — pure logic tests |
| `npm run shared:check` | are the files copied from the web repo still equal to their source? |
| `npm run shared:sync` | copy them again (after the web repo changed) |
| `npm run verify` | shared:check + typecheck + lint + test |
| `npm run doctor` | `expo-doctor` — dependency and config health |
| `npm run export` | bundle the JavaScript for Android (proves Metro can build a release bundle); delete `dist/` after |

## 4. Which API the app talks to

One setting: `EXPO_PUBLIC_API_URL` in `.env` (no trailing slash, no `/api`).

| Where the app runs | Value |
| --- | --- |
| Live API | `https://api.stonemarket.pk` |
| Emulator → API on this computer | `http://10.0.2.2:8080` (`10.0.2.2` is the emulator's name for "my computer"; `localhost` would be the emulator itself) |
| Real phone on the same Wi-Fi | `http://<this computer's LAN IP>:8080` |
| Real phone on USB | run `adb reverse tcp:8080 tcp:8080`, then `http://localhost:8080` |

With no `.env` at all: development builds use `http://10.0.2.2:8080` (Android) / `http://localhost:8080`
(iOS), release builds use the live API. After changing `.env`, stop Metro and start it with
`npx expo start --clear` — the value is compiled into the bundle.

Plain `http://` works only in the **debug** build (`android/app/src/debug/AndroidManifest.xml` allows
cleartext). The release build refuses it, on purpose: production is https only.

## 5. The `android/` folder — never edit it by hand

`android/` is **generated** from `app.config.ts` (name, icons, permissions, links, plugins) by

```
npx expo prebuild --platform android
```

and is committed so that Android Studio can open it straight away. Rules:

- Change native settings in `app.config.ts` (or a config plugin), then run the command above and commit
  the result. A hand edit inside `android/` is lost at the next prebuild.
- After adding or upgrading a package with native code (`npx expo install <package>`), run prebuild again,
  then Run in Android Studio (the app must be rebuilt; Metro alone is not enough).
- If the folder ever gets into a bad state: `npx expo prebuild --platform android --clean` rebuilds it
  from nothing.
- `android/local.properties` (your SDK path) is written by Android Studio and is not committed.
- `expo-doctor`'s "config fields may not be synced" check is switched off in `package.json` because of
  this workflow: the rule above replaces it.

## 6. Release builds

**Signing first.** The generated project signs the release build with the debug key, which the Play Store
refuses. Before the first store upload either let EAS manage the key (simplest) or create an upload
keystore and wire it in with a config plugin — never commit a keystore or its passwords.

With EAS (cloud build, no local Android setup needed; profiles in `eas.json`):

```
npm install -g eas-cli
eas login
eas build --platform android --profile preview      # APK to share for testing
eas build --platform android --profile production   # AAB for the Play Store
```

Locally with Gradle (after signing is set up):

```
cd android
gradlew.bat assembleRelease     # APK  → android\app\build\outputs\apk\release
gradlew.bat bundleRelease       # AAB  → android\app\build\outputs\bundle\release
```

The version shown to users is `version` in `app.config.ts`; the Play Store build number is
`android.versionCode` (EAS raises it automatically for production builds).

## 7. iOS

The project is iOS-ready (bundle id `pk.stonemarket.app`, same config), but an iOS build needs a Mac with
Xcode or EAS Build with an Apple developer account. `ios/` is not committed; `npx expo prebuild --platform
ios` creates it on a Mac. Nothing in `src/` is Android-only.

## 8. Links that open the app

- `stonemarket://…` always opens the app.
- `https://stonemarket.pk/listing/…`, `/stone/…`, `/search`, `/saved`, `/inquiries` and
  `https://seller.stonemarket.pk/dashboard…`, `/onboarding` open the app **once the websites publish
  `/.well-known/assetlinks.json`** with the fingerprint of the release signing key (and
  `apple-app-site-association` for iOS). Until then Android shows them in the browser. This is on the
  roadmap (M4).
- Try one on the emulator:
  `adb shell am start -a android.intent.action.VIEW -d "stonemarket://search?q=onyx" pk.stonemarket.app`

## 9. Hidden UI gallery

Every design-system component on one screen: open `stonemarket://dev/gallery`. In a development build
the Account screen also lists it; in a release build tap the version line on the Account screen seven
times.

## 10. When something goes wrong

| What you see | What to do |
| --- | --- |
| "Unable to load script" / red screen "Could not connect to development server" | Metro is not running (`npm start`). On a USB phone: `adb reverse tcp:8081 tcp:8081`. |
| The feed says it cannot connect | Check `EXPO_PUBLIC_API_URL` (section 4). On the emulator use `10.0.2.2`, not `localhost`. Is the API running? Open `http://localhost:8080/api/catalog` in the computer's browser. |
| Changed `.env`, nothing changed | `npx expo start --clear` |
| Gradle sync: "SDK location not found" | Open the `android` folder in Android Studio once (it writes `local.properties`), or create `android/local.properties` with `sdk.dir=C\:\\Users\\<you>\\AppData\\Local\\Android\\Sdk` |
| Gradle: "JAVA_HOME is not set" (command line only) | Set `JAVA_HOME` (section 1) and open a new terminal |
| Gradle: NDK or CMake not found | Android Studio → SDK Manager → SDK Tools → tick NDK (Side by side) and CMake |
| CMake / ninja: "Filename longer than 260 characters" | Windows path limit. Enable long paths (admin PowerShell: `New-ItemProperty -Path HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem -Name LongPathsEnabled -Value 1 -PropertyType DWORD -Force`, then restart) or move the project to a short path such as `C:\sm\mobile` |
| Port 8081 is busy | `npx expo start --port 8082` |
| Build fails after adding a package | `npx expo prebuild --platform android`, then Build → Clean Project, Run again |
| Strange build errors that survive a clean | Delete `android/.gradle`, `android/build`, `android/app/build`, `android/app/.cxx`; sync again |
| First build is very slow | Normal (it compiles the native libraries for four CPU types). `npx expo run:android` builds only the connected device's type. |
| `npm run shared:check` fails | The web repo changed a shared file: `npm run shared:sync`, then `npm run verify` |
