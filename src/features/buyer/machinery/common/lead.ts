/**
 * Buyer wording for the lead-desk pipeline every section shares
 * (new → contacted → quoted → won / lost; machinery keeps two legacy values).
 * The same words as the buyer site's /inquiries list. Pure — tested in lead.test.ts.
 */
export type LeadTone = 'info' | 'warning' | 'brand' | 'success' | 'neutral';

export interface LeadStatusMeta {
  label: string;
  tone: LeadTone;
  /** One line under the status: what happens next. */
  note: string;
}

const META: Record<string, LeadStatusMeta> = {
  new: { label: 'Received', tone: 'info', note: 'StoneMarket has your request and is checking availability with the seller.' },
  contacted: { label: 'Advisor contacted you', tone: 'warning', note: 'A StoneMarket advisor has been in touch — check your phone and WhatsApp.' },
  quoted: { label: 'Quote sent', tone: 'brand', note: 'StoneMarket has sent you a quote. Reply to your advisor to go ahead.' },
  won: { label: 'Completed', tone: 'success', note: 'This request was completed through StoneMarket.' },
  lost: { label: 'Closed', tone: 'neutral', note: 'This request is closed. Send a new one any time.' },
  visit_arranged: { label: 'Visit arranged', tone: 'brand', note: 'StoneMarket has arranged your visit — your advisor has the details.' },
  closed: { label: 'Closed', tone: 'neutral', note: 'This request is closed. Send a new one any time.' },
};

export const leadStatusMeta = (status: string | null | undefined): LeadStatusMeta =>
  META[String(status ?? '')] ?? { label: String(status ?? '').replace(/_/g, ' ') || 'Received', tone: 'neutral', note: '' };

export const leadIsClosed = (status: string | null | undefined): boolean => ['won', 'lost', 'closed'].includes(String(status ?? ''));

export interface LeadStep {
  key: string;
  label: string;
  state: 'done' | 'current' | 'todo';
}

const STEPS = ['new', 'contacted', 'quoted'] as const;
/** Where a status sits on the three working steps (legacy "visit arranged" counts as quoted). */
const POSITION: Record<string, number> = { new: 0, contacted: 1, quoted: 2, visit_arranged: 2 };

/**
 * The pipeline as the buyer sees it: Received → Advisor contacted you → Quote
 * sent → Completed. A closed (lost) request shows "Closed" as its last step and
 * leaves the steps it never reached untouched.
 */
export const leadSteps = (status: string | null | undefined): LeadStep[] => {
  const s = String(status ?? 'new');
  const won = s === 'won';
  const lost = s === 'lost' || s === 'closed';
  const at = won ? STEPS.length : (POSITION[s] ?? 0);
  const steps: LeadStep[] = STEPS.map((key, i) => ({
    key,
    label: META[key]!.label,
    state: lost ? (i === 0 ? 'done' : 'todo') : i < at ? 'done' : i === at ? 'current' : 'todo',
  }));
  steps.push(lost ? { key: 'lost', label: 'Closed', state: 'current' } : { key: 'won', label: 'Completed', state: won ? 'current' : 'todo' });
  return steps;
};

/** The row of a status-only lead list whose id matches (the API has no detail route for machinery / blocks). */
export const findLead = <T extends { id: string }>(rows: readonly T[] | undefined, id: string | null): T | null => (id ? (rows?.find((r) => r.id === id) ?? null) : null);

/** The WhatsApp follow-up line to the StoneMarket desk. */
export const leadFollowUpText = (section: string, ref: string | null | undefined, title: string | null | undefined): string =>
  `Assalam o alaikum, I am following up on my ${section} request${ref ? ` ${ref}` : ''}${title ? ` — ${title}` : ''}.`;
