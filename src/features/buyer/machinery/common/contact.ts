/**
 * Who is asking — for the forms whose API ALWAYS wants `name` + `phone` in the
 * body (machinery inquiry / wanted, block RFQ: no account is created, the lead
 * is attached to the signed-in buyer when there is one). A signed-in buyer's
 * own name and phone are sent; only what the account lacks is asked for.
 * Pure — tested in contact.test.ts. (Supplies uses the kit's `guestBody`: its
 * API resolves the buyer itself and ignores name / phone when signed in.)
 */
import { guestPhone, guestProblems, type GuestContact, type GuestProblems } from '@/features/buyer/kit/guest';

export interface AccountContact {
  name?: string | null;
  phone?: string | null;
  city?: string | null;
}

/** The form's starting contact: the account's details when signed in, empty for a guest. */
export const initialContact = (account: AccountContact | null): GuestContact => ({
  name: account?.name?.trim() ?? '',
  phone: account?.phone?.trim() ?? '',
  city: account?.city?.trim() ?? '',
});

/** True when the account already carries a usable name and phone — the fields can stay hidden. */
export const accountContactComplete = (account: AccountContact | null): boolean => !!account && !!account.name?.trim() && !!guestPhone(account.phone ?? '');

export const contactProblems = (contact: GuestContact): GuestProblems => guestProblems(contact);

/** `{ name, phone, city? }` exactly as the API validates them (name ≤ 80, city ≤ 80, phone 10–15 digits). */
export const contactBody = (contact: GuestContact): { name: string; phone: string; city?: string } => {
  const city = contact.city?.trim().slice(0, 80);
  return { name: contact.name.trim().slice(0, 80), phone: guestPhone(contact.phone) ?? contact.phone.trim(), ...(city ? { city } : {}) };
};
