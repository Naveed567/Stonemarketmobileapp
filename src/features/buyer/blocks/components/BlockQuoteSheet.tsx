import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { BLOCK_QUANTITY_UNITS, BLOCK_QUANTITY_UNIT_LABELS } from '@shared/blocks-schema';

import { errorMessage } from '@/api';
import { GuestFields } from '@/features/buyer/kit';
import { accountContactComplete, initialContact } from '@/features/buyer/machinery/common/contact';
import { CheckRow } from '@/features/buyer/machinery/common/parts';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { useSession } from '@/session';
import { makeStyles } from '@/theme';
import { Button, IconButton, Input, SegmentedControl, Sheet, Text, showToast } from '@/ui';

import { useSendBlockQuote } from '../api';
import { BLOCK_CITY_MAX, BLOCK_COMPANY_MAX, BLOCK_MESSAGE_MAX, blockQuoteBody, blockQuoteProblems, emptyQuoteForm, minBlocks, stepBlocks, targetPriceUnit, type BlockQuoteForm } from '../model';
import type { PublicBlock } from '../types';

export interface BlockQuoteSheetProps {
  visible: boolean;
  lot: Pick<PublicBlock, 'id' | 'title' | 'minOrderBlocks' | 'blocksAvailable' | 'direction'>;
  onClose: () => void;
}

/**
 * "Request block quote" (RFQ) — the site's form: quantity with its unit
 * (blocks: a stepper that starts at the minimum order; or tonnes / m³), target
 * price in USD, destination city, "landed price in PKR" for an imported lot,
 * company, name + phone, a note. Inquiry only — no advance, no order. It goes
 * to the StoneMarket desk, never to the seller.
 */
export function BlockQuoteSheet({ visible, lot, onClose }: BlockQuoteSheetProps) {
  // Remounted on every open so the form starts from the account's details.
  return visible ? <Form lot={lot} onClose={onClose} /> : null;
}

const digits = (text: string) => text.replace(/[^\d]/g, '').slice(0, 9);

function Form({ lot, onClose }: Omit<BlockQuoteSheetProps, 'visible'>) {
  const s = useStyles();
  const router = useRouter();
  const account = useSession('buyer')?.user ?? null;
  const signedIn = !!account;
  const send = useSendBlockQuote();
  const [form, setForm] = useState<BlockQuoteForm>(() => emptyQuoteForm(lot, initialContact(account)));
  const [tried, setTried] = useState(false);
  const askContact = !accountContactComplete(account);
  const set = (patch: Partial<BlockQuoteForm>) => setForm((prev) => ({ ...prev, ...patch }));

  const problems = blockQuoteProblems(form, lot);
  const min = minBlocks(lot);

  const submit = () => {
    setTried(true);
    if (Object.keys(problems).length || send.isPending) return;
    send.mutate(
      { id: lot.id, body: blockQuoteBody(form, lot) },
      {
        onSuccess: (data) => {
          onClose();
          router.replace(href(appRoutes.inquirySent({ ref: data.refNumber, vertical: 'blocks', id: signedIn ? data.inquiryId : undefined, title: lot.title })));
        },
        onError: (e) => showToast({ kind: 'error', message: errorMessage(e, 'Your request was not sent. Try again.') }),
      },
    );
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      title="Request block quote"
      description={`For: ${lot.title}`}
      footer={
        <>
          <Button label={send.isPending ? 'Sending…' : 'Request block quote'} icon="send" loading={send.isPending} disabled={send.isPending} onPress={submit} />
          <Text variant="caption" align="center">
            StoneMarket handles every deal — inspection, negotiation, delivery. You never deal with the seller directly.
          </Text>
        </>
      }
    >
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={s.body}>
        <View style={s.group}>
          <Text variant="label">Quantity</Text>
          <SegmentedControl
            accessibilityLabel="Quantity unit"
            segments={BLOCK_QUANTITY_UNITS.map((u) => ({ value: u, label: BLOCK_QUANTITY_UNIT_LABELS[u] }))}
            value={form.unit}
            onChange={(unit) => set({ unit })}
          />
          {form.unit === 'blocks' ? (
            <View style={s.stepper}>
              <IconButton icon="remove" accessibilityLabel="Fewer blocks" variant="surface" disabled={form.blocks <= min} onPress={() => set({ blocks: stepBlocks(form.blocks, -1, lot) })} />
              <Input
                value={form.blocks ? String(form.blocks) : ''}
                onChangeText={(v) => set({ blocks: parseInt(digits(v), 10) || 0 })}
                keyboardType="number-pad"
                inputMode="numeric"
                accessibilityLabel="Blocks wanted"
                textAlign="center"
                containerStyle={s.flex}
              />
              <IconButton icon="add" accessibilityLabel="More blocks" variant="surface" onPress={() => set({ blocks: stepBlocks(form.blocks, 1, lot) })} />
            </View>
          ) : (
            <Input
              value={form.amount}
              onChangeText={(v) => set({ amount: digits(v) })}
              keyboardType="number-pad"
              inputMode="numeric"
              placeholder={`How many ${BLOCK_QUANTITY_UNIT_LABELS[form.unit]}?`}
              accessibilityLabel="Quantity"
            />
          )}
          {tried && problems.quantity ? (
            <Text variant="caption" color="danger">
              {problems.quantity}
            </Text>
          ) : form.unit === 'blocks' ? (
            <Text variant="caption">Blocks wanted (min {min})</Text>
          ) : null}
        </View>

        <Input
          label={`Target price (USD, per ${targetPriceUnit(form.unit)})`}
          optional
          value={form.target}
          onChangeText={(v) => set({ target: digits(v) })}
          error={tried ? problems.target : undefined}
          keyboardType="number-pad"
          inputMode="numeric"
          placeholder="e.g. 280"
        />
        <Input label="Destination city" optional value={form.destinationCity} onChangeText={(destinationCity) => set({ destinationCity })} placeholder="e.g. Lahore" maxLength={BLOCK_CITY_MAX} autoCapitalize="words" />
        {lot.direction === 'import' ? (
          <CheckRow checked={form.landed} onChange={(landed) => set({ landed })} title="Quote me a landed price in PKR" description="StoneMarket handles shipping & customs to your city." />
        ) : null}
        <Input label="Company name" optional value={form.company} onChangeText={(company) => set({ company })} maxLength={BLOCK_COMPANY_MAX} autoCapitalize="words" />
        {askContact ? <GuestFields value={form.contact} onChange={(contact) => set({ contact })} problems={tried ? problems : undefined} onSignIn={signedIn ? undefined : onClose} /> : null}
        <Input
          label="Message"
          optional
          value={form.message}
          onChangeText={(message) => set({ message })}
          error={tried ? problems.message : undefined}
          placeholder="Sizes you need, timing, anything else"
          multiline
          numberOfLines={3}
          maxLength={BLOCK_MESSAGE_MAX}
        />
      </ScrollView>
    </Sheet>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  body: { gap: t.spacing.lg, paddingBottom: t.spacing.sm },
  group: { gap: t.spacing.sm },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
}));
