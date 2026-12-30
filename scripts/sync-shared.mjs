#!/usr/bin/env node
/**
 * Copies the web repo's PURE TypeScript packages (`pakages/*`) into
 * `src/shared/` so the app uses the same constants, labels, price helpers and
 * rules as the web product — never a retyped copy.
 *
 *   node scripts/sync-shared.mjs              copy + write the manifest
 *   node scripts/sync-shared.mjs --check      verify, change nothing (exit 1 on drift)
 *   node scripts/sync-shared.mjs --from <dir> web repo root (default ../Stone Market,
 *                                             or the SM_WEB_REPO environment variable)
 *
 * Every copy gets a "do not edit" header. `src/shared/manifest.json` records,
 * per file, the sha256 of the web source and of the generated copy, so both
 * kinds of drift are detectable:
 *   - the web repo changed            → source hash differs  → run `npm run shared:sync`
 *   - somebody hand-edited a copy     → output hash differs  → revert, change the web repo
 *
 * If a copy ever needs a small change to type-check here, add it to SHIMS
 * below (applied on every sync) — never edit a copy by hand.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = join(ROOT, 'src', 'shared');
const MANIFEST = join(OUT_DIR, 'manifest.json');

/** Web packages to mirror. Every non-test `.ts` file of a package is copied unless excluded. */
const PACKAGES = [
  'media-limits',
  'stone-schema',
  'listing-schema',
  'machinery-schema',
  'blocks-schema',
  'furniture-schema',
  'supplies-schema',
  'fixers-schema',
  'catalog-schema',
  'seller-schema',
  'notify-schema',
  'mobile-schema',
  'reports',
];

/** Files that must not ship in the app (path relative to pakages/, forward slashes). */
const EXCLUDE = new Set([
  'catalog-schema/coverage.ts', // competitor coverage map — test-only on the web, never rendered
]);

/**
 * Extra single files from OUTSIDE `pakages/` (pure constants of the buyer site the app renders natively).
 * { from: path relative to the web repo root, to: path under src/shared/ }. Same header, manifest entry and
 * drift check as the packages; purity is stricter — an extra file may not import anything at all.
 */
const EXTRA_FILES = [
  { from: 'apps/user-ui/src/constants/faqs.ts', to: 'user-ui-constants/faqs.ts' }, // the 100 site FAQs (/faq)
  { from: 'apps/user-ui/src/utils/measure.ts', to: 'user-ui-utils/measure.ts' }, // calculator: measurement-sheet parser + constants
];

/**
 * Tiny source transforms, applied after reading and before hashing the output.
 * { file: 'pkg/file.ts', find: string | RegExp, replace: string, why: string }
 * Empty today: every package type-checks unchanged under the app's tsconfig.
 */
const SHIMS = [];

/** Imports a pure file may have: relative paths that stay inside the synced set. */
const IMPORT_RE = /(?:^|\n)\s*(?:import|export)\s[^;'"]*?from\s*['"]([^'"]+)['"]|(?:^|\n)\s*import\s*['"]([^'"]+)['"]|require\(\s*['"]([^'"]+)['"]\s*\)/g;

const args = process.argv.slice(2);
const check = args.includes('--check');
const fromIdx = args.indexOf('--from');
const webRoot = resolve(ROOT, fromIdx >= 0 && args[fromIdx + 1] ? args[fromIdx + 1] : process.env.SM_WEB_REPO || '../Stone Market');
const SRC_DIR = join(webRoot, 'pakages'); // (sic) — the web repo's folder name

const lf = (s) => s.replace(/\r\n/g, '\n');
const sha = (s) => createHash('sha256').update(lf(s), 'utf8').digest('hex');
const posix = (p) => p.split(sep).join('/');

const header = (rel, sourcePath = `pakages/${rel}`) =>
  `/* eslint-disable */\n` +
  `// @generated — synced from the web repo (${sourcePath}) — do not edit.\n` +
  `// Change the file in the web repo, then run \`npm run shared:sync\`. Drift check: \`npm run shared:check\`.\n\n`;

const listSources = () => {
  const out = [];
  for (const pkg of PACKAGES) {
    const dir = join(SRC_DIR, pkg);
    if (!existsSync(dir)) throw new Error(`Missing package in the web repo: pakages/${pkg}`);
    for (const name of readdirSync(dir).sort()) {
      const rel = `${pkg}/${name}`;
      if (!name.endsWith('.ts') || name.endsWith('.test.ts') || name.endsWith('.d.ts')) continue;
      if (EXCLUDE.has(rel) || !statSync(join(dir, name)).isFile()) continue;
      out.push(rel);
    }
  }
  return out;
};

/** Refuses anything that is not a relative import into the synced set (node, prisma, express, react, DOM libs…). */
const assertPure = (rel, source, known) => {
  for (const m of source.matchAll(IMPORT_RE)) {
    const spec = m[1] ?? m[2] ?? m[3];
    if (!spec.startsWith('.')) throw new Error(`pakages/${rel} imports "${spec}" — only pure, relative imports can be synced`);
    const target = posix(join(dirname(rel), spec));
    const hits = [`${target}.ts`, `${target}/index.ts`].some((c) => known.has(c));
    if (!hits) throw new Error(`pakages/${rel} imports "${spec}", which is not in the synced set (add its package to PACKAGES or exclude the file)`);
  }
};

/** An extra file must be self-contained: no import / require of any kind. */
const assertNoImports = (from, source) => {
  for (const m of source.matchAll(IMPORT_RE)) throw new Error(`${from} imports "${m[1] ?? m[2] ?? m[3]}" — an extra file must not import anything`);
};

const readExtra = (extra) => {
  const path = join(webRoot, extra.from);
  if (!existsSync(path)) throw new Error(`Missing extra file in the web repo: ${extra.from}`);
  const raw = lf(readFileSync(path, 'utf8'));
  assertNoImports(extra.from, raw);
  return raw;
};

const buildExtra = (extra) => {
  const raw = readExtra(extra);
  return { sourceSha256: sha(raw), output: header(extra.to, extra.from) + raw };
};

const build = (rel) => {
  const raw = lf(readFileSync(join(SRC_DIR, rel), 'utf8'));
  let body = raw;
  for (const shim of SHIMS.filter((s) => s.file === rel)) {
    const next = body.replace(shim.find, shim.replace);
    if (next === body) throw new Error(`Shim for ${rel} no longer applies (${shim.why}) — update SHIMS in scripts/sync-shared.mjs`);
    body = next;
  }
  return { sourceSha256: sha(raw), output: header(rel) + body };
};

const walk = (dir) =>
  existsSync(dir)
    ? readdirSync(dir).flatMap((n) => {
        const p = join(dir, n);
        return statSync(p).isDirectory() ? walk(p) : [p];
      })
    : [];

const readManifest = () => (existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : null);

/** Copies on disk vs the manifest — works without the web repo. */
const localProblems = (manifest) => {
  const problems = [];
  const onDisk = new Set(walk(OUT_DIR).map((p) => posix(relative(OUT_DIR, p))).filter((p) => p !== 'manifest.json'));
  for (const [rel, entry] of Object.entries(manifest.files)) {
    if (!onDisk.has(rel)) problems.push(`missing copy: src/shared/${rel}`);
    else if (sha(readFileSync(join(OUT_DIR, rel), 'utf8')) !== entry.sha256) problems.push(`hand-edited copy: src/shared/${rel}`);
    onDisk.delete(rel);
  }
  for (const rel of onDisk) problems.push(`file not in the manifest: src/shared/${rel}`);
  return problems;
};

const main = () => {
  if (check) {
    const manifest = readManifest();
    if (!manifest) {
      console.error('shared: no manifest — run `npm run shared:sync` first.');
      process.exit(1);
    }
    const problems = localProblems(manifest);
    if (!existsSync(SRC_DIR)) {
      console.warn(`shared: web repo not found at ${webRoot} — checked the copies against the manifest only.`);
    } else {
      const sources = listSources();
      const known = new Set(sources);
      for (const rel of sources) {
        const entry = manifest.files[rel];
        if (!entry) {
          problems.push(`new file in the web repo: pakages/${rel}`);
          continue;
        }
        try {
          const raw = lf(readFileSync(join(SRC_DIR, rel), 'utf8'));
          assertPure(rel, raw, known);
          if (sha(raw) !== entry.sourceSha256) problems.push(`web repo changed: pakages/${rel}`);
        } catch (e) {
          problems.push(String(e.message ?? e));
        }
      }
      for (const extra of EXTRA_FILES) {
        const entry = manifest.files[extra.to];
        if (!entry) {
          problems.push(`extra file not synced yet: ${extra.from}`);
          continue;
        }
        try {
          if (sha(readExtra(extra)) !== entry.sourceSha256) problems.push(`web repo changed: ${extra.from}`);
        } catch (e) {
          problems.push(String(e.message ?? e));
        }
      }
      const extraOutputs = new Set(EXTRA_FILES.map((x) => x.to));
      for (const rel of Object.keys(manifest.files)) if (!known.has(rel) && !extraOutputs.has(rel)) problems.push(`removed from the web repo: pakages/${rel}`);
    }
    if (problems.length) {
      console.error(`shared: ${problems.length} problem(s)\n  - ${problems.join('\n  - ')}\nRun \`npm run shared:sync\` (never edit src/shared by hand).`);
      process.exit(1);
    }
    console.log(`shared: ${Object.keys(manifest.files).length} files in sync.`);
    return;
  }

  if (!existsSync(SRC_DIR)) {
    console.error(`shared: web repo not found at ${webRoot}. Pass --from <path> or set SM_WEB_REPO.`);
    process.exit(1);
  }
  const sources = listSources();
  const known = new Set(sources);
  const files = {};
  const built = sources.map((rel) => {
    const raw = lf(readFileSync(join(SRC_DIR, rel), 'utf8'));
    assertPure(rel, raw, known);
    return [rel, build(rel)];
  });
  const builtExtras = EXTRA_FILES.map((extra) => [extra, buildExtra(extra)]);
  // Replace the folder wholesale so files deleted on the web disappear here too.
  rmSync(OUT_DIR, { recursive: true, force: true });
  for (const [rel, { sourceSha256, output }] of built) {
    const dest = join(OUT_DIR, rel);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, output, 'utf8');
    files[rel] = { sourceSha256, sha256: sha(output) };
  }
  for (const [extra, { sourceSha256, output }] of builtExtras) {
    const dest = join(OUT_DIR, extra.to);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, output, 'utf8');
    files[extra.to] = { sourceSha256, sha256: sha(output), source: extra.from };
  }
  const manifest = {
    note: 'Generated by scripts/sync-shared.mjs — do not edit. Source: the web repo, pakages/.',
    source: 'pakages',
    count: built.length + builtExtras.length,
    files,
  };
  writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  console.log(`shared: synced ${built.length} files from ${SRC_DIR} + ${builtExtras.length} extra file(s)`);
};

try {
  main();
} catch (e) {
  console.error(`shared: ${e.message ?? e}`);
  process.exit(1);
}
