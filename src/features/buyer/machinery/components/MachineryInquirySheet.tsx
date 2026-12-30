import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';

import { errorMessage } from '@/api';
import { GuestFields, type GuestContact } from '@/features/buyer/kit';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { useSession } from '@/session';
import { makeStyles } from '@/theme';
import { Button, Input, Sheet, Text, showToast } from '@/ui';

import { useSendMachineryInquiry } from '../api';
import { accountContactComplete, initialContact } from '../common/contact';
import { CheckRow } from '../common/parts';
import { MACHINERY_MESSAGE_MAX, machineryInquiryBody, machineryInquiryProblems } from '../inquiry';
import type { PublicMachinery } from '../types';

export interface MachineryInquirySheetProps {
  visible: boolean;
  machine: Pick<PublicMachinery, 'id' | 'title'>;
  onClose: () => void;
}

/**
 * "Send message to StoneMarket" about a machine — the site's form: name, phone,
 * city, message, "similar machines too". No login needed; a signed-in buyer's
 * own name and phone are sent (only what the account lacks is asked for). It
 * goes to the StoneMarket desk, never to the seller.
 */
export function MachineryInquirySheet({ visible, machine, onClose }: MachineryInquirySheetProps) {
  // Remounted on every open so the form starts from the account's details.
  return visible ? <Form machine={machine} onClose={onClose} /> : null;
}

function Form({ machine, onClose }: Omit<MachineryInquirySheetProps, 'visible'>) {
  const s = useStyles();
  const router = useRouter();
  const account = useSession('buyer')?.user ?? null;
  const signedIn = !!account;
  const send = useSendMachineryInquiry();
  const [contact, setContact] = useState<GuestContact>(() => initialContact(account));
  const [message, setMessage] = useState('');
  const [wantsSimilar, setWantsSimilar] = useState(false);
  const [tried, setTried] = useState(false);
  const askContact = !accountContactComplete(account);

  const form = { contact, message, wantsSimilar };
  const problems = machineryInquiryProblems(form);

  const submit = () => {
    setTried(true);
    if (Object.keys(problems).length || send.isPending) return;
    send.mutate(
      { id: machine.id, body: machineryInquiryBody(form) },
      {
        onSuccess: (data) => {
          onClose();
          router.replace(href(appRoutes.inquirySent({ ref: data.refNumber, vertical: 'machinery', id: signedIn ? data.inquiryId : undefined, title: machine.title })));
        },
        onError: (e) => showToast({ kind: 'error', message: errorMessage(e, 'Your message was not sent. Try again.') }),
      },
    );
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      title="Send message to StoneMarket"
      description={`For: ${machine.title}`}
      footer={
        <>
          <Button label={send.isPending ? 'Sending…' : 'Send message'} icon="send" loading={send.isPending} disabled={send.isPending} onPress={submit} />
          <Text variant="caption" align="center">
            StoneMarket handles every deal — inspection, negotiation, delivery. You never deal with the seller directly.
          </Text>
        </>
      }
    >
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={s.body}>
        {askContact ? <GuestFields value={contact} onChange={setContact} problems={tried ? problems : undefined} withCity onSignIn={signedIn ? undefined : onClose} /> : null}
        <Input
          label="Message"
          optional
          value={message}
          onChangeText={setMessage}
          error={tried ? problems.message : undefined}
          placeholder="Kab dekhna chahte hain? Koi sawal?"
          multiline
          numberOfLines={3}
          maxLength={MACHINERY_MESSAGE_MAX}
        />
        <CheckRow checked={wantsSimilar} onChange={setWantsSimilar} title="I am interested in similar machines too" />
      </ScrollView>
    </Sheet>
  );
}

const useStyles = makeStyles((t) => ({
  body: { gap: t.spacing.lg, paddingBottom: t.spacing.sm },
}));
