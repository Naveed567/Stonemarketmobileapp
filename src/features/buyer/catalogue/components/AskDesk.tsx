import { View } from 'react-native';

import { useTeamContact } from '@/features/buyer/kit';
import { makeStyles } from '@/theme';
import { Button, Icon, Text } from '@/ui';

export interface AskDeskProps {
  title: string;
  message?: string;
  /** Prefilled WhatsApp message to the StoneMarket desk. */
  whatsappText: string;
  /** A second way out (e.g. "See every city"). */
  actionLabel?: string;
  onAction?: () => void;
}

/**
 * The buyer-side empty state of a catalogue screen: nothing listed here yet —
 * ask the StoneMarket desk on WhatsApp (the only contact a buyer ever gets).
 */
export function AskDesk({ title, message, whatsappText, actionLabel, onAction }: AskDeskProps) {
  const s = useStyles();
  const team = useTeamContact();
  return (
    <View style={s.root}>
      <View style={s.icon}>
        <Icon name="search-outline" size={28} color="brand" />
      </View>
      <Text variant="heading" align="center">
        {title}
      </Text>
      {message ? (
        <Text color="muted" align="center" style={s.message}>
          {message}
        </Text>
      ) : null}
      {team.whatsappNumber ? <Button label="Ask us on WhatsApp" icon="logo-whatsapp" fullWidth={false} style={s.action} onPress={() => team.openWhatsApp(whatsappText)} /> : null}
      {actionLabel && onAction ? <Button label={actionLabel} variant={team.whatsappNumber ? 'ghost' : 'secondary'} size="sm" fullWidth={false} style={s.center} onPress={onAction} /> : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { alignItems: 'center', gap: t.spacing.sm, paddingHorizontal: t.spacing.xxl, paddingVertical: t.spacing.xxxl },
  icon: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.brandTint, marginBottom: t.spacing.xs },
  message: { maxWidth: 320 },
  action: { marginTop: t.spacing.md, alignSelf: 'center', minWidth: 200 },
  center: { alignSelf: 'center' },
}));
