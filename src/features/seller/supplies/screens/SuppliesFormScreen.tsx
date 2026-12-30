import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';

import { errorMessage } from '@/api';
import { MediaEditor, videoLimitText } from '@/features/media';
import { href } from '@/navigation/links';
import { makeStyles } from '@/theme';
import { Banner, Button, Chip, IconButton, Input, Screen, Select, Text, showToast } from '@/ui';
import { SUPPLIES_TERMS } from '@shared/seller-schema';
import { SUPPLY_LIMITS, supplyUnitWord } from '@shared/supplies-schema';

import { useSeller } from '../../hooks';
import { ChoiceChips, EDIT_LIVE_WARNING, FormSkeleton, LineGate, QueryView, Section, StackHeader, SwitchRow, useUnsavedGuard } from '../../kit';
import { sellerRoutes } from '../../routes';
import { useSaveSupply, useSupply, useSupplyAction } from '../api';
import {
  canAddSpec,
  canSubmit,
  categoryOptions,
  currencyFor,
  emptyForm,
  fieldRequired,
  formFromRow,
  formMoqText,
  formPriceText,
  madeInOptions,
  payloadOf,
  saveSendsToReview,
  showsField,
  specHints,
  stockOptions,
  submitBlocker,
  titleExample,
  unitOptions,
  validate,
  withCategory,
  type SavedUnit,
  type SupplyErrors,
  type SupplyForm,
} from '../model';
import type { SupplyRow } from '../types';

function Editor({ initial }: { initial: SupplyRow | null }) {
  const s = useStyles();
  const router = useRouter();
  const { profile } = useSeller();

  const [createdId, setCreatedId] = useState<string | null>(null);
  const itemId = initial?.id ?? createdId;
  const item = useSupply(itemId);
  const row = item.data ?? initial;
  const status = row?.status ?? null;
  const media = row?.media ?? [];
  /** Not a choice: the API sets it from the seller profile on every save. */
  const currency = profile ? currencyFor(profile) : row?.currency === 'USD' ? 'USD' : 'PKR';

  const [form, setForm] = useState<SupplyForm>(() => (initial ? formFromRow(initial) : emptyForm(profile)));
  const [saved, setSaved] = useState<SupplyForm>(form);
  /** The unit as last saved stays selectable under its own category. */
  const [savedUnit, setSavedUnit] = useState<SavedUnit | null>(() => (initial ? { category: initial.category, unit: initial.priceUnit } : null));
  /** The seller picked a unit — a category change keeps it while it is still offered. */
  const [unitTouched, setUnitTouched] = useState(!!initial);
  const [errors, setErrors] = useState<SupplyErrors>({});
  const [leaving, setLeaving] = useState(false);
  const saveM = useSaveSupply();
  const actionM = useSupplyAction();
  const [submitting, setSubmitting] = useState(false);
  const busy = saveM.isPending || submitting;

  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  useUnsavedGuard(dirty && !leaving);
  // Leave only after the guard has seen the saved state (it reads `dirty` from the last render).
  useEffect(() => {
    if (!leaving) return;
    if (router.canGoBack()) router.back();
    else router.replace(href(sellerRoutes.section('supplies')));
  }, [leaving, router]);

  const clear = (key: keyof SupplyForm) => {
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };
  const set = <K extends keyof SupplyForm>(key: K, value: SupplyForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    clear(key);
  };
  const setSpec = (index: number, field: 'key' | 'value', value: string) => {
    setForm((f) => ({ ...f, specs: f.specs.map((row, i) => (i === index ? { ...row, [field]: value } : row)) }));
    clear('specs');
  };
  const addSpec = (key = '') => setForm((f) => (canAddSpec(f) ? { ...f, specs: [...f.specs, { key, value: '' }] } : f));
  const removeSpec = (index: number) => {
    setForm((f) => ({ ...f, specs: f.specs.filter((_, i) => i !== index) }));
    clear('specs');
  };

  /** Validates and writes the form; null when the form has errors. Throws the API's error. */
  const persist = async (): Promise<SupplyRow | null> => {
    const problems = validate(form, currency);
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
    setSavedUnit({ category: snapshot.category, unit: snapshot.priceUnit });
    return out;
  };

  const save = async () => {
    try {
      const hadId = !!itemId;
      const out = await persist();
      if (!out) return;
      const message = !hadId ? 'Draft saved — now add the photos.' : out.status === 'pending_review' && saveSendsToReview(status) ? 'Saved — sent to StoneMarket for review.' : 'Saved.';
      showToast({ kind: 'success', message });
    } catch (e) {
      showToast({ kind: 'error', message: errorMessage(e) });
    }
  };

  const onSave = () => {
    if (status !== 'active') return void save();
    Alert.alert('Edit a live listing?', EDIT_LIVE_WARNING, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Save changes', onPress: () => void save() },
    ]);
  };

  const onSubmit = async () => {
    const blocker = itemId ? submitBlocker(media) : null;
    if (blocker) {
      showToast({ kind: 'error', message: blocker });
      return;
    }
    setSubmitting(true);
    try {
      let current = row;
      if (!itemId || dirty) {
        const out = await persist();
        if (!out) return;
        current = out;
        // A draft made by this very tap has no photo yet — the API would refuse it with the same words.
        if (!itemId) {
          showToast({ kind: 'info', message: 'Draft saved — add at least one photo, then submit.' });
          return;
        }
      }
      // A saved edit of a rejected listing is already back in review; the POST is for a draft / rejected row.
      if (current && canSubmit(current.status)) await actionM.mutateAsync({ id: current.id, op: 'submit' });
      showToast({ kind: 'success', message: 'Submitted — StoneMarket will review it shortly.' });
      setLeaving(true);
    } catch (e) {
      showToast({ kind: 'error', message: errorMessage(e) });
    } finally {
      setSubmitting(false);
    }
  };

  /** MediaEditor: a brand-new listing is saved as a draft first, so its media has somewhere to go. */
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

  const hints = specHints(form);
  const moqText = formMoqText(form);
  const accepted = profile?.lineTerms?.find((r) => r.line === 'SUPPLIES')?.version;
  const showSubmit = canSubmit(status);

  return (
    <Screen
      mode="form"
      header={<StackHeader title={itemId ? 'Edit supply listing' : 'List a supply product'} subtitle={row?.refNumber} fallback={sellerRoutes.section('supplies')} />}
      footer={
        <View style={s.footer}>
          <Button label={showSubmit ? 'Save draft' : 'Save changes'} variant={showSubmit ? 'secondary' : 'primary'} loading={saveM.isPending && !submitting} disabled={busy} onPress={onSave} style={s.footerButton} />
          {showSubmit ? <Button label="Submit for review" icon="send" loading={submitting} disabled={busy} onPress={() => void onSubmit()} style={s.footerButton} /> : null}
        </View>
      }
      contentStyle={s.content}
    >
      {status === 'rejected' ? (
        <Banner tone="danger" title="Not approved yet" message={`${row?.rejectionReason || 'StoneMarket asked for changes to this listing.'}\nFix it and save — any saved change sends the listing back to StoneMarket for review.`} />
      ) : null}
      {status === 'active' ? <Banner tone="warning" message={EDIT_LIVE_WARNING} /> : null}
      {status === 'pending_review' ? <Banner tone="info" message="StoneMarket is reviewing this listing. You can still correct it — it stays in the review queue." /> : null}
      {status === 'archived' || status === 'sold' ? <Banner tone="info" title="Archived" message="This listing is hidden from buyers. Restore it from the list to get a draft you can submit again." /> : null}

      <Section title="Product" hint="Category, brand and model — buyers of consumables search by brand.">
        <Select
          label="Category"
          title="Category"
          placeholder="Choose a category"
          value={form.category || null}
          options={categoryOptions}
          onChange={(v) => {
            setForm((f) => withCategory(f, v, { unitTouched, saved: savedUnit }));
            clear('category');
          }}
          error={errors.category}
        />
        <Input label="Title" placeholder={titleExample(form)} value={form.title} onChangeText={(v) => set('title', v)} maxLength={SUPPLY_LIMITS.titleMax} error={errors.title} />
        {showsField(form, 'brand') ? (
          <Input
            label="Brand"
            optional={!fieldRequired(form, 'brand')}
            placeholder="e.g. Tenax"
            value={form.brand}
            onChangeText={(v) => set('brand', v)}
            maxLength={SUPPLY_LIMITS.brandMax}
            error={errors.brand}
            hint="Buyers of consumables search by brand."
          />
        ) : null}
        {showsField(form, 'model') ? (
          <Input label="Model / SKU" optional={!fieldRequired(form, 'model')} value={form.model} onChangeText={(v) => set('model', v)} maxLength={SUPPLY_LIMITS.modelMax} error={errors.model} />
        ) : null}
        {showsField(form, 'madeIn') ? (
          <Select label="Made in" title="Made in" placeholder="Not specified" value={form.madeIn} options={madeInOptions} onChange={(v) => set('madeIn', v)} error={errors.madeIn} hint="Shown to buyers." />
        ) : null}
      </Section>

      <Section title="Details & specs" hint="Specs buyers compare and a short description." right={<Text variant="caption">{`${form.specs.length}/${SUPPLY_LIMITS.maxSpecs}`}</Text>}>
        {form.specs.map((spec, i) => (
          // Rows have no identity of their own — the position is the key.
          <View key={i} style={s.specRow}>
            <Input placeholder="e.g. Diameter" accessibilityLabel="Specification name" value={spec.key} onChangeText={(v) => setSpec(i, 'key', v)} maxLength={SUPPLY_LIMITS.specKeyMax} containerStyle={s.specKey} />
            <Input placeholder="e.g. 350 mm" accessibilityLabel="Specification value" value={spec.value} onChangeText={(v) => setSpec(i, 'value', v)} maxLength={SUPPLY_LIMITS.specValueMax} containerStyle={s.specValue} />
            <IconButton icon="close" accessibilityLabel={`Remove specification ${spec.key || i + 1}`} onPress={() => removeSpec(i)} />
          </View>
        ))}
        {errors.specs ? (
          <Text variant="caption" color="danger">
            {errors.specs}
          </Text>
        ) : null}
        {canAddSpec(form) ? (
          <>
            {hints.length ? (
              <View style={s.hints}>
                {hints.map((h) => (
                  <Chip key={h} label={`+ ${h}`} onPress={() => addSpec(h)} />
                ))}
              </View>
            ) : null}
            <Button label="Add a spec" icon="add" variant="secondary" size="sm" fullWidth={false} onPress={() => addSpec()} />
          </>
        ) : (
          <Text variant="caption">Up to {SUPPLY_LIMITS.maxSpecs} spec rows.</Text>
        )}
        <Input
          label="Description"
          optional
          multiline
          placeholder="What it is for, which stone or machine it suits, what's in the pack…"
          value={form.description}
          onChangeText={(v) => set('description', v)}
          maxLength={SUPPLY_LIMITS.descriptionMax}
          error={errors.description}
        />
      </Section>

      <Section title="Price & stock" hint="Price per unit, minimum order, stock and city.">
        <SwitchRow
          label="Price on inquiry"
          description="Buyers ask StoneMarket for the price."
          value={form.priceOnRequest}
          onChange={(v) => {
            set('priceOnRequest', v);
            clear('priceAmount');
          }}
        />
        {!form.priceOnRequest ? (
          <Input label={`Price (${currency})`} keyboardType="number-pad" value={form.priceAmount} onChangeText={(v) => set('priceAmount', v)} maxLength={13} error={errors.priceAmount} hint={`Buyers see: ${formPriceText(form, currency)}`} />
        ) : null}
        <ChoiceChips
          label="Sold"
          options={unitOptions(form, savedUnit)}
          value={form.priceUnit}
          onChange={(v) => {
            if (!v) return;
            setUnitTouched(true);
            set('priceUnit', v);
          }}
          error={errors.priceUnit}
        />
        <Input
          label={`Minimum order (${supplyUnitWord(form.priceUnit, 2)})`}
          optional
          placeholder="Leave empty for none"
          keyboardType="number-pad"
          value={form.moq}
          onChangeText={(v) => set('moq', v)}
          maxLength={9}
          error={errors.moq}
          hint={moqText ? `Buyers see: ${moqText}` : undefined}
        />
        <ChoiceChips label="Stock" options={stockOptions} value={form.stockStatus} onChange={(v) => v && set('stockStatus', v)} error={errors.stockStatus} />
        <Input label="City" placeholder="e.g. Karachi (SITE)" value={form.city} onChangeText={(v) => set('city', v)} maxLength={SUPPLY_LIMITS.cityMax} error={errors.city} />
        <Text variant="caption">Prices are in {currency} — set from your seller profile. Buyers ask through StoneMarket; your contact details are never shown.</Text>
      </Section>

      <Section title="Photos & video" hint={`At least ${SUPPLY_LIMITS.minPhotos} photo is required (up to ${SUPPLY_LIMITS.maxPhotos}); a video is optional.`} card={false}>
        <MediaEditor
          target="supplies"
          itemId={itemId}
          media={media}
          onChanged={() => item.refetch()}
          ensureItem={ensureItem}
          photosHint="The first photo is the cover."
          videoHint={`Optional. ${videoLimitText('supplies')}. It appears to buyers once it has processed.`}
          disabled={busy}
        />
      </Section>

      <Section title={SUPPLIES_TERMS.title}>
        {SUPPLIES_TERMS.points.map((p) => (
          <Text key={p} variant="caption">
            • {p}
          </Text>
        ))}
        <Text variant="caption" color="subtle">
          Version {SUPPLIES_TERMS.version} · accepted v{String(accepted ?? SUPPLIES_TERMS.version)} in your dashboard.
        </Text>
      </Section>
    </Screen>
  );
}

function SuppliesFormLoader() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editId = typeof id === 'string' && id ? id : null;
  const query = useSupply(editId);
  if (!editId) return <Editor initial={null} />;
  if (query.data) return <Editor key={query.data.id} initial={query.data} />;
  return (
    <Screen header={<StackHeader title="Edit supply listing" fallback={sellerRoutes.section('supplies')} />} padded={false}>
      <QueryView query={query} skeleton={<FormSkeleton />}>
        {() => null}
      </QueryView>
    </Screen>
  );
}

/** Supplies form (create + edit `?id=`) — web: `/dashboard/supplies/new`. */
export function SuppliesFormScreen() {
  return (
    <LineGate line="supplies">
      <SuppliesFormLoader />
    </LineGate>
  );
}

const useStyles = makeStyles((t) => ({
  content: { gap: t.spacing.xl, paddingTop: t.spacing.md },
  specRow: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.sm },
  specKey: { flex: 2 },
  specValue: { flex: 3 },
  hints: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  footer: { flexDirection: 'row', gap: t.spacing.md },
  footerButton: { flex: 1 },
}));
