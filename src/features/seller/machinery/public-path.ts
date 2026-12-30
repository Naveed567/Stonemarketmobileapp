/**
 * Public URL path of a machine on the buyer site. The seller routes do not
 * return `path`, and `@shared/machinery-schema` has no helper, so this is a
 * copy of `machineryPath` + `slugify` from the web repo's
 * `apps/api/src/modules/machinery/machinery.controller.ts` (the buyer page
 * resolves the 24-character id at the end and 301s a stale slug). Pure.
 */
const slugify = (text: string): string =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/[\s-]+/g, '-')
    .slice(0, 60)
    .replace(/-+$/, '');

export const publicMachineryPath = (m: { id: string; title: string; category: string }): string =>
  `/machinery/${slugify(`${m.title} ${m.category}`) || 'machine'}-${m.id}`;
