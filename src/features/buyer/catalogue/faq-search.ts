/** FAQ search of the /faq screen. Pure; tested in faq-search.test.ts. */
import { faqPlainText, type FaqGroup } from '@shared/user-ui-constants/faqs';

/**
 * The groups to show: one topic, or — while something is typed — every
 * question in any topic whose question or answer contains all the words.
 * Groups left without a question are dropped.
 */
export const filterFaqGroups = (groups: readonly FaqGroup[], topic: string | null, search: string): FaqGroup[] => {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return groups.filter((g) => !topic || g.id === topic);
  return groups
    .map((g) => ({
      ...g,
      items: g.items.filter((f) => {
        const text = `${f.q} ${faqPlainText(f.a)}`.toLowerCase();
        return words.every((w) => text.includes(w));
      }),
    }))
    .filter((g) => g.items.length > 0);
};
