/**
 * Version comparison for the force-update gate. Versions are dotted numbers
 * ("1.4.0"); anything after the numbers ("1.4.0-beta.1", "1.4.0 (12)") is ignored.
 */
export const parseVersion = (version: string | null | undefined): number[] => {
  const head = String(version ?? '').trim().match(/^\d+(?:\.\d+)*/)?.[0] ?? '';
  return head ? head.split('.').map((n) => Number.parseInt(n, 10) || 0) : [];
};

/** -1 when a < b, 1 when a > b, 0 when equal ("1.2" equals "1.2.0"). */
export const compareVersions = (a: string | null | undefined, b: string | null | undefined): -1 | 0 | 1 => {
  const pa = parseVersion(a);
  const pb = parseVersion(b);
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff < 0 ? -1 : 1;
  }
  return 0;
};

/** True when the installed version is older than the minimum the API accepts. An unreadable value never locks the app. */
export const isUpdateRequired = (installed: string | null | undefined, minimum: string | null | undefined): boolean => {
  if (!parseVersion(installed).length || !parseVersion(minimum).length) return false;
  return compareVersions(installed, minimum) < 0;
};

/** True when a newer version exists (soft prompt, never a gate). */
export const isUpdateAvailable = (installed: string | null | undefined, latest: string | null | undefined): boolean => {
  if (!parseVersion(installed).length || !parseVersion(latest).length) return false;
  return compareVersions(installed, latest) < 0;
};
