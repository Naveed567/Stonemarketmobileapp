/**
 * Regenerates the app icon, Android adaptive icon, splash mark and notification
 * icon in assets/images from the web repo's brand assets
 * (apps/user-ui/public/logo-mark-white.png …). One-off tool — run it only when
 * the brand pack changes:
 *
 *   node scripts/brand-assets.cjs ["../Stone Market"]
 *
 * It borrows `sharp` from the web repo's node_modules, so the app itself does
 * not depend on it.
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const web = path.resolve(root, process.argv[2] || process.env.SM_WEB_REPO || '../Stone Market');
const out = path.join(root, 'assets', 'images');
const pub = path.join(web, 'apps', 'user-ui', 'public');
const sharp = require(path.join(web, 'node_modules', 'sharp'));

const GREEN = '#085E3C';
const clear = { r: 0, g: 0, b: 0, alpha: 0 };

(async () => {
  fs.mkdirSync(out, { recursive: true });
  // The white mark, trimmed to its content so every size is centred the same way.
  const mark = await sharp(path.join(pub, 'logo-mark-white.png')).trim().toBuffer();
  const fit = (size) => sharp(mark).resize(size, size, { fit: 'contain', background: clear }).toBuffer();
  const canvas = (background) => sharp({ create: { width: 1024, height: 1024, channels: 4, background } });

  // Store / iOS icon: solid green tile + white mark, no alpha.
  await canvas(GREEN).composite([{ input: await fit(520) }]).flatten({ background: GREEN }).png().toFile(path.join(out, 'icon.png'));
  // Android adaptive icon: the mark inside the 66 % safe zone; background colour comes from app.config.ts.
  await canvas(clear).composite([{ input: await fit(420) }]).png().toFile(path.join(out, 'android-icon-foreground.png'));
  await canvas(clear).composite([{ input: await fit(420) }]).png().toFile(path.join(out, 'android-icon-monochrome.png'));
  // Splash: white mark, shown on the green splash background.
  await canvas(clear).composite([{ input: await fit(640) }]).png().toFile(path.join(out, 'splash-icon.png'));
  // Notification small icon: white on transparent, 96 px.
  await sharp(await fit(80)).extend({ top: 8, bottom: 8, left: 8, right: 8, background: clear }).png().toFile(path.join(out, 'notification-icon.png'));

  for (const f of ['logo-mark.png', 'logo-mark-white.png', 'logo-horizontal.png', 'logo-horizontal-white.png'])
    fs.copyFileSync(path.join(pub, f), path.join(out, f));
  console.log(`brand assets written to ${out}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
