/**
 * Edit profile — pure form model (tested). The API decides what an account
 * has: a buyer has `profile: null` (name + city on the user), a seller has a
 * profile whose fields are edited here, some of them read-only (`locked`:
 * field → reason). The patch carries ONLY what changed, never a locked field.
 */
import type { Account } from '../types';

export type ProfileFieldKey = 'name' | 'city' | 'businessName' | 'contactName' | 'marketArea' | 'whatsappNumber' | 'description' | 'website';
export type ProfileForm = Record<ProfileFieldKey, string>;
export type ProfileProblems = Partial<Record<ProfileFieldKey, string>>;

export const PROFILE_LIMITS: Record<ProfileFieldKey, number> = {
  name: 80,
  city: 60,
  businessName: 100,
  contactName: 80,
  marketArea: 120,
  whatsappNumber: 20,
  description: 1000,
  website: 200,
};

const USER_FIELDS: readonly ProfileFieldKey[] = ['name', 'city'];
const SELLER_FIELDS: readonly ProfileFieldKey[] = ['name', 'businessName', 'contactName', 'city', 'marketArea', 'whatsappNumber', 'description', 'website'];

/** The fields this account edits, in display order. */
export const profileFieldsOf = (account: Pick<Account, 'profile'>): readonly ProfileFieldKey[] => (account.profile ? SELLER_FIELDS : USER_FIELDS);

const text = (v: string | null | undefined): string => (typeof v === 'string' ? v : '');

/** The saved value of a field (a seller's city lives on the profile, a buyer's on the user). */
export const savedValue = (account: Account, key: ProfileFieldKey): string => {
  if (key === 'name') return text(account.user.name);
  if (!account.profile) return key === 'city' ? text(account.user.city) : '';
  return text(account.profile[key]);
};

export const profileFormOf = (account: Account): ProfileForm => ({
  name: savedValue(account, 'name'),
  city: savedValue(account, 'city'),
  businessName: savedValue(account, 'businessName'),
  contactName: savedValue(account, 'contactName'),
  marketArea: savedValue(account, 'marketArea'),
  whatsappNumber: savedValue(account, 'whatsappNumber'),
  description: savedValue(account, 'description'),
  website: savedValue(account, 'website'),
});

/** Why a field is read-only, or null when it can be edited. */
export const lockReason = (account: Pick<Account, 'locked'>, key: string): string | null => {
  const reason = account.locked?.[key];
  return typeof reason === 'string' && reason ? reason : null;
};

/** Read-only facts shown under the form (never sent): the seller's country and price currency. */
export const lockedFacts = (account: Account): { key: string; label: string; value: string; reason: string }[] => {
  if (!account.profile) return [];
  const facts: { key: string; label: string; value: string }[] = [
    { key: 'country', label: 'Country', value: account.profile.country },
    { key: 'currency', label: 'Price currency', value: account.profile.currency },
  ];
  return facts.flatMap((f) => {
    const reason = lockReason(account, f.key);
    return reason && f.value ? [{ ...f, reason }] : [];
  });
};

const same = (a: string, b: string): boolean => a.trim() === b.trim();

/** Names of the editable fields whose value differs from the saved one. */
export const changedFields = (account: Account, form: ProfileForm): ProfileFieldKey[] =>
  profileFieldsOf(account).filter((key) => !lockReason(account, key) && !same(form[key], savedValue(account, key)));

/** "example.pk" or a full http(s) address with a dotted host and no spaces (the API normalises it). */
export const websiteLooksValid = (raw: string): boolean => {
  const s = raw.trim();
  if (!s) return true;
  if (/\s/.test(s) || s.length > PROFILE_LIMITS.website) return false;
  const rest = s.replace(/^https?:\/\//i, '');
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(rest) || rest.includes('@')) return false;
  const host = rest.split(/[/?#]/)[0]!.replace(/:\d+$/, '');
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(host);
};

/** Problems of the fields that changed (an untouched legacy value is never flagged). */
export const profileProblems = (account: Account, form: ProfileForm): ProfileProblems => {
  const problems: ProfileProblems = {};
  const seller = !!account.profile;
  for (const key of changedFields(account, form)) {
    const value = form[key].trim();
    if (value.length > PROFILE_LIMITS[key]) {
      problems[key] = `Use ${PROFILE_LIMITS[key]} characters or fewer`;
      continue;
    }
    if (key === 'name' && !value) problems.name = 'Enter your name';
    else if (key === 'name' && value.length < 2) problems.name = 'That name looks too short';
    else if (key === 'businessName' && !value) problems.businessName = 'Enter your business name';
    else if (key === 'city' && seller && !value) problems.city = 'Enter your city';
    else if (key === 'whatsappNumber' && !/^\+?\d{10,15}$/.test(value.replace(/[^\d+]/g, ''))) problems.whatsappNumber = 'Enter a WhatsApp number like 0300 1234567';
    else if (key === 'website' && !websiteLooksValid(value)) problems.website = 'Enter a website like example.com';
  }
  return problems;
};

/** Fields a blank value clears (`null`) rather than sends as empty text. */
const CLEARABLE: readonly ProfileFieldKey[] = ['city', 'contactName', 'description', 'website'];

/** The body of `PUT /api/account/profile`: changed fields only, trimmed; `{}` = nothing to save. */
export const profilePatch = (account: Account, form: ProfileForm): Record<string, string | null> => {
  const patch: Record<string, string | null> = {};
  for (const key of changedFields(account, form)) {
    const value = form[key].trim();
    patch[key] = !value && CLEARABLE.includes(key) ? null : value;
  }
  return patch;
};
