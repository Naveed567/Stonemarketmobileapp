import { findLead, leadFollowUpText, leadIsClosed, leadStatusMeta, leadSteps } from './lead';

describe('lead status (machinery / blocks / supplies)', () => {
  it('uses the buyer wording of the site', () => {
    expect(leadStatusMeta('new').label).toBe('Received');
    expect(leadStatusMeta('contacted').label).toBe('Advisor contacted you');
    expect(leadStatusMeta('quoted').label).toBe('Quote sent');
    expect(leadStatusMeta('won').label).toBe('Completed');
    expect(leadStatusMeta('lost').label).toBe('Closed');
    expect(leadStatusMeta('visit_arranged').label).toBe('Visit arranged');
    expect(leadStatusMeta('closed').label).toBe('Closed');
    expect(leadStatusMeta('something_new').label).toBe('something new');
    expect(leadStatusMeta(undefined).label).toBe('Received');
  });

  it('never says dealer', () => {
    for (const s of ['new', 'contacted', 'quoted', 'won', 'lost', 'visit_arranged', 'closed']) {
      const m = leadStatusMeta(s);
      expect(`${m.label} ${m.note}`.toLowerCase()).not.toContain('dealer');
    }
  });

  it('knows which statuses are closed', () => {
    expect(['won', 'lost', 'closed'].every(leadIsClosed)).toBe(true);
    expect(['new', 'contacted', 'quoted', 'visit_arranged'].some(leadIsClosed)).toBe(false);
  });

  it('walks the pipeline', () => {
    expect(leadSteps('new').map((s) => s.state)).toEqual(['current', 'todo', 'todo', 'todo']);
    expect(leadSteps('contacted').map((s) => s.state)).toEqual(['done', 'current', 'todo', 'todo']);
    expect(leadSteps('quoted').map((s) => s.state)).toEqual(['done', 'done', 'current', 'todo']);
    expect(leadSteps('visit_arranged').map((s) => s.state)).toEqual(['done', 'done', 'current', 'todo']);
    expect(leadSteps('won').map((s) => s.state)).toEqual(['done', 'done', 'done', 'current']);
    expect(leadSteps('won').at(-1)?.label).toBe('Completed');
    const lost = leadSteps('lost');
    expect(lost.map((s) => s.state)).toEqual(['done', 'todo', 'todo', 'current']);
    expect(lost.at(-1)?.label).toBe('Closed');
    expect(leadSteps('weird')[0]?.state).toBe('current');
  });

  it('finds a lead in the list and words the follow-up', () => {
    expect(findLead([{ id: 'a' }, { id: 'b' }], 'b')).toEqual({ id: 'b' });
    expect(findLead([{ id: 'a' }], 'z')).toBeNull();
    expect(findLead(undefined, 'a')).toBeNull();
    expect(leadFollowUpText('machinery', 'Q-10021', 'Bridge saw')).toBe('Assalam o alaikum, I am following up on my machinery request Q-10021 — Bridge saw.');
    expect(leadFollowUpText('blocks', null, null)).toBe('Assalam o alaikum, I am following up on my blocks request.');
  });
});
