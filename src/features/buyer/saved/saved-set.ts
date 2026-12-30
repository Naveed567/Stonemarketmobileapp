/**
 * The buyer's saved listings as the app keeps them in the query cache
 * (`privateKey('buyer', 'saved')` → the rows of `GET /api/listings/saved/mine`,
 * newest first). The API marks `saved` only on the detail payload, so hearts
 * on cards read this list. Pure — tested in saved-set.test.ts.
 */
export interface HasId {
  id: string;
}

export const savedIdsOf = (list: readonly HasId[] | undefined): ReadonlySet<string> => new Set((list ?? []).map((l) => l.id));

/** Where a listing sits in the list (−1 = not saved) — remembered before an optimistic change so a failed one can be undone exactly. */
export const positionOf = (list: readonly HasId[] | undefined, id: string): number => (list ?? []).findIndex((l) => l.id === id);

/**
 * Is it saved? The loaded list decides; until it has loaded, `fallback`
 * (the detail payload's own `saved`) is used.
 */
export const isSavedIn = (list: readonly HasId[] | undefined, id: string, fallback = false): boolean => (list ? positionOf(list, id) >= 0 : fallback);

/** The optimistic change: saving puts the listing first (the API orders newest first); unsaving removes it. Idempotent. */
export const applySaved = <T extends HasId>(list: readonly T[] | undefined, listing: T, saved: boolean): T[] => {
  const rest = (list ?? []).filter((l) => l.id !== listing.id);
  if (!saved) return rest;
  const at = positionOf(list, listing.id);
  // Already saved: keep its place (a second tap must not reorder the grid).
  if (at >= 0) return (list ?? []).slice();
  return [listing, ...rest];
};

/**
 * Undo a change the API refused: a failed save disappears again; a failed
 * unsave returns to the place it had (`previousIndex` from `positionOf`
 * before the change). Other changes made meanwhile are kept.
 */
export const rollbackSaved = <T extends HasId>(list: readonly T[] | undefined, listing: T, previousIndex: number): T[] => {
  const rest = (list ?? []).filter((l) => l.id !== listing.id);
  // Not in the list before the change → it must not be there now; otherwise back to where it was.
  return previousIndex >= 0 ? reinsert(rest, listing, previousIndex) : rest;
};

const reinsert = <T,>(list: T[], item: T, index: number): T[] => {
  const at = Math.min(Math.max(index, 0), list.length);
  return [...list.slice(0, at), item, ...list.slice(at)];
};

export interface SavedToggle {
  /** The state the buyer asked for. */
  saved: boolean;
  /** Guests have no list: the app asks them to sign in instead. */
  allowed: boolean;
}

/** What a tap on the heart means. */
export const nextToggle = (signedIn: boolean, currentlySaved: boolean): SavedToggle => ({ saved: !currentlySaved, allowed: signedIn });

export const savedToastText = (saved: boolean): string => (saved ? 'Saved to your list' : 'Removed from saved');
