import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { errorMessage } from '@/api';
import { GuestFields, StackHeader, VerticalGate, type GuestContact } from '@/features/buyer/kit';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { useSession } from '@/session';
import { makeStyles } from '@/theme';
import { Banner, Button, Input, Screen, Text, showToast } from '@/ui';

import { useSendMachineryWanted } from '../api';
import { accountContactComplete, initialContact } from '../common/contact';
import { MACHINERY_MESSAGE_MAX, machineryWantedBody, machineryWantedProblems } from '../inquiry';

/**
 * /machinery/wanted — "Tell us what you're looking for": the machinery inquiry
 * with NO listing attached (the site shows it on an empty feed). No login
 * needed; a StoneMarket advisor sources the machine from the seller network.
 */
export function MachineryWantedScreen() {
  return (
    <VerticalGate vertical="machinery">
      <WantedForm />
    </VerticalGate>
  );
}

function WantedForm() {
  const s = useStyles();
  const router = useRouter();
  const account = useSession('buyer')?.user ?? null;
  const signedIn = !!account;
  const send = useSendMachineryWanted();
  const [contact, setContact] = useState<GuestContact>(() => initialContact(account));
  const [message, setMessage] = useState('');
  const [tried, setTried] = useState(false);
  const askContact = !accountContactComplete(account);

  const form = { contact, message };
  const problems = machineryWantedProblems(form);

  const submit = () => {
    setTried(true);
    if (Object.keys(problems).length || send.isPending) return;
    send.mutate(machineryWantedBody(form), {
      onSuccess: (data) => router.replace(href(appRoutes.inquirySent({ ref: data.refNumber, vertical: 'machinery', id: signedIn ? data.inquiryId : undefined, title: 'Machine wanted' }))),
      onError: (e) => showToast({ kind: 'error', message: errorMessage(e, 'Your request was not sent. Try again.') }),
    });
  };

  return (
    <Screen
      mode="form"
      header={<StackHeader title="Looking for a machine?" fallback={appRoutes.machinery()} />}
      footer={<Button label={send.isPending ? 'Sending…' : 'Send request to StoneMarket'} icon="send" loading={send.isPending} disabled={send.isPending} onPress={submit} />}
    >
      <View style={s.body}>
        <View style={s.intro}>
          <Text variant="subheading">Tell us what you are looking for</Text>
          <Text color="muted">Describe the machine and a StoneMarket advisor will source it from our seller network.</Text>
        </View>
        <Input
          label="The machine you need"
          value={message}
          onChangeText={setMessage}
          error={tried ? problems.message : undefined}
          placeholder="e.g. Used bridge saw, 3.2 m, under Rs 40 lakh, Lahore or nearby"
          multiline
          numberOfLines={4}
          maxLength={MACHINERY_MESSAGE_MAX}
        />
        {askContact ? <GuestFields value={contact} onChange={setContact} problems={tried ? problems : undefined} withCity /> : null}
        <Banner tone="info" icon="shield-checkmark-outline" message="StoneMarket handles every deal — inspection, negotiation, delivery. You never deal with a seller directly." />
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  body: { gap: t.spacing.lg, paddingTop: t.spacing.md, paddingBottom: t.spacing.xl },
  intro: { gap: t.spacing.xs },
}));
