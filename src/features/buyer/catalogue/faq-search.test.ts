import type { FaqGroup } from '@shared/user-ui-constants/faqs';

import { filterFaqGroups } from './faq-search';

const GROUPS: FaqGroup[] = [
  { id: 'buying', title: 'Buying', items: [{ q: 'How do I order?', a: 'Send an inquiry. See the [rate list](/rate-list).' }, { q: 'Is delivery included?', a: 'Delivery is quoted separately.' }] },
  { id: 'care', title: 'Care', items: [{ q: 'Does marble need sealing?', a: 'Yes, after delivery and fixing.' }] },
];

describe('filterFaqGroups', () => {
  it('shows everything, or one topic', () => {
    expect(filterFaqGroups(GROUPS, null, '')).toHaveLength(2);
    expect(filterFaqGroups(GROUPS, 'care', '  ').map((g) => g.id)).toEqual(['care']);
  });

  it('searches every topic by all the words, in questions and answers', () => {
    const hit = filterFaqGroups(GROUPS, 'care', 'Delivery');
    expect(hit.map((g) => [g.id, g.items.length])).toEqual([
      ['buying', 1],
      ['care', 1],
    ]);
    expect(filterFaqGroups(GROUPS, null, 'delivery sealing').map((g) => g.id)).toEqual(['care']);
  });

  it('matches link text but not link targets', () => {
    expect(filterFaqGroups(GROUPS, null, 'rate list')).toHaveLength(1);
    expect(filterFaqGroups(GROUPS, null, '/rate-list')).toHaveLength(0);
  });
});
