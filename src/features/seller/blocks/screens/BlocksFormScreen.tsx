import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';

import { errorMessage } from '@/api';
import { MediaEditor, hasUsableVideo, videoLimitText } from '@/features/media';
import { href } from '@/navigation/links';
import { makeStyles } from '@/theme';
import { Banner, Button, Input, Screen, Select, Text, showToast } from '@/ui';
import { BLOCK_LIMITS } from '@shared/blocks-schema';
import { BLOCKS_TERMS } from '@shared/seller-schema';

import { useSeller } from '../../hooks';
import { ChoiceChips, EDIT_LIVE_WARNING, FormSkeleton, LineGate, QueryView, Section, StackHeader, useUnsavedGuard } from '../../kit';
import { sellerRoutes } from '../../routes';
import { useBlock, useSaveBlock, useSubmitBlock } from '../api';
import {
  BLOCK_RANGES,
  canSubmit,
  currencyChoices,
  directionNote,
  emptyForm,
  examplesFor,
  formDimsText,
  formFromRow,
  formPriceText,
  gradeOptions,
  originCountryOptions,
  payloadOf,
  priceBasisOptions,
  ruleOf,
  saveSendsToReview,
  stoneTypeOptions,
  termsOptions,
  validate,
  type BlockErrors,
  type BlockForm,
} from '../model';
import type { BlockRow } from '../types';

/** The API's own refusal (`submitBlock`), shown before a round trip when the form already knows. */
const NO_VIDEO = 'Add a video of the block face before submitting';

function Editor({ initial }: { initial: BlockRow | null }) {
  const s = useStyles();
  const router = useRouter();
  const { profile } = useSeller();

  const [createdId, setCreatedId] = useState<string | null>(null);
  const itemId = initial?.id ?? createdId;
  const item = useBlock(itemId);
  const row = item.data ?? initial;
  const status = row?.status ?? null;
  const media = row?.media ?? [];
  /** The seller's country decides the direction and the currencies (the API sets both from the profile). */
  const country = profile?.country ?? row?.sellerCountry ?? null;

  const [form, setForm] = useState<BlockForm>(() => (initial ? formFromRow(initial) : emptyForm(profile)));
  const [saved, setSaved] = useState<BlockForm>(form);
  const [errors, setErrors] = useState<BlockErrors>({});
  const [leaving, setLeaving] = useState(false);
  const saveM = useSaveBlock();
  const submitM = useSubmitBlock();
  const [submitting, setSubmitting] = useState(false);
  const busy = saveM.isPending || submitting;

  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  useUnsavedGuard(dirty && !leaving);
  // Leave only after the guard has seen the saved state (it reads `dirty` from the last render).
  useEffect(() => {
    if (!leaving) return;
    if (router.canGoBack()) router.back();
    else router.replace(href(sellerRoutes.section('blocks')));
  }, [leaving, router]);

  const set = <K extends keyof BlockForm>(key: K, value: BlockForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  /** Validates and writes the form; null when the form has errors. Throws the API's error. */
  const persist = async (): Promise<BlockRow | null> => {
    const problems = validate(form, country);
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
      const message = !hadId ? 'Draft saved — now add the block-face video.' : out.status === 'pending_review' && saveSendsToReview(status) ? 'Saved — sent to StoneMarket for review.' : 'Saved.';
      showToast({ kind: 'success', message });
    } catch (e) {
      showToast({ kind: 'error', message: errorMessage(e) });
    }
  };

  const onSave = () => {
    if (status !== 'active') return void save();
    Alert.alert('Edit a live block lot?', EDIT_LIVE_WARNING, [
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
      let current = row;
      if (!itemId || dirty) {
        const out = await persist();
        if (!out) return;
        current = out;
      }
      // A saved edit of a rejected lot is already back in review; the POST is for a draft / rejected row.
      if (current && canSubmit(current.status)) await submitM.mutateAsync(current.id);
      showToast({ kind: 'success', message: 'Submitted — StoneMarket will review it shortly.' });
      setLeaving(true);
    } catch (e) {
      showToast({ kind: 'error', message: errorMessage(e) });
    } finally {
      setSubmitting(false);
    }
  };

  /** MediaEditor: a brand-new lot is saved as a draft first, so its media has somewhere to go. */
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

  const rule = ruleOf(form);
  const ex = examplesFor(form);
  const currencies = currencyChoices(country);
  const dims = formDimsText(form);
  const accepted = profile?.lineTerms?.find((r) => r.line === 'BLOCKS')?.version;
  const showSubmit = canSubmit(status);

  return (
    <Screen
      mode="form"
      header={<StackHeader title={itemId ? 'Edit block lot' : 'List a block lot'} subtitle={row?.refNumber} fallback={sellerRoutes.section('blocks')} />}
      footer={
        <View style={s.footer}>
          <Button label={showSubmit ? 'Save draft' : 'Save changes'} variant={showSubmit ? 'secondary' : 'primary'} loading={saveM.isPending && !submitting} disabled={busy} onPress={onSave} style={s.footerButton} />
          {showSubmit ? <Button label="Submit for review" icon="send" loading={submitting} disabled={busy} onPress={() => void onSubmit()} style={s.footerButton} /> : null}
        </View>
      }
      contentStyle={s.content}
    >
      {status === 'rejected' ? (
        <Banner tone="danger" title="Not approved" message={`${row?.rejectionReason ? `Reason: ${row.rejectionReason}\n` : ''}Fix it and save — any saved change sends the lot back to StoneMarket for review.`} />
      ) : null}
      {status === 'active' ? <Banner tone="warning" message={EDIT_LIVE_WARNING} /> : null}
      {status === 'pending_review' ? <Banner tone="info" message="StoneMarket is reviewing this lot. You can still correct it — it stays in the review queue." /> : null}
      {status === 'archived' ? <Banner tone="info" title="Paused by StoneMarket" message="This lot is not shown to buyers. You can still edit it; contact StoneMarket to put it back on the site." /> : null}
      <Text variant="caption">{directionNote(country)}</Text>

      <Section title="Stone" hint="The stone, where it is quarried and its grade.">
        <Input label="Title" placeholder={ex.title} value={form.title} onChangeText={(v) => set('title', v)} maxLength={BLOCK_LIMITS.titleMax} error={errors.title} />
        <Input
          label="Stone name"
          placeholder={ex.stone.startsWith('e.g.') ? ex.stone : `e.g. ${ex.stone}`}
          value={form.stoneName}
          onChangeText={(v) => set('stoneName', v)}
          maxLength={BLOCK_RANGES.stoneNameMax}
          error={errors.stoneName}
          hint="Use the trade name buyers know — it links them to the same stone across StoneMarket."
        />
        <Select label="Stone type" value={form.stoneType} options={stoneTypeOptions} onChange={(v) => set('stoneType', v)} error={errors.stoneType} searchable={false} />
        <Select label="Quarry country" title="Quarry country" value={form.originCountry} options={originCountryOptions(country)} onChange={(v) => set('originCountry', v)} error={errors.originCountry} hint="Shown to buyers." />
        <Input label="Quarry (name / region)" optional placeholder={ex.quarry} value={form.quarry} onChangeText={(v) => set('quarry', v)} maxLength={BLOCK_LIMITS.quarryMax} error={errors.quarry} />
        <ChoiceChips label="Grade" options={gradeOptions} value={form.grade} onChange={(v) => v && set('grade', v)} error={errors.grade} />
      </Section>

      <Section title="Block size" hint="Typical block size and weight, how many blocks, lead time.">
        <Text variant="label">Typical block size (cm){rule.dims === 'required' ? '' : ' — optional'}</Text>
        <View style={s.pair}>
          <Input placeholder="Length" accessibilityLabel="Length (cm)" keyboardType="number-pad" value={form.lengthCm} onChangeText={(v) => set('lengthCm', v)} maxLength={4} error={errors.lengthCm} containerStyle={s.half} />
          <Input placeholder="Width" accessibilityLabel="Width (cm)" keyboardType="number-pad" value={form.widthCm} onChangeText={(v) => set('widthCm', v)} maxLength={4} error={errors.widthCm} containerStyle={s.half} />
          <Input placeholder="Height" accessibilityLabel="Height (cm)" keyboardType="number-pad" value={form.heightCm} onChangeText={(v) => set('heightCm', v)} maxLength={4} error={errors.heightCm} containerStyle={s.half} />
        </View>
        {dims ? <Text variant="caption">Buyers see: {dims}</Text> : rule.dims === 'required' ? <Text variant="caption">Needed because the price is per m³.</Text> : null}
        <Input
          label="Average weight per block (tonnes)"
          optional={rule.weight !== 'required'}
          placeholder="e.g. 18"
          keyboardType="decimal-pad"
          value={form.avgWeightTonnes}
          onChangeText={(v) => set('avgWeightTonnes', v)}
          maxLength={6}
          error={errors.avgWeightTonnes}
          hint={rule.weight === 'required' ? 'Needed because the price is per tonne.' : undefined}
        />
        <View style={s.pair}>
          <Input label="Blocks available" keyboardType="number-pad" value={form.blocksAvailable} onChangeText={(v) => set('blocksAvailable', v)} maxLength={6} error={errors.blocksAvailable} containerStyle={s.half} />
          <Input label="Lead time (days)" optional placeholder="e.g. 30" keyboardType="number-pad" value={form.leadTimeDays} onChangeText={(v) => set('leadTimeDays', v)} maxLength={3} error={errors.leadTimeDays} containerStyle={s.half} />
        </View>
        <Input
          label="Description"
          optional
          multiline
          placeholder="Colour consistency, veining, known defects, packing, payment terms you accept…"
          value={form.description}
          onChangeText={(v) => set('description', v)}
          maxLength={BLOCK_LIMITS.descriptionMax}
          error={errors.description}
        />
      </Section>

      <Section title="Price & terms" hint="Leave the price empty for “price on request”.">
        {currencies.length > 1 ? (
          <ChoiceChips label="Currency" options={currencies.map((c) => ({ value: c, label: c }))} value={form.currency} onChange={(v) => v && set('currency', v)} error={errors.currency} />
        ) : (
          <Text variant="caption" color={errors.currency ? 'danger' : 'muted'}>
            {errors.currency ?? 'Priced in USD — StoneMarket quotes the buyer a landed PKR price.'}
          </Text>
        )}
        <Input label={`Price (${form.currency})`} optional placeholder="e.g. 320" keyboardType="number-pad" value={form.priceAmount} onChangeText={(v) => set('priceAmount', v)} maxLength={13} error={errors.priceAmount} hint={`Buyers see: ${formPriceText(form)}`} />
        <ChoiceChips label="Price basis" options={priceBasisOptions} value={form.priceBasis} onChange={(v) => v && set('priceBasis', v)} error={errors.priceBasis} />
        <ChoiceChips label="Terms" options={termsOptions} value={form.terms} onChange={(v) => v && set('terms', v)} error={errors.terms} />
        {rule.port !== 'hidden' ? <Input label="Loading port" placeholder={ex.port} value={form.port} onChangeText={(v) => set('port', v)} maxLength={BLOCK_LIMITS.portMax} error={errors.port} /> : null}
        <Input label="Minimum order (blocks)" keyboardType="number-pad" value={form.minOrderBlocks} onChangeText={(v) => set('minOrderBlocks', v)} maxLength={6} error={errors.minOrderBlocks} />
      </Section>

      <Section title="Video & photos" hint={`A video of the block face is required. Up to ${BLOCK_LIMITS.maxPhotos} photos.`} card={false}>
        <MediaEditor
          target="blocks"
          itemId={itemId}
          media={media}
          onChanged={() => item.refetch()}
          ensureItem={ensureItem}
          videoRequired
          videoHint={`A video of the block face. ${videoLimitText('blocks')}. You can submit while it is still processing.`}
          disabled={busy}
        />
      </Section>

      <Section title={BLOCKS_TERMS.title}>
        {BLOCKS_TERMS.points.map((p) => (
          <Text key={p} variant="caption">
            • {p}
          </Text>
        ))}
        <Text variant="caption" color="subtle">
          Version {BLOCKS_TERMS.version} · accepted v{String(accepted ?? BLOCKS_TERMS.version)} in your dashboard.
        </Text>
      </Section>
    </Screen>
  );
}

function BlocksFormLoader() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editId = typeof id === 'string' && id ? id : null;
  const query = useBlock(editId);
  if (!editId) return <Editor initial={null} />;
  if (query.data) return <Editor key={query.data.id} initial={query.data} />;
  return (
    <Screen header={<StackHeader title="Edit block lot" fallback={sellerRoutes.section('blocks')} />} padded={false}>
      <QueryView query={query} skeleton={<FormSkeleton />}>
        {() => null}
      </QueryView>
    </Screen>
  );
}

export function BlocksFormScreen() {
  return (
    <LineGate line="blocks">
      <BlocksFormLoader />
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
