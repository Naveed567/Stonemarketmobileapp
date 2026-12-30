import { useState } from 'react';
import { View } from 'react-native';

import { OtpStep } from '@/features/account/components/OtpStep';
import { AppSwitch, SwitchRow } from '@/features/account/components/SwitchRow';
import { NotificationRow } from '@/features/notifications/components/NotificationRow';
import { NotificationBell } from '@/features/notifications/NotificationBell';
import { makeStyles } from '@/theme';
import { Button, Card, Divider, Text, showToast, useCountdown } from '@/ui';

import { Block, Demo, NetworkNote } from './parts';
import { SAMPLE_NOTIFICATIONS } from './samples';

/** Notifications (`features/notifications`) and the account building blocks (`features/account/components`). */
export function AccountSection() {
  const s = useStyles();
  const [push, setPush] = useState(true);
  const [whatsapp, setWhatsapp] = useState(false);
  const [otpShown, setOtpShown] = useState(false);
  const [code, setCode] = useState('');
  const countdown = useCountdown(30);

  return (
    <>
      <Block title="Notifications">
        <Demo name="NotificationRow" note="Unread, then read.">
          <Card padded={false}>
            {SAMPLE_NOTIFICATIONS.map((n, i) => (
              <View key={n.id}>
                {i > 0 ? <Divider /> : null}
                <NotificationRow notification={n} onPress={() => showToast({ message: 'Notification pressed' })} />
              </View>
            ))}
          </Card>
        </Demo>
        <Demo name="NotificationBell" note="Reads the unread count of the role's inbox from the store (0 when signed out); pressing it opens the inbox.">
          <View style={s.row}>
            <NotificationBell role="buyer" />
            <Text variant="caption">buyer</Text>
            <NotificationBell role="seller" />
            <Text variant="caption">seller</Text>
          </View>
        </Demo>
      </Block>

      <Block title="Account">
        <Demo name="SwitchRow · AppSwitch (account)">
          <Card>
            <SwitchRow title="Push notifications" subtitle="Replies, order updates and price drops." value={push} onValueChange={setPush} />
            <Divider />
            <SwitchRow title="WhatsApp updates" subtitle="Switched off for this account." value={whatsapp} onValueChange={setWhatsapp} disabled />
          </Card>
          <View style={s.row}>
            <AppSwitch value={whatsapp} onValueChange={setWhatsapp} accessibilityLabel="Sample switch" />
            <Text variant="caption">AppSwitch alone</Text>
          </View>
        </Demo>
        <Demo name="OtpStep" note="Focuses its first box when it appears, so it is shown on request.">
          {otpShown ? (
            <OtpStep
              code={code}
              onChangeCode={setCode}
              onComplete={() => showToast({ kind: 'success', message: 'Code complete' })}
              sent={{ sentTo: '03•• •••4567', devCode: '123456' }}
              secondsLeft={countdown.secondsLeft}
              onResend={() => countdown.restart(30)}
              error={code.length === 6 && code !== '123456' ? 'That code is not right' : null}
            />
          ) : null}
          <Button label={otpShown ? 'Hide the code step' : 'Show the code step'} size="sm" variant="secondary" fullWidth={false} onPress={() => setOtpShown((shown) => !shown)} />
        </Demo>
      </Block>

      <Block title="Not in the gallery">
        <NetworkNote
          items={[
            ['AskDesk', 'reads the StoneMarket desk number from /api/mobile/config (useTeamContact).'],
            ['NotifyMeForm', 'its button posts a real “notify me” lead to the StoneMarket desk.'],
            ['SaveButton (signed in)', 'loads the saved list and saves the row; shown above for guests only.'],
            ['VerticalGate', 'reads the section flags from /api/mobile/config; NotAvailable, its “off” state, is in Buyer kit.'],
            ['FeedList · usePagedFeed', 'page through an API feed.'],
            ['LineGate', 'loads the seller profile and posts the line terms.'],
          ]}
        />
      </Block>
    </>
  );
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.spacing.md },
}));
