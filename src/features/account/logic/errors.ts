/**
 * Account errors → clear copy. Pure, tested.
 *
 * The API answers every refusal of the account flows with `details.reason`
 * (web repo: modules/account, pakages/libs/otp). One map turns a reason into
 * what the buyer / seller reads, which field it belongs to and what to offer
 * next. Unknown reasons fall back to the server's message (always safe to show).
 */
export type AccountFlow = 'phone' | 'email' | 'password' | 'delete' | 'profile';
export type AccountErrorField = 'value' | 'currentPassword' | 'newPassword' | 'code';
export type AccountErrorAction = 'set-password' | 'new-code';

export interface AccountErrorLike {
  reason?: string | null;
  status?: number;
  message?: string;
  attemptsLeft?: number | null;
  retryAfterSec?: number | null;
  /** No answer from the server (offline / timeout). */
  isOffline?: boolean;
}

export interface AccountErrorView {
  message: string;
  /** The input the message belongs under; null = a banner. */
  field: AccountErrorField | null;
  action: AccountErrorAction | null;
  /** Seconds to wait before another code can be requested (cooldown / caps). */
  retryAfterSec: number | null;
}

/** "45 seconds" · "1 minute" · "about 12 minutes" · "about 1 hour". */
export const waitText = (seconds: number | null | undefined): string => {
  const s = Math.max(1, Math.ceil(Number(seconds) || 0));
  if (s < 60) return `${s} second${s === 1 ? '' : 's'}`;
  const minutes = Math.ceil(s / 60);
  if (minutes === 1) return '1 minute';
  if (minutes < 60) return `about ${minutes} minutes`;
  return 'about 1 hour';
};

const targetWord = (flow: AccountFlow): string => (flow === 'email' ? 'email' : 'number');
const SUPPORT = 'contact StoneMarket support';

export const accountErrorView = (flow: AccountFlow, error: AccountErrorLike | null | undefined): AccountErrorView => {
  const e = error ?? {};
  const view = (message: string, field: AccountErrorField | null = null, action: AccountErrorAction | null = null, retryAfterSec: number | null = null): AccountErrorView => ({ message, field, action, retryAfterSec });
  const fallback = e.message?.trim() || 'Something went wrong. Please try again.';
  if (e.isOffline) return view(fallback);
  const wait = typeof e.retryAfterSec === 'number' && e.retryAfterSec > 0 ? e.retryAfterSec : null;

  switch (e.reason) {
    case 'wrong': {
      const left = typeof e.attemptsLeft === 'number' ? e.attemptsLeft : null;
      return view(left === null ? 'That code is not right. Check it and try again.' : `That code is not right — ${left} ${left === 1 ? 'try' : 'tries'} left.`, 'code');
    }
    case 'locked':
      // (the profile route uses "locked" for a read-only field — its message names the field)
      if (flow === 'profile') return view(fallback);
      return view('Too many wrong tries. Ask for a new code.', 'code', 'new-code');
    case 'expired':
      return view('That code has expired. Ask for a new one.', 'code', 'new-code');
    case 'none':
      return view('There is no active code. Ask for a new one.', 'code', 'new-code');
    case 'format':
      return view('Enter the 6-digit code.', 'code');
    case 'cooldown':
      return view(`Please wait ${waitText(wait ?? 60)} before asking for another code.`, null, null, wait ?? 60);
    case 'target_cap':
      return view(`Too many codes were sent to this ${targetWord(flow)}. Try again in ${waitText(wait ?? 3600)}.`, null, null, wait);
    case 'user_cap':
      return view(`You asked for too many codes. Try again in ${waitText(wait ?? 3600)}.`, null, null, wait);
    case 'taken':
      return view(`This ${targetWord(flow)} can't be used for your account. If it is yours, ${SUPPORT}.`, 'value');
    case 'same':
      return view(flow === 'email' ? 'That is already your email.' : 'That is already your phone number.', 'value');
    case 'bad_password':
      return view('Your current password is not right.', 'currentPassword');
    case 'no_password':
      return view('Your account has no password yet. Set a password first, then come back.', null, 'set-password');
    case 'weak_password':
      return view(e.message?.trim() || 'Use at least 8 characters, not only digits.', 'newPassword');
    case 'same_password':
      return view('Choose a password different from your current one.', 'newPassword');
    case 'rate_limited':
      return view('Too many attempts. Please try again in about an hour.');
    case 'unavailable':
      return view(`Codes can't be sent right now. Please try again later or ${SUPPORT}.`);
    case 'delivery_failed':
      return view('We could not send the code. Please try again in a moment.', null, null, wait);
    default:
      if (e.status === 503) return view(`This is not available right now. Please try again later or ${SUPPORT}.`);
      if (e.status === 429) return view('Too many attempts. Please wait a while and try again.', null, null, wait);
      return view(fallback);
  }
};

/** Reads what the view needs off anything thrown (an `ApiError` has exactly these members). */
export const accountErrorOf = (flow: AccountFlow, thrown: unknown): AccountErrorView => {
  const e = typeof thrown === 'object' && thrown !== null ? (thrown as AccountErrorLike) : null;
  return accountErrorView(flow, e ? { reason: e.reason, status: e.status, message: e.message, attemptsLeft: e.attemptsLeft, retryAfterSec: e.retryAfterSec, isOffline: e.isOffline } : null);
};
