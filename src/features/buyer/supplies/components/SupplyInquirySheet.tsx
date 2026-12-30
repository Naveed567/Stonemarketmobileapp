import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';

import { errorMessage } from '@/api';
import { GuestFields, guestProblems, type GuestContact, type GuestProblems } from '@/features/buyer/kit';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { useIsSignedIn } from '@/session';
import { makeStyles } from '@/theme';
import { Button, Input, Sheet, Text, showToast } from '@/ui';

import { useSendSupplyInquiry } from '../api';
import { SUPPLY_MESSAGE_MAX, initialQuantityText, quantityHint, quantityLabel, supplyInquiryPayload, supplyInquiryPlaceholder, supplyInquiryProblems } from '../model';
import type { PublicSupply } from '../types';

export interface SupplyInquirySheetProps {
  visible: boolean;
  item: Pick<PublicSupply, 'id' | 'title' | 'priceUnit' | 'moq'>;
  onClose: () => void;
}

/**
 * "Send inquiry" about a supply: the quantity wanted (in the item's price
 * unit; starts at the minimum order), a message, and — for a signed-out
 * buyer — name + phone (no account needed). It goes to the StoneMarket team,
 * never to the seller; then the shared confirmation screen.
 */
export function SupplyInquirySheet({ visible, item, onClose }: SupplyInquirySheetProps) {
  // Remounted on every open so the quantity starts from the minimum order.
  return visible ? <Form item={item} onClose={onClose} /> : null;
}

function Form({ item, onClose }: Omit<SupplyInquirySheetProps, 'visible'>) {
  const s = useStyles();
  const router = useRouter();
  const signedIn = useIsSignedIn('buyer');
  const send = useSendSupplyInquiry();
  const [message, setMessage] = useState('');
  const [quantity, setQuantity] = useState(() => initialQuantityText(item.moq));
  const [guest, setGuest] = useState<GuestContact>({ name: '', phone: '' });
  const [tried, setTried] = useState(false);

  const form = { message, quantity };
  const problems = supplyInquiryProblems(form);
  const guestIssues: GuestProblems = signedIn ? {} : guestProblems(guest);

  const submit = () => {
    setTried(true);
    if (Object.keys(problems).length || Object.keys(guestIssues).length || send.isPending) return;
    send.mutate(supplyInquiryPayload(item.id, form, signedIn, guest), {
      onSuccess: (data) => {
        onClose();
        router.replace(
          href(
            appRoutes.inquirySent({
              ref: data.inquiry.refNumber ?? data.refNumber,
              vertical: 'supplies',
              id: data.inquiry.id,
              guest: data.guest ? '1' : undefined,
              account: data.guest ? (data.account === 'existing' ? 'existing' : 'new') : undefined,
              phone: data.guest ? guest.phone.trim() : undefined,
              title: item.title,
            }),
          ),
        );
      },
      onError: (e) => showToast({ kind: 'error', message: errorMessage(e, 'Your inquiry was not sent. Try again.') }),
    });
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      title="Send inquiry"
      description={`About ${item.title} — our team will ${signedIn ? 'reply here in the app' : 'call you back'}.`}
      footer={
        <>
          <Button label={send.isPending ? 'Sending…' : 'Send inquiry'} icon="send" loading={send.isPending} disabled={send.isPending} onPress={submit} />
          <Text variant="caption" align="center">
            Every deal goes through StoneMarket — no direct payments to sellers.
          </Text>
        </>
      }
    >
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={s.body}>
        {signedIn ? null : <GuestFields value={guest} onChange={setGuest} problems={tried ? guestIssues : undefined} onSignIn={onClose} />}
        <Input
          label={quantityLabel(item.priceUnit)}
          optional={!item.moq}
          value={quantity}
          onChangeText={(v) => setQuantity(v.replace(/[^\d]/g, '').slice(0, 7))}
          error={tried ? problems.quantity : undefined}
          hint={quantityHint(item.moq, item.priceUnit)}
          placeholder="—"
          keyboardType="number-pad"
          inputMode="numeric"
          accessibilityLabel="Quantity wanted"
        />
        <Input
          label="Message"
          value={message}
          onChangeText={setMessage}
          error={tried ? problems.message : undefined}
          placeholder={supplyInquiryPlaceholder(item.title)}
          multiline
          numberOfLines={4}
          maxLength={SUPPLY_MESSAGE_MAX}
          hint="We confirm today's price and stock with the seller and get back to you, usually the same day."
        />
      </ScrollView>
    </Sheet>
  );
}

const useStyles = makeStyles((t) => ({
  body: { gap: t.spacing.lg, paddingBottom: t.spacing.sm },
}));
