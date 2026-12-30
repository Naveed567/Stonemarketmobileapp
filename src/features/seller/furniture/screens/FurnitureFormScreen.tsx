import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';

import { errorMessage } from '@/api';
import { MediaEditor } from '@/features/media';
import { haptic } from '@/lib/haptics';
import { href } from '@/navigation/links';
import { makeStyles } from '@/theme';
import { Banner, Button, Input, Screen, Select, showToast } from '@/ui';
import {
  FURNITURE_CATEGORIES,
  FURNITURE_CATEGORY_LABELS,
  FURNITURE_FINISHES,
  FURNITURE_FINISH_LABELS,
  FURNITURE_LIMITS,
  FURNITURE_ORIGIN_LABELS,
  FURNITURE_ORIGIN_TYPES,
  FURNITURE_PRICE_TYPES,
  furniturePriceLabel,
} from '@shared/furniture-schema';

import { useSeller } from '../../hooks';
import { CheckRow, ChoiceChips, EDIT_LIVE_WARNING, FormSkeleton, LineGate, QueryView, Section, StackHeader, listingStatusMeta, useUnsavedGuard } from '../../kit';
import { sellerRoutes } from '../../routes';
import { useFurnitureAction, useFurnitureItem, useSaveFurniture } from '../api';
import {
  FURNITURE_CITY_MAX,
  FURNITURE_PRICE_TYPE_LABELS,
  canSubmit,
  emptyForm,
  firstError,
  formFromRow,
  payloadOf,
  sameForm,
  saveSendsToReview,
  validate,
  type FurnitureErrors,
  type FurnitureForm,
} from '../model';
import type { FurnitureBase, FurnitureRow } from '../types';

const CATEGORY_OPTIONS = FURNITURE_CATEGORIES.map((c) => ({ value: c, label: FURNITURE_CATEGORY_LABELS[c] }));
const FINISH_OPTIONS = FURNITURE_FINISHES.map((f) => ({ value: f, label: FURNITURE_FINISH_LABELS[f] }));
const ORIGIN_OPTIONS = FURNITURE_ORIGIN_TYPES.map((o) => ({ value: o, label: FURNITURE_ORIGIN_LABELS[o] }));
const PRICE_OPTIONS = FURNITURE_PRICE_TYPES.map((p) => ({ value: p, label: FURNITURE_PRICE_TYPE_LABELS[p] }));

/** New piece, or edit with `?id=` (web: `/dashboard/furniture/new`). */
export function FurnitureFormScreen() {
  return (
    <LineGate line="furniture">
      <Loader />
    </LineGate>
  );
}

function Loader() {
  const params = useLocalSearchParams<{ id?: string }>();
  const editId = typeof params.id === 'string' && params.id ? params.id : null;
  const item = useFurnitureItem(editId);
  if (!editId) return <FormBody key="new" initial={null} />;
  if (item.data) return <FormBody key={item.data.id} initial={item.data} />;
  return (
    <Screen mode="fixed" header={<StackHeader title="Edit piece" fallback={sellerRoutes.section('furniture')} />}>
      <QueryView query={item} skeleton={<FormSkeleton />}>
        {() => null}
      </QueryView>
    </Screen>
  );
}

function FormBody({ initial }: { initial: FurnitureRow | null }) {
  const s = useStyles();
  const router = useRouter();
  const { profile } = useSeller();
  const [itemId, setItemId] = useState<string | null>(initial?.id ?? null);
  const [form, setForm] = useState<FurnitureForm>(() => (initial ? formFromRow(initial) : emptyForm(profile)));
  const [saved, setSaved] = useState<FurnitureForm>(form);
  const [errors, setErrors] = useState<FurnitureErrors>({});
  const [busy, setBusy] = useState<'save' | 'submit' | null>(null);
  const [leaving, setLeaving] = useState(false);

  const item = useFurnitureItem(itemId);
  const save = useSaveFurniture();
  const action = useFurnitureAction();
  const row = item.data ?? initial;
  const status = row?.status ?? 'draft';
  const media = row?.media ?? [];
  const dirty = !sameForm(form, saved);
  useUnsavedGuard(dirty && !leaving);

  // Leave only after the render that switched the guard off.
  useEffect(() => {
    if (!leaving) return;
    if (router.canGoBack()) router.back();
    else router.replace(href(sellerRoutes.section('furniture')));
  }, [leaving, router]);

  const set = <K extends keyof FurnitureForm>(key: K, value: FurnitureForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  /** Validates, then creates the draft or saves the changes. Null = not saved (the reason was shown). */
  const persist = async (): Promise<FurnitureBase | null> => {
    const problems = validate(form);
    setErrors(problems);
    const first = firstError(problems);
    if (first) {
      haptic('warning');
      showToast({ kind: 'error', message: first });
      return null;
    }
    const snapshot = form;
    try {
      const result = await save.mutateAsync({ id: itemId, body: payloadOf(snapshot) });
      setItemId(result.id);
      setSaved(snapshot);
      return result;
    } catch (e) {
      showToast({ kind: 'error', message: errorMessage(e, 'Could not save.') });
      return null;
    }
  };

  const doSave = async () => {
    const before = status;
    const isNew = !itemId;
    setBusy('save');
    const result = await persist();
    setBusy(null);
    if (!result) return;
    haptic('success');
    showToast({
      kind: 'success',
      message: isNew ? 'Draft saved — now add the video below.' : saveSendsToReview(before) && result.status === 'pending_review' ? 'Saved — sent back to StoneMarket for review.' : 'Saved.',
    });
  };

  const onSave = () => {
    if (status !== 'active') return void doSave();
    Alert.alert('Save changes?', EDIT_LIVE_WARNING, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Save and send for review', onPress: () => void doSave() },
    ]);
  };

  const onSubmit = async () => {
    setBusy('submit');
    try {
      let id = itemId;
      let current: string = status;
      if (!id || dirty) {
        const result = await persist();
        if (!result) return;
        id = result.id;
        current = result.status;
      } else {
        const problems = validate(form);
        setErrors(problems);
        const first = firstError(problems);
        if (first) return showToast({ kind: 'error', message: first });
      }
      // Saving a rejected piece already puts it back in review — a second "submit" would be refused ("already pending_review").
      if (canSubmit(current)) await action.mutateAsync({ id, op: 'submit' });
      haptic('success');
      showToast({ kind: 'success', message: 'Submitted — StoneMarket will review it shortly.' });
      setLeaving(true);
    } catch (e) {
      // The API's own words, e.g. "Add a video of the piece before submitting".
      showToast({ kind: 'error', message: errorMessage(e, 'Could not submit.') });
    } finally {
      setBusy(null);
    }
  };

  const onRequest = form.priceType === 'on_request';
  const preview = furniturePriceLabel({ priceType: form.priceType, priceAmount: payloadOf(form).priceAmount });

  return (
    <Screen
      mode="form"
      header={
        <StackHeader
          title={itemId ? 'Edit piece' : 'List a furniture or decor piece'}
          subtitle={row ? [row.refNumber, listingStatusMeta(status).label].filter(Boolean).join(' · ') : 'Furniture & decor'}
          fallback={sellerRoutes.section('furniture')}
        />
      }
      footer={
        <View style={s.footer}>
          <Button label={itemId && status !== 'draft' ? 'Save changes' : 'Save draft'} variant="secondary" loading={busy === 'save'} disabled={busy !== null} onPress={onSave} style={s.footerButton} />
          {canSubmit(status) ? <Button label="Submit for review" icon="send-outline" loading={busy === 'submit'} disabled={busy !== null} onPress={() => void onSubmit()} style={s.footerButton} /> : null}
        </View>
      }
      contentStyle={s.content}
    >
      {status === 'rejected' ? (
        <Banner tone="danger" title="Rejected by StoneMarket" message={`${row?.rejectionReason ? `Reason: ${row.rejectionReason}. ` : ''}Fix it and save — a saved change goes back for review.`} />
      ) : null}
      {status === 'active' ? <Banner tone="warning" message={EDIT_LIVE_WARNING} /> : null}
      {status === 'pending_review' || status === 'approved_pending_encode' ? (
        <Banner tone="info" message={status === 'pending_review' ? 'StoneMarket is reviewing this piece. You can still correct the details.' : 'Approved — it goes live as soon as the video has finished processing.'} />
      ) : null}
      {status === 'sold' || status === 'archived' ? <Banner tone="info" message={`This piece is ${status}. Restore it from the list to submit it again.`} /> : null}

      <Section title="The piece">
        <Input label="Title" value={form.title} onChangeText={(v) => set('title', v)} error={errors.title} maxLength={FURNITURE_LIMITS.titleMax} placeholder="e.g. Onyx centre table, 4 ft round" />
        <Select label="Category" title="Category" value={form.category} options={CATEGORY_OPTIONS} onChange={(v) => set('category', v)} error={errors.category} />
        <Input label="Stone used" value={form.stoneUsed} onChangeText={(v) => set('stoneUsed', v)} error={errors.stoneUsed} maxLength={FURNITURE_LIMITS.stoneUsedMax} placeholder="e.g. Ziarat White marble" />
        <ChoiceChips label="Finish" optional clearable options={FINISH_OPTIONS} value={form.finish || null} onChange={(v) => set('finish', v ?? '')} />
        <Input label="Colour" optional value={form.colour} onChangeText={(v) => set('colour', v)} error={errors.colour} maxLength={FURNITURE_LIMITS.colourMax} placeholder="e.g. Green with white veins" />
        <ChoiceChips
          label="Origin"
          options={ORIGIN_OPTIONS}
          value={form.originType}
          onChange={(v) => v && set('originType', v)}
          hint={form.originType === 'imported' ? 'Buyers see “Imported” only — the country is never shown.' : undefined}
        />
        <Input label="City" value={form.city} onChangeText={(v) => set('city', v)} error={errors.city} maxLength={FURNITURE_CITY_MAX} placeholder="e.g. Rawalpindi (Westridge)" />
        <View style={s.dims}>
          <Input label="Length (cm)" value={form.lengthCm} onChangeText={(v) => set('lengthCm', v)} error={errors.lengthCm} keyboardType="number-pad" placeholder="L" containerStyle={s.dim} />
          <Input label="Width (cm)" value={form.widthCm} onChangeText={(v) => set('widthCm', v)} error={errors.widthCm} keyboardType="number-pad" placeholder="W" containerStyle={s.dim} />
          <Input label="Height (cm)" value={form.heightCm} onChangeText={(v) => set('heightCm', v)} error={errors.heightCm} keyboardType="number-pad" placeholder="H" containerStyle={s.dim} />
        </View>
        <Input label="Weight (kg)" optional value={form.weightKg} onChangeText={(v) => set('weightKg', v)} error={errors.weightKg} keyboardType="number-pad" />
        <Input
          label="Description"
          optional
          multiline
          value={form.description}
          onChangeText={(v) => set('description', v)}
          error={errors.description}
          maxLength={FURNITURE_LIMITS.descriptionMax}
          placeholder="Base, edge profile, what's included, care notes, delivery from your workshop…"
        />
      </Section>

      <Section title="Price & availability">
        <ChoiceChips label="Price" options={PRICE_OPTIONS} value={form.priceType} onChange={(v) => v && set('priceType', v)} />
        {!onRequest ? (
          <Input label="Rs per piece" value={form.priceAmount} onChangeText={(v) => set('priceAmount', v)} error={errors.priceAmount} keyboardType="number-pad" hint={`Buyers see: ${preview}`} />
        ) : null}
        <Input label="Pieces in stock" value={form.quantity} onChangeText={(v) => set('quantity', v)} error={errors.quantity} keyboardType="number-pad" />
        <CheckRow label="Made to order — I can make more of these" checked={form.madeToOrder} onChange={(v) => set('madeToOrder', v)} />
        {form.madeToOrder ? (
          <Input label="Lead time (days)" value={form.leadTimeDays} onChangeText={(v) => set('leadTimeDays', v)} error={errors.leadTimeDays} keyboardType="number-pad" placeholder="e.g. 21" />
        ) : null}
        <CheckRow label="This is a sample / showpiece" description="Buyers order the same design made for them." checked={form.isSample} onChange={(v) => set('isSample', v)} />
      </Section>

      <Section title="Video & photos" hint={`A video of the piece is required to submit. Up to ${FURNITURE_LIMITS.maxPhotos} photos.`}>
        <MediaEditor
          target="furniture"
          itemId={itemId}
          media={media}
          onChanged={() => item.refetch()}
          ensureItem={async () => (await persist())?.id ?? null}
          videoRequired
        />
      </Section>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  content: { gap: t.spacing.xl, paddingTop: t.spacing.sm },
  footer: { flexDirection: 'row', gap: t.spacing.md },
  footerButton: { flex: 1 },
  dims: { flexDirection: 'row', gap: t.spacing.sm },
  dim: { flex: 1 },
}));
