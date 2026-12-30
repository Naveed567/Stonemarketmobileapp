# StoneMarket mobile — roadmap

The server contract for everything below is `docs/mobile/API.md` in the web repo (endpoint by endpoint).
Each chunk ends with `npm run verify`, `npx expo-doctor`, `npx expo export --platform android` and a pass
on a real Android phone.

## M1 — Foundation (done)

| Area | State |
| --- | --- |
| Project, native config, EAS profiles, generated `android/` | real |
| Design system (`src/ui`) + hidden gallery | real |
| API client, errors, retry, query setup | real, tested |
| Sessions (buyer + seller, SecureStore, refresh, 401 sign-out), mode switch | real, tested (logic) |
| Remote config, flags, force-update screen, live verticals | real, tested (logic) |
| Deep-link route map (`stonemarket://`, both websites) | real, tested; https links need `assetlinks.json` (M4) |
| Welcome, sign in, sign up (buyer + seller), forgot password (OTP, with the support fallback) | real |
| Buyer Home: hero search, category chips from the catalogue, city picker, live feed, infinite scroll, pull to refresh, skeletons, empty / error | real |
| Search: text, city, category (`?node=`), sort | real (basic — no filter sheet yet) |
| Stone listing detail: video / photo carousel, price, specs, seller label, share, view count | real; the inquiry button opens the listing on the website |
| Account (both modes): profile summary, mode switch, sign in / out, support WhatsApp, legal links | real (read-only — no editing yet) |
| Seller dashboard: verification / onboarding state from the API | real (status only) |
| Seller onboarding | status + checklist; the steps themselves open the web wizard |
| Buyer Saved, Inquiries; Seller Listings, Inquiries, Orders | replaced by the real screens in M2 / M3 |

## M2 — Buyer (built — not yet run on a phone)

State: every item below has its screens, routes and tested pure logic; `npm run verify` and the Android bundle
pass. Nothing has been exercised on a device or against the live API yet. Open points:

- Chat threads are text only: an attachment sent from the web shows as its preview line; sending files is not built.
- Search has no "origin" filter (the stone search API has none). `suggest_click`, `rec_impression` and `rec_click`
  events are not sent (`AppEventName` lacks them).
- Reels autoplay on Wi-Fi only (no data-saver setting exists); taste is kept for the app session only.
- No date picker in `@/ui`: a booking date is a list of the next 60 days.
- Calculator: "Share estimate" replaces the web print; Help shows no email / address (not in the remote config).
- Home extras still missing: premium showcase strip. Item 11 (Google sign-in) not started.


Goal: a buyer never needs the website to find stone, ask about it and follow the answer.

1. **Inquiry from the app** (web: inquiry modal) — `POST /api/inquiries` signed-in or guest (name + phone +
   honeypot field left empty); confirmation screen with the `Q-` number (web: `inquiry-confirmation`);
   guest → "Create a password" (`/sign-up?phone=`, claims the account). Fire `trackCta` + lead events.
   WhatsApp CTA to the StoneMarket number. Never a seller contact.
2. **Saved** (web `/saved`) — `GET /api/listings/saved/mine`, save / unsave on cards and detail, optimistic,
   a local set of saved ids (`saved` is only on the detail payload).
3. **Inquiries** (web `/inquiries`, `/inquiries/[id]`, `/inquiries/furniture/[id]`, `/inquiries/supplies/[id]`)
   — list + thread with composer; closed threads hide the composer; refetch on the notification stream.
4. **Orders** (web `/orders`) — read-only list + detail with status history (stone + furniture).
5. **Search, complete** (web `/search`) — filter bottom sheet (form, type, colour, finish, price, origin),
   live "Show N listings", zero-result fallback to all cities with the notice, 1–2 results "More in other
   cities", scope tabs for verticals that pass the chrome rule. URL-shaped state (`search-model.ts` rules).
6. **Stone hubs and categories** (web `/stone/[slug]`, `/stone/[slug]/[city]`, `/categories`,
   `/categories/[slug]`, `/marble` …) — hub screen (price range by city, sections, FAQ, related), category
   browser from `/api/catalog`; point the `/stone/…` deep link at the hub instead of a search.
7. **Reels feed** (web Reels) — full-screen vertical video feed on `GET /api/listings/feed`, one player at
   a time, muted autoplay, respects data saver.
8. **Verticals behind their flags** (only while flag on AND ≥ 1 live): Furniture (`/furniture`, detail,
   inquiry thread), Machinery (`/machinery`, detail, inquiry form — status only, no thread), Supplies
   (`/supplies`, detail, inquiry thread), then Blocks (`/blocks`, RFQ) and Services (`/services`, provider
   page, `/services/book`, `/bookings`, `/bookings/[id]`, rating) — the last two stay off in production
   until the owner says so.
9. **Account, complete** (web: seller `/dashboard/account` rules, same API for buyers) — edit name / city,
   change password, phone and email with OTP (store the NEW token each response returns), notification
   preferences, **"Delete my account"** (`/api/account/delete-request` — required by both stores).
10. **Home extras** — premium showcase strip (flag `showcase`), rate list (`/api/stones/rate-list`), cost
    calculator (`/api/listings/calculator`), reviews; FAQ / About / Guarantee / Privacy in an in-app browser.
11. Google sign-in (ID token for the WEB client id). No Facebook / Apple until the server has Apple sign-in.

## M3 — Seller (built — not yet run on a phone)

State: every item below has its screens, routes and tested pure logic. Open points:

- Stone form is one scrolling page with the web step titles, not a five-step wizard; brand / city are plain inputs;
  no preview screen, photo reorder, video trim or cover-frame picker.
- Threads are text only (the kit `Thread` has no attachments, read ticks or scroll-to-newest).
- Machinery / blocks leads: the API has no seller route — the screens show per-listing counts.
- Supplies has reorder / set-cover routes in the API that `features/media/targets.ts` does not wire yet.
- Reports: fixed periods only (no custom range), no CSV export; the chart is drawn with plain views.
- Dashboard tiles count stone + furniture leads / orders only.
- Onboarding: phone input is Pakistan / international only; no live stream on the screen (60 s poll).


Goal: a seller can run the account from the phone; the camera is the reason to use the app.

1. **Onboarding wizard, native** (web `/onboarding`) — business, lines (`ONBOARDING_LINES` from
   `@shared/seller-schema`), documents (camera capture, image / PDF, private download with the bearer
   header), terms (texts from `@shared/seller-schema`), review + submit, change-request banner, reminders
   deep-link here.
2. **Stone listings** (web `/dashboard/listings`, `/new`, edit) — list with status and Views · Inquiries,
   the product-type-first form driven by `PRODUCT_RULES` (`@shared/listing-schema`) with react-hook-form,
   colour auto-fill, drafts, submit, "editing a live listing sends it back to review" warning.
3. **Media** — photos (compress to ≤ 2400 px before upload, one file per request), video: record / pick,
   check length and size on the device (`@shared/media-limits`), TUS upload to Bunny with resume keyed on
   the video session, progress that survives leaving the screen, poll until ready / failed.
4. **Inquiries** (web `/dashboard/inquiries`, furniture / supplies threads) — only forwarded threads;
   never the buyer's contact.
5. **Orders** (web `/dashboard/orders`) — read-only + status history; furniture orders.
6. **Other lines**, each behind its flag and the seller's approved lines + line terms gate
   (`LineTermsGate`): Furniture (`/dashboard/furniture`), Machinery, Supplies, Blocks, Services (profile,
   portfolio, bookings with accept / finish).
7. **Reports** (web `/dashboard/reports`) — tiles, chart (port `report-chart` to react-native-svg), per-listing
   table.
8. **Account** — profile with locked fields, product-line requests, notification settings + quiet hours.

## M4 — Notifications, links, polish, store readiness (code part built — not yet run on a phone)

| Item | State |
| --- | --- |
| In-app notifications: bell, inbox, SSE stream, 60 s poll | built (M2) |
| Unread badge on the Home / Dashboard tab | built |
| Push: permission, channel `default`, token registration, tap → screen + mark read, token sent on sign-out | built (`features/notifications/push.ts`, `PushTapHandler`); **does nothing until `EAS_PROJECT_ID` is set**, FCM credentials are uploaded to EAS and the API has `FEATURE_PUSH` on |
| App links: intent filters for every buyer section + seller paths | built (`app.config.ts`, `android/` regenerated); **links still open the browser until `assetlinks.json` is published** |
| Offline: public query data (feed, catalogue, config, sections) kept on disk for 24 h | built (`src/api/persist.ts`); account data is never written |
| Uncaught errors → `reportError` | built (`src/lib/global-errors.ts`); **no crash service connected** — plug one in with `setErrorSink` |
| Maestro flows (buyer sign-in → inquiry, seller draft listing) | written (`.maestro/`), never run |

Still open — each needs a decision, an account or a phone:

1. **EAS project** — run `eas init`, put the id in `.env` / EAS env as `EAS_PROJECT_ID`, upload the FCM v1 key
   (`eas credentials`), turn `FEATURE_PUSH` on in the API.
2. **`assetlinks.json`** on stonemarket.pk, www and seller.stonemarket.pk: package `pk.stonemarket.app` + the SHA-256
   of the release key (`eas credentials` shows it; with Play App Signing use the Play Console value). iOS:
   `apple-app-site-association`. Root-level pages (`/marble`, `/marble-in-lahore`) are not in the intent filter —
   they stay in the browser.
3. **Crash reporting** — pick a service (Sentry is the usual one with Expo); it adds a native package and a DSN.
4. **Polish on a phone** — list performance on a low-end phone, TalkBack, font scaling, contrast; image prefetch;
   optional Urdu; dark theme.
5. **Tests** — component tests for the forms (needs `@testing-library/react-native`); run and fix the Maestro flows.
6. **Store readiness** — release signing (EAS-managed key), version policy with `minVersion` in the config,
   Play Console listing, screenshots, data-safety form (phone number, photos / videos, app activity),
   privacy policy URL, account deletion path (in the app: Account → Delete my account), closed test track, then
   production. iOS: Apple developer account, Apple sign-in if any social login ships, TestFlight.
7. **Gradle build** — `android/` was regenerated by prebuild but not compiled here (no JDK on this machine).
