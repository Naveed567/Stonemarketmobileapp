import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';

import { FAQ_GROUPS } from '@shared/user-ui-constants/faqs';

import { Section, StackHeader, useTeamContact } from '@/features/buyer/kit';
import { href, openWeb, webUrl } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { makeStyles } from '@/theme';
import { Button, Chip, EmptyState, Input, Screen, Text } from '@/ui';

import { PageIntro } from '../components/bits';
import { Faq } from '../components/Faq';
import { linkTarget } from '../doors';
import { filterFaqGroups } from '../faq-search';

/**
 * /faq — every question of the site's FAQ page (the same shared constants, so
 * the wording never drifts), by topic, with a search. Links inside answers open
 * the matching app screen, or the web page when there is none.
 */
export function FaqScreen() {
  const s = useStyles();
  const router = useRouter();
  const team = useTeamContact();
  const [topic, setTopic] = useState<string | null>(FAQ_GROUPS[0]?.id ?? null);
  const [search, setSearch] = useState('');
  const groups = filterFaqGroups(FAQ_GROUPS, topic, search);
  const searching = search.trim().length > 0;

  const onLink = (link: string) => {
    const target = linkTarget(link);
    if (!target) return;
    if (target.kind === 'app') router.push(href(target.path));
    else if (target.kind === 'whatsapp') {
      if (team.whatsappNumber) team.openWhatsApp('Hi StoneMarket, I have a question.');
      else router.push(href(appRoutes.help));
    } else void openWeb(target.url.startsWith('/') ? webUrl('buyer', target.url) : target.url);
  };

  return (
    <Screen mode="form" header={<StackHeader title="FAQs" />} contentStyle={s.content}>
      <PageIntro title="Frequently asked questions">Everything buyers ask us about stone in Pakistan — prices, choosing the right stone, ordering through StoneMarket, delivery and care.</PageIntro>

      <Input icon="search" placeholder="Search the questions" accessibilityLabel="Search the questions" value={search} onChangeText={setSearch} returnKeyType="search" autoCorrect={false} maxLength={60} />

      {searching ? null : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={s.chips} accessibilityRole="tablist" accessibilityLabel="FAQ topics">
          {FAQ_GROUPS.map((g) => (
            <Chip key={g.id} label={g.title} selected={g.id === topic} onPress={() => setTopic(g.id)} />
          ))}
        </ScrollView>
      )}

      {groups.length === 0 ? <EmptyState icon="help-circle-outline" title="No question matches" message="Try another word, or ask the StoneMarket team." actionLabel="Clear search" onAction={() => setSearch('')} /> : null}

      {groups.map((g) => (
        <Section key={g.id} title={g.title}>
          <Faq items={g.items} onLink={onLink} />
        </Section>
      ))}

      <Section title="Can't find your answer?">
        <Text color="muted">Real people, market hours — we reply the same day.</Text>
        <Button label="Contact us" icon="chatbubbles-outline" variant="secondary" onPress={() => router.push(href(appRoutes.help))} />
      </Section>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  content: { gap: t.spacing.xl, paddingTop: t.spacing.sm },
  bleed: { marginHorizontal: -t.layout.screenPadding, flexGrow: 0 },
  chips: { paddingHorizontal: t.layout.screenPadding, gap: t.spacing.sm },
}));
