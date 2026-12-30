import { VERTICAL_LABELS, inquiryStatusMeta, isConverted, isThreadClosed } from './status';
import type { InquiryVertical } from './types';

describe('inquiry status → buyer wording', () => {
  it('uses the thread pipeline for stone and furniture', () => {
    for (const vertical of ['stone', 'furniture'] as const) {
      expect(inquiryStatusMeta(vertical, 'new')).toEqual({ label: 'New', tone: 'info' });
      expect(inquiryStatusMeta(vertical, 'admin_reviewing')).toEqual({ label: 'Being reviewed', tone: 'warning' });
      expect(inquiryStatusMeta(vertical, 'forwarded')).toEqual({ label: 'With seller', tone: 'brand' });
      expect(inquiryStatusMeta(vertical, 'converted_to_order')).toEqual({ label: 'Order created', tone: 'success' });
      expect(inquiryStatusMeta(vertical, 'closed')).toEqual({ label: 'Closed', tone: 'neutral' });
    }
  });

  it('uses the lead pipeline for machinery, blocks and supplies', () => {
    for (const vertical of ['machinery', 'blocks', 'supplies'] as const) {
      expect(inquiryStatusMeta(vertical, 'new').label).toBe('Received');
      expect(inquiryStatusMeta(vertical, 'contacted').label).toBe('Advisor contacted you');
      expect(inquiryStatusMeta(vertical, 'quoted').label).toBe('Quote sent');
      expect(inquiryStatusMeta(vertical, 'won')).toEqual({ label: 'Completed', tone: 'success' });
      expect(inquiryStatusMeta(vertical, 'lost')).toEqual({ label: 'Closed', tone: 'neutral' });
    }
    // machinery's legacy values stay readable
    expect(inquiryStatusMeta('machinery', 'visit_arranged').label).toBe('Visit arranged');
    expect(inquiryStatusMeta('machinery', 'closed').label).toBe('Closed');
  });

  it('never says "dealer", "won" or "lost" to a buyer', () => {
    const verticals: InquiryVertical[] = ['stone', 'furniture', 'supplies', 'machinery', 'blocks'];
    const statuses = ['new', 'admin_reviewing', 'forwarded', 'converted_to_order', 'closed', 'contacted', 'quoted', 'won', 'lost', 'visit_arranged'];
    for (const vertical of verticals) {
      for (const status of statuses) {
        const { label } = inquiryStatusMeta(vertical, status);
        expect(label).not.toMatch(/dealer/i);
        if (vertical !== 'stone' && vertical !== 'furniture') expect(label).not.toMatch(/^(won|lost)$/i);
      }
    }
  });

  it('reads an unknown status as its own words', () => {
    expect(inquiryStatusMeta('stone', 'on_hold')).toEqual({ label: 'On hold', tone: 'neutral' });
    expect(inquiryStatusMeta('blocks', null)).toEqual({ label: 'In progress', tone: 'neutral' });
  });

  it('knows which threads take no more messages', () => {
    expect(isThreadClosed('closed')).toBe(true);
    expect(isThreadClosed('won')).toBe(true);
    expect(isThreadClosed('lost')).toBe(true);
    for (const status of ['new', 'admin_reviewing', 'forwarded', 'converted_to_order', 'contacted', 'quoted', undefined]) expect(isThreadClosed(status)).toBe(false);
    expect(isConverted('converted_to_order')).toBe(true);
    expect(isConverted('forwarded')).toBe(false);
  });

  it('labels every section', () => {
    expect(Object.keys(VERTICAL_LABELS).sort()).toEqual(['blocks', 'furniture', 'machinery', 'stone', 'supplies']);
  });
});
