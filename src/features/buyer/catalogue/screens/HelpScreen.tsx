import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { useMobileConfig } from '@/config/hooks';
import { Section, StackHeader, useTeamContact } from '@/features/buyer/kit';
import { href, openWeb, webUrl } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { makeStyles } from '@/theme';
import { Button, Card, Divider, Icon, ListItem, Screen, Text } from '@/ui';

import { PageIntro } from '../components/bits';

/**
 * /help — the site's /contact: WhatsApp or a call to the StoneMarket desk (the
 * only contact a buyer ever gets; numbers come from the remote config), plus
 * the places that answer most questions.
 */
export function HelpScreen() {
  const s = useStyles();
  const router = useRouter();
  const team = useTeamContact();
  const { config } = useMobileConfig();
  const go = (path: string) => () => router.push(href(path));
  const web = (url: string) => () => void openWeb(url);

  return (
    <Screen header={<StackHeader title="Help & contact" />} contentStyle={s.content}>
      <PageIntro title="Contact us">Real people, market hours — we reply the same day.</PageIntro>

      <Card style={s.desk}>
        <View style={s.deskHead}>
          <View style={s.deskIcon}>
            <Icon name="chatbubbles-outline" size={22} color="brand" />
          </View>
          <View style={s.flex}>
            <Text variant="subheading">Call or WhatsApp</Text>
            <Text color="muted">Fastest for order questions — our team answers during market hours.</Text>
          </View>
        </View>
        {team.whatsappNumber ? <Button label="WhatsApp StoneMarket" icon="logo-whatsapp" onPress={() => team.openWhatsApp('Hi StoneMarket, I need help.')} /> : null}
        {team.supportPhone ? <Button label={`Call ${team.supportPhone}`} icon="call-outline" variant="secondary" onPress={() => team.call()} /> : null}
        {!team.whatsappNumber && !team.supportPhone ? (
          <Button label="Open the contact page" icon="open-outline" variant="secondary" onPress={web(webUrl('buyer', '/contact'))} />
        ) : null}
      </Card>

      <Section title="Send a message">
        <Text color="muted">Found a stone you like? Inquire directly from the listing and our team takes it from there.</Text>
        <Card padded={false}>
          <ListItem icon="search-outline" title="Browse listings" onPress={go(appRoutes.search())} />
          <Divider />
          <ListItem icon="chatbubble-ellipses-outline" title="Your inquiries" subtitle="Replies from the StoneMarket team" onPress={go(appRoutes.inquiries)} />
        </Card>
      </Section>

      <Section title="Find an answer">
        <Card padded={false}>
          <ListItem icon="help-circle-outline" title="FAQs" subtitle="Prices, ordering, delivery and care" onPress={go(appRoutes.faq)} />
          <Divider />
          <ListItem icon="pricetags-outline" title="Rate list" subtitle="Marble and granite prices this month" onPress={go(appRoutes.rateList)} />
          <Divider />
          <ListItem icon="calculator-outline" title="Cost calculator" subtitle="Square feet and cost for your project" onPress={go(appRoutes.calculator)} />
          {config.urls.guarantee ? (
            <>
              <Divider />
              <ListItem icon="shield-checkmark-outline" title="Buyer guarantee" trailing="external" onPress={web(config.urls.guarantee)} />
            </>
          ) : null}
          {config.urls.terms ? (
            <>
              <Divider />
              <ListItem icon="document-text-outline" title="Terms" trailing="external" onPress={web(config.urls.terms)} />
            </>
          ) : null}
          {config.urls.privacy ? (
            <>
              <Divider />
              <ListItem icon="lock-closed-outline" title="Privacy" trailing="external" onPress={web(config.urls.privacy)} />
            </>
          ) : null}
          <Divider />
          <ListItem icon="globe-outline" title="Email and office address" subtitle="On the StoneMarket website" trailing="external" onPress={web(webUrl('buyer', '/contact'))} />
        </Card>
      </Section>

      <Section title="Sell with us">
        <Text color="muted">Are you a stone seller? We film your stock and bring you buyers.</Text>
        <Button label="Become a seller" icon="storefront-outline" variant="secondary" onPress={go(appRoutes.signUp('seller'))} />
      </Section>

      <Card style={s.where}>
        <Icon name="location-outline" size={20} color="brand" />
        <Text style={s.flex}>Serving buyers and sellers all over Pakistan, with delivery arranged to your site.</Text>
      </Card>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  content: { gap: t.spacing.xxl, paddingTop: t.spacing.sm },
  desk: { gap: t.spacing.md },
  deskHead: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.md },
  deskIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.brandTint },
  where: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, backgroundColor: t.colors.brandTint, borderColor: t.colors.brandTint },
}));
