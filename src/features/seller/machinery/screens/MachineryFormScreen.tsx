import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';

import { errorMessage } from '@/api';
import { MediaEditor, hasUsableVideo, videoLimitText } from '@/features/media';
import { href } from '@/navigation/links';
import { makeStyles } from '@/theme';
import { Banner, Button, Input, Screen, Select, Text, showToast } from '@/ui';
import { MACHINERY_LIMITS, MACHINERY_SHIPPING_NOTE_MAX, MACHINERY_TERMS } from '@shared/machinery-schema';

import { useSeller } from '../../hooks';
import { CheckRow, ChoiceChips, EDIT_LIVE_WARNING, FormSkeleton, LineGate, QueryView, Section, StackHeader, useUnsavedGuard } from '../../kit';
import { sellerRoutes } from '../../routes';
import { useMachine, useSaveMachine, useSubmitMachine } from '../api';
import {
  MACHINERY_RANGES,
  canSubmit,
  categoryOptions,
  conditionOptions,
  currencyOptions,
  emptyForm,
  formFromRow,
  formPriceText,
  payloadOf,
  saveSendsToReview,
  typeOptions,
  validate,
  withCategory,
  type MachineryErrors,
  type MachineryForm,
} from '../model';
import type { MachineryRow } from '../types';

const NOT_SPECIFIED = { value: '', label: 'Not specified' };
/** The API's own refusal (`submitMachinery`), shown before a round trip when the form already knows. */
const NO_VIDEO = 'Add a video of the machine running before submitting';

function Editor({ initial }: { initial: MachineryRow | null }) {
  const s = useStyles();
  const router = useRouter();
  const { profile } = useSeller();

  const [createdId, setCreatedId] = useState<string | null>(null);
  const itemId = initial?.id ?? createdId;
  const item = useMachine(itemId);
  const row = item.data ?? initial;
  const status = row?.status ?? null;
  const media = row?.media ?? [];

  const [form, setForm] = useState<MachineryForm>(() => (initial ? formFromRow(initial) : emptyForm(profile)));
  const [saved, setSaved] = useState<MachineryForm>(form);
  const [errors, setErrors] = useState<MachineryErrors>({});
  const [leaving, setLeaving] = useState(false);
  const saveM = useSaveMachine();
  const submitM = useSubmitMachine();
  const [submitting, setSubmitting] = useState(false);
  const busy = saveM.isPending || submitting;

  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  useUnsavedGuard(dirty && !leaving);
  // Leave only after the guard has seen the saved state (it reads `dirty` from the last render).
  useEffect(() => {
    if (!leaving) return;
    if (router.canGoBack()) router.back();
    else router.replace(href(sellerRoutes.section('machinery')));
  }, [leaving, router]);

  const set = <K extends keyof MachineryForm>(key: K, value: MachineryForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  /** Validates and writes the form; null when the form has errors. Throws the API's error. */
  const persist = async (): Promise<MachineryRow | null> => {
    const problems = validate(form);
    setErrors(problems);
    const first = Object.values(problems)[0];
    if (first) {
      showToast({ kind: 'error', message: first });
      return null;
    }
    const snapshot = form;
    const out = await saveM.mutateAsync({ id: itemId, body: payloadOf(snapshot) });
    setCreatedId(out.id);
    setSaved(snapshot);
    return out;
  };

  const save = async () => {
    try {
      const hadId = !!itemId;
      const out = await persist();
      if (!out) return;
      const message = !hadId ? 'Draft saved — now add the video below.' : out.status === 'pending_review' && saveSendsToReview(status) ? 'Saved — sent to StoneMarket for review.' : 'Saved.';
      showToast({ kind: 'success', message });
    } catch (e) {
      showToast({ kind: 'error', message: errorMessage(e) });
    }
  };

  const onSave = () => {
    if (status !== 'active') return void save();
    Alert.alert('Edit a live machine?', EDIT_LIVE_WARNING, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Save changes', onPress: () => void save() },
    ]);
  };

  const onSubmit = async () => {
    if (itemId && !hasUsableVideo(media)) {
      showToast({ kind: 'error', message: NO_VIDEO });
      return;
    }
    setSubmitting(true);
    try {
      // A rejected machine goes back to review on any saved edit (PUT), and `/submit` would then
      // answer "already pending_review" — so the POST is sent only while the row is still draft / rejected.
      let current = row;
      if (!itemId || dirty) {
        const out = await persist();
        if (!out) return;
        current = out;
      }
      if (current && canSubmit(current.status)) await submitM.mutateAsync(current.id);
      showToast({ kind: 'success', message: 'Submitted — StoneMarket will review it shortly.' });
      setLeaving(true);
    } catch (e) {
      showToast({ kind: 'error', message: errorMessage(e) });
    } finally {
      setSubmitting(false);
    }
  };

  /** MediaEditor: a brand-new machine is saved as a draft first, so its media has somewhere to go. */
  const ensureItem = async (): Promise<string | null> => {
    if (itemId) return itemId;
    try {
      const out = await persist();
      if (out) showToast({ kind: 'success', message: 'Draft saved.' });
      return out?.id ?? null;
    } catch (e) {
      showToast({ kind: 'error', message: errorMessage(e) });
      return null;
    }
  };

  const used = form.condition === 'used';
  const types = typeOptions(form);
  const accepted = profile?.lineTerms?.find((r) => r.line === 'MACHINERY')?.version;
  const showSubmit = canSubmit(status);

  return (
    <Screen
      mode="form"
      header={<StackHeader title={itemId ? 'Edit machine' : 'List a machine'} subtitle={row?.refNumber} fallback={sellerRoutes.section('machinery')} />}
      footer={
        <View style={s.footer}>
          <Button label={showSubmit ? 'Save draft' : 'Save changes'} variant={showSubmit ? 'secondary' : 'primary'} loading={saveM.isPending && !submitting} disabled={busy} onPress={onSave} style={s.footerButton} />
          {showSubmit ? <Button label="Submit for review" icon="send" loading={submitting} disabled={busy} onPress={() => void onSubmit()} style={s.footerButton} /> : null}
        </View>
      }
      contentStyle={s.content}
    >
      {status === 'rejected' ? (
        <Banner tone="danger" title="Not approved" message={`${row?.rejectionReason ? `Reason: ${row.rejectionReason}\n` : ''}Fix it and save — any saved change sends the machine back to StoneMarket for review.`} />
      ) : null}
      {status === 'active' ? <Banner tone="warning" message={EDIT_LIVE_WARNING} /> : null}
      {status === 'pending_review' ? <Banner tone="info" message="StoneMarket is reviewing this machine. You can still correct it — it stays in the review queue." /> : null}
      {status === 'archived' ? <Banner tone="info" title="Paused by StoneMarket" message="This machine is not shown to buyers. You can still edit it; contact StoneMarket to put it back on the site." /> : null}

      <Section title="Machine details">
        <Input label="Title" placeholder="e.g. Bridge saw 3.2m, 2019, Italian blade" value={form.title} onChangeText={(v) => set('title', v)} maxLength={MACHINERY_LIMITS.titleMax} error={errors.title} />
        <Select label="Category" value={form.category} options={categoryOptions} onChange={(v) => setForm((f) => withCategory(f, v))} error={errors.category} searchable={false} />
        <Select
          label="Machine type"
          title="Machine type"
          placeholder="Not specified"
          value={form.machineType}
          options={[NOT_SPECIFIED, ...types]}
          onChange={(v) => set('machineType', v)}
          error={errors.machineType}
        />
        <ChoiceChips label="Condition" options={conditionOptions} value={form.condition} onChange={(v) => v && set('condition', v)} error={errors.condition} />
        <Input label="Make" optional placeholder="e.g. Breton, Pedrini, local" value={form.make} onChangeText={(v) => set('make', v)} maxLength={MACHINERY_RANGES.makeMax} error={errors.make} />
        <Input label="Model" optional value={form.model} onChangeText={(v) => set('model', v)} maxLength={MACHINERY_RANGES.modelMax} error={errors.model} />
        <View style={s.pair}>
          <Input label="Year" optional={!used} placeholder="2019" keyboardType="number-pad" value={form.year} onChangeText={(v) => set('year', v)} maxLength={4} error={errors.year} containerStyle={s.half} />
          <Input label="Hours run" optional={!used} keyboardType="number-pad" value={form.hoursRun} onChangeText={(v) => set('hoursRun', v)} maxLength={7} error={errors.hoursRun} containerStyle={s.half} />
        </View>
        {used ? <Text variant="caption">Year and hours run are required for used machines — buyers ask first.</Text> : null}
        <View style={s.pair}>
          <Input label="Max cut width (inch)" optional keyboardType="number-pad" value={form.maxCutWidthInch} onChangeText={(v) => set('maxCutWidthInch', v)} maxLength={4} error={errors.maxCutWidthInch} containerStyle={s.half} />
          <Input label="Power (kW)" optional keyboardType="decimal-pad" value={form.powerKw} onChangeText={(v) => set('powerKw', v)} maxLength={7} error={errors.powerKw} containerStyle={s.half} />
        </View>
        <Input label="Location (city)" placeholder="e.g. Rawalpindi (Westridge)" value={form.location} onChangeText={(v) => set('location', v)} maxLength={MACHINERY_RANGES.locationMax} error={errors.location} />
      </Section>

      <Section title="Price" hint="Leave the price empty for “price on inquiry”.">
        <ChoiceChips label="Currency" options={currencyOptions} value={form.currency} onChange={(v) => v && set('currency', v)} error={errors.currency} />
        <Input label="Price" optional keyboardType="number-pad" value={form.priceAmount} onChangeText={(v) => set('priceAmount', v)} maxLength={13} error={errors.priceAmount} hint={`Buyers see: ${formPriceText(form)}`} />
        <Input
          label="Shipping / collection note"
          optional
          placeholder="e.g. Buyer collects from yard · can load on truck · FOB Karachi"
          value={form.shippingNote}
          onChangeText={(v) => set('shippingNote', v)}
          maxLength={MACHINERY_SHIPPING_NOTE_MAX}
          error={errors.shippingNote}
        />
      </Section>

      <Section title="More">
        <CheckRow label="Spare parts / consumables included" checked={form.includesParts} onChange={(v) => set('includesParts', v)} />
        <Input
          label="Description"
          optional
          multiline
          placeholder="Blade size, table size, power supply, why you're selling, what's included…"
          value={form.description}
          onChangeText={(v) => set('description', v)}
          maxLength={MACHINERY_LIMITS.descriptionMax}
          error={errors.description}
        />
      </Section>

      <Section title="Video & photos" hint={`A video of the machine running is required. Up to ${MACHINERY_LIMITS.maxPhotos} photos.`} card={false}>
        <MediaEditor
          target="machinery"
          itemId={itemId}
          media={media}
          onChanged={() => item.refetch()}
          ensureItem={ensureItem}
          videoRequired
          videoHint={`A video of the machine running. ${videoLimitText('machinery')}. You can submit while it is still processing.`}
          disabled={busy}
        />
      </Section>

      <Section title={MACHINERY_TERMS.title}>
        {MACHINERY_TERMS.points.map((p) => (
          <Text key={p} variant="caption">
            • {p}
          </Text>
        ))}
        <Text variant="caption" color="subtle">
          Version {MACHINERY_TERMS.version} · accepted v{String(accepted ?? MACHINERY_TERMS.version)} in your dashboard.
        </Text>
      </Section>
    </Screen>
  );
}

function MachineryFormLoader() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editId = typeof id === 'string' && id ? id : null;
  const query = useMachine(editId);
  if (!editId) return <Editor initial={null} />;
  if (query.data) return <Editor key={query.data.id} initial={query.data} />;
  return (
    <Screen header={<StackHeader title="Edit machine" fallback={sellerRoutes.section('machinery')} />} padded={false}>
      <QueryView query={query} skeleton={<FormSkeleton />}>
        {() => null}
      </QueryView>
    </Screen>
  );
}

export function MachineryFormScreen() {
  return (
    <LineGate line="machinery">
      <MachineryFormLoader />
    </LineGate>
  );
}

const useStyles = makeStyles((t) => ({
  content: { gap: t.spacing.xl, paddingTop: t.spacing.md },
  pair: { flexDirection: 'row', gap: t.spacing.md },
  half: { flex: 1 },
  footer: { flexDirection: 'row', gap: t.spacing.md },
  footerButton: { flex: 1 },
}));
