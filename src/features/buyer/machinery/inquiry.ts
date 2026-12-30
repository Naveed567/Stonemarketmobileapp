/**
 * Machinery lead forms → API bodies. Pure — tested in inquiry.test.ts.
 *   POST /api/machinery/item/:param/inquiry  {name, phone, city?, message?, wantsSimilar}
 *   POST /api/machinery/wanted               {name, phone, city?, message}   (no listing attached)
 * Both run `optionalAuth`: a guest may send them; name + phone are required in
 * the body either way (a signed-in buyer's own are sent). The honeypot field
 * `website` is never sent.
 */
import type { GuestContact, GuestProblems } from '@/features/buyer/kit/guest';

import { contactBody, contactProblems } from './common/contact';

export const MACHINERY_MESSAGE_MAX = 1000;

export interface MachineryInquiryForm {
  contact: GuestContact;
  message: string;
  wantsSimilar: boolean;
}

export interface MachineryFormProblems extends GuestProblems {
  message?: string;
}

export const machineryInquiryProblems = (form: MachineryInquiryForm): MachineryFormProblems => {
  const problems: MachineryFormProblems = contactProblems(form.contact);
  if (form.message.trim().length > MACHINERY_MESSAGE_MAX) problems.message = `Keep the message under ${MACHINERY_MESSAGE_MAX} characters`;
  return problems;
};

export interface MachineryInquiryBody {
  name: string;
  phone: string;
  city?: string;
  message?: string;
  wantsSimilar: boolean;
}

export const machineryInquiryBody = (form: MachineryInquiryForm): MachineryInquiryBody => {
  const message = form.message.trim();
  return { ...contactBody(form.contact), ...(message ? { message } : {}), wantsSimilar: form.wantsSimilar };
};

export interface MachineryWantedForm {
  contact: GuestContact;
  message: string;
}

/** A wanted request must say what is wanted. */
export const machineryWantedProblems = (form: MachineryWantedForm): MachineryFormProblems => {
  const problems: MachineryFormProblems = contactProblems(form.contact);
  const message = form.message.trim();
  if (!message) problems.message = 'Tell us which machine you are looking for';
  else if (message.length > MACHINERY_MESSAGE_MAX) problems.message = `Keep it under ${MACHINERY_MESSAGE_MAX} characters`;
  return problems;
};

export interface MachineryWantedBody {
  name: string;
  phone: string;
  city?: string;
  message: string;
}

export const machineryWantedBody = (form: MachineryWantedForm): MachineryWantedBody => ({ ...contactBody(form.contact), message: form.message.trim() });
