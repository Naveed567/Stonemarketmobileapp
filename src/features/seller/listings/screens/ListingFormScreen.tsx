import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, View } from 'react-native';

import { errorMessage } from '@/api';
import { formatListingPrice } from '@/features/listings/format';
import { MediaEditor, hasUsableVideo } from '@/features/media';
import { haptic } from '@/lib/haptics';
import { href } from '@/navigation/links';
import { makeStyles } from '@/theme';
import { Banner, Button, Input, Screen, Select, showToast } from '@/ui';
import {
  ALL_APPLICATION_LABELS,
  ALL_PRICE_UNIT_LABELS,
  BAG_WEIGHTS_KG,
  BAG_WEIGHT_MAX_KG,
  CHIP_SURFACES,
  CHIP_SURFACE_LABELS,
  FIELD_LIMITS,
  IMPORT_COUNTRIES,
  MEDIA_LIMITS,
  ORIGIN_TYPES,
  PRICE_TYPES,
  PRODUCT_TYPE_LABELS,
  QUARRY_REGIONS,
  SIZE_RANGES_MM,
  STONE_CATEGORIES,
  STONE_CATEGORY_LABELS,
  STONE_FINISHES,
  productTypeChoices,
  productTypeOf,
} from '@shared/listing-schema';
import { LISTING_STEP_HINTS, LISTING_STEP_LABELS } from '@shared/listing-schema/listing-steps';
import { STONE_COLOURS, STONE_COLOUR_LABELS, type StoneColour } from '@shared/stone-schema';

import { useSeller } from '../../hooks';
import { ChoiceChips, EDIT_LIVE_WARNING, FormSkeleton, LineGate, MultiChips, QueryView, Section, StackHeader, labelize, listingStatusMeta, useUnsavedGuard } from '../../kit';
import { sellerRoutes } from '../../routes';
import { fetchColourOf, useListingAction, useMyListing, useSaveListing } from '../api';
import {
  PRICE_TYPE_LABELS,
  brandVisible,
  canSubmit,
  emptyForm,
  firstProblem,
  formFromRow,
  isLoose,
  payloadOf,
  pricePreviewOf,
  rulesOf,
  sameForm,
  saveSendsToReview,
  stepsWithErrors,
  usesFor,
  validate,
  withApplications,
  withCategory,
  withColour,
  withHubColour,
  withPriceUnit,
  withProductType,
  withStoneName,
  type BagChoice,
  type ListingErrors,
  type ListingField,
  type ListingForm,
} from '../model';
import type { SellerListing, SellerListingBase } from '../types';

const CATEGORY_OPTIONS = STONE_CATEGORIES.map((c) => ({ value: c, label: STONE_CATEGORY_LABELS[c] }));
const COLOUR_OPTIONS = STONE_COLOURS.map((c) => ({ value: c, label: STONE_COLOUR_LABELS[c] }));
const VEINING_OPTIONS: { value: StoneColour | ''; label: string }[] = [{ value: '', label: 'None' }, ...COLOUR_OPTIONS];
const FINISH_OPTIONS = STONE_FINISHES.map((f) => ({ value: f, label: labelize(f) }));
const SURFACE_OPTIONS = CHIP_SURFACES.map((v) => ({ value: v, label: CHIP_SURFACE_LABELS[v] }));
const ORIGIN_OPTIONS = ORIGIN_TYPES.map((o) => ({ value: o, label: o === 'local' ? 'Local' : 'Imported' }));
const COUNTRY_OPTIONS = IMPORT_COUNTRIES.map((c) => ({ value: c, label: c }));
const REGION_OPTIONS = QUARRY_REGIONS.map((c) => ({ value: c, label: c }));
const SIZE_OPTIONS = SIZE_RANGES_MM.map((r) => ({ value: r, label: `${r} mm` }));
const PRICE_OPTIONS = PRICE_TYPES.map((p) => ({ value: p, label: PRICE_TYPE_LABELS[p] }));
const BAG_OPTIONS: { value: BagChoice; label: string }[] = [...BAG_WEIGHTS_KG.map((kg) => ({ value: String(kg) as BagChoice, label: `${kg} kg` })), { value: 'other', label: 'Other' }];

/** How long the seller must stop typing the stone name before its hub colour is asked for (the web form waits the same). */
const COLOUR_LOOKUP_MS = 500;

/** New stone listing (`/dashboard/listings/new`) or edit (`/dashboard/listings/:id/edit`) — the web's product-type-first form. */
export function ListingFormScreen() {
  return (
    <LineGate line="stone">
      <Loader />
    </LineGate>
  );
}

function Loader() {
  const params = useLocalSearchParams<{ id?: string }>();
  const editId = typeof params.id === 'string' && params.id ? params.id : null;
  const item = useMyListing(editId);
  if (!editId) return <FormBody key="new" initial={null} />;
  if (item.data) return <FormBody key={item.data.id} initial={item.data} />;
  return (
    <Screen mode="fixed" header={<StackHeader title="Edit listing" fallback={sellerRoutes.listings} />}>
      <QueryView query={item} skeleton={<FormSkeleton />}>
        {() => null}
      </QueryView>
    </Screen>
  );
}

function FormBody({ initial }: { initial: SellerListing | null }) {
  const s = useStyles();
  const router = useRouter();
  const { profile } = useSeller();
  const [itemId, setItemId] = useState<string | null>(initial?.id ?? null);
  const [form, setForm] = useState<ListingForm>(() => (initial ? formFromRow(initial) : emptyForm(profile)));
  const [saved, setSaved] = useState<ListingForm>(form);
  const [errors, setErrors] = useState<ListingErrors>({});
  const [busy, setBusy] = useState<'save' | 'submit' | null>(null);
  const [leaving, setLeaving] = useState(false);
  // The status the first save answered with — until the item query has loaded the new draft.
  const [savedStatus, setSavedStatus] = useState<SellerListingBase['status'] | null>(null);

  const item = useMyListing(itemId);
  const save = useSaveListing();
  const action = useListingAction();
  const row = item.data ?? initial;
  const status = row?.status ?? savedStatus ?? 'draft';
  const media = row?.media ?? [];
  const dirty = !sameForm(form, saved);
  useUnsavedGuard(dirty && !leaving);

  // Leave only after the render that switched the guard off.
  useEffect(() => {
    if (!leaving) return;
    if (router.canGoBack()) router.back();
    else router.replace(href(sellerRoutes.listings));
  }, [leaving, router]);

  // The stone hub's colour is asked for once the seller stops typing the name.
  const lookup = useRef<{ timer: ReturnType<typeof setTimeout> | null; abort: AbortController | null }>({ timer: null, abort: null });
  useEffect(() => {
    const pending = lookup.current;
    return () => {
      if (pending.timer) clearTimeout(pending.timer);
      pending.abort?.abort();
    };
  }, []);

  const clearError = (...keys: ListingField[]) => {
    if (keys.some((k) => errors[k])) setErrors((e) => ({ ...e, ...Object.fromEntries(keys.map((k) => [k, undefined])) }));
  };
  const set = <K extends Exclude<keyof ListingForm, 'touched'>>(key: K, value: ListingForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    clearError(key === 'bagChoice' || key === 'bagOther' ? 'bagWeightKg' : (key as ListingField));
  };

  const onStoneName = (name: string) => {
    setForm((f) => withStoneName(f, name));
    clearError('stoneName', 'baseColour');
    const pending = lookup.current;
    if (pending.timer) clearTimeout(pending.timer);
    pending.abort?.abort();
    pending.timer = null;
    pending.abort = null;
    const clean = name.trim();
    if (form.touched.colour || clean.length < 3) return;
    const abort = new AbortController();
    pending.abort = abort;
    pending.timer = setTimeout(() => {
      void fetchColourOf(clean, abort.signal).then((colour) => setForm((f) => withHubColour(f, clean, colour)));
    }, COLOUR_LOOKUP_MS);
  };

  /** Validates, then creates the draft or saves the changes. Null = not saved (the reason was shown). */
  const persist = async (): Promise<SellerListingBase | null> => {
    const problems = validate(form);
    setErrors(problems);
    const first = firstProblem(problems);
    if (first) {
      haptic('warning');
      showToast({ kind: 'error', message: `${LISTING_STEP_LABELS[first.step]}: ${first.message}` });
      return null;
    }
    const snapshot = form;
    try {
      const result = await save.mutateAsync({ id: itemId, body: payloadOf(snapshot) });
      setItemId(result.id);
      setSavedStatus(result.status);
      setSaved(snapshot);
      return result;
    } catch (e) {
      showToast({ kind: 'error', message: errorMessage(e, 'Could not save the listing.') });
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
      message: isNew ? 'Draft saved. Now add your video.' : saveSendsToReview(before) && result.status === 'pending_review' ? 'Saved — sent back to StoneMarket for review.' : 'Changes saved.',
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
      if (!id || dirty) {
        const result = await persist();
        if (!result) return;
        id = result.id;
      } else {
        const problems = validate(form);
        setErrors(problems);
        const first = firstProblem(problems);
        if (first) return showToast({ kind: 'error', message: `${LISTING_STEP_LABELS[first.step]}: ${first.message}` });
      }
      if (media.some((m) => m.type === 'video') && !hasUsableVideo(media)) return showToast({ kind: 'error', message: 'The video failed to process — remove it and upload it again before submitting.' });
      // The API takes a submit on a draft, a rejected row and one the save just moved to review — and checks the video ("Add at least one video before submitting for review").
      await action.mutateAsync({ id, op: 'submit' });
      haptic('success');
      showToast({ kind: 'success', message: 'Submitted for review. We usually approve within a day.' });
      setLeaving(true);
    } catch (e) {
      showToast({ kind: 'error', message: errorMessage(e, 'Could not submit the listing.') });
    } finally {
      setBusy(null);
    }
  };

  const rules = rulesOf(form);
  const type = form.productType || null;
  const loose = isLoose(form);
  const onRequest = form.priceType === 'on_request';
  const problemSteps = stepsWithErrors(errors);
  const typeOptions = productTypeChoices(initial ? productTypeOf(initial) : null).map((t) => ({ value: t, label: PRODUCT_TYPE_LABELS[t] }));
  const countryPick = IMPORT_COUNTRIES.find((c) => c === form.originCountry.trim()) ?? null;
  const regionPick = QUARRY_REGIONS.find((c) => c === form.originCity.trim()) ?? null;

  return (
    <Screen
      mode="form"
      header={
        <StackHeader
          title={itemId ? 'Edit listing' : 'New listing'}
          subtitle={row ? [row.refNumber, listingStatusMeta(status).label].filter(Boolean).join(' · ') : 'Stone'}
          fallback={sellerRoutes.listings}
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
        <Banner tone="danger" title="Rejected by StoneMarket" message={`${row?.rejectionReason ? `Reason: ${row.rejectionReason} ` : ''}Fix it and save — a saved change goes back for review.`} />
      ) : null}
      {status === 'active' ? <Banner tone="warning" message={EDIT_LIVE_WARNING} /> : null}
      {status === 'pending_review' || status === 'approved_pending_encode' ? (
        <Banner tone="info" message={status === 'pending_review' ? 'StoneMarket is reviewing this listing. You can still correct the details.' : 'Approved — it goes live as soon as the video has finished processing.'} />
      ) : null}
      {status === 'sold' || status === 'archived' ? <Banner tone="info" message={`This listing is ${status}. Restore it from the list to submit it again.`} /> : null}
      {problemSteps.length > 0 ? <Banner tone="danger" message={`Some details need attention: ${problemSteps.map((p) => LISTING_STEP_LABELS[p]).join(', ')}.`} /> : null}

      <Section title={LISTING_STEP_LABELS.product} hint={LISTING_STEP_HINTS.product}>
        <ChoiceChips
          label="What are you selling?"
          options={typeOptions}
          value={type}
          error={errors.productType}
          onChange={(t) => {
            if (!t) return;
            setForm((f) => withProductType(f, t));
            setErrors({});
          }}
        />
        {rules ? (
          <>
            <Select
              label="Stone type"
              title="Stone type"
              value={form.stoneCategory || null}
              options={CATEGORY_OPTIONS}
              error={errors.stoneCategory}
              onChange={(c) => {
                setForm((f) => withCategory(f, c));
                clearError('stoneCategory');
              }}
            />
            <Input
              label="Stone name"
              optional={rules.stoneName === 'optional'}
              value={form.stoneName}
              onChangeText={onStoneName}
              error={errors.stoneName}
              maxLength={FIELD_LIMITS.stoneName}
              placeholder="Ziarat White, Black Galaxy…"
              autoCapitalize="words"
            />
            {brandVisible(form) ? (
              <Input label="Brand" optional value={form.brand} onChangeText={(v) => set('brand', v)} error={errors.brand} maxLength={FIELD_LIMITS.brand} placeholder="Master, Stile, Time…" autoCapitalize="words" />
            ) : null}
            <Select
              label={rules.colour === 'optional' ? 'Colour (optional)' : 'Colour'}
              title="Colour"
              value={form.baseColour || null}
              options={COLOUR_OPTIONS}
              error={errors.baseColour}
              hint="Auto-filled from the stone name"
              searchable={false}
              onChange={(c) => {
                setForm((f) => withColour(f, c));
                clearError('baseColour');
              }}
            />
            <Select label="Veining (optional)" title="Veining" placeholder="None" value={form.secondaryColour} options={VEINING_OPTIONS} searchable={false} onChange={(c) => set('secondaryColour', c)} />
          </>
        ) : null}
      </Section>

      {rules && type ? (
        <>
          <Section title={LISTING_STEP_LABELS.details} hint={LISTING_STEP_HINTS.details}>
            <Input
              label="Listing title"
              value={form.title}
              onChangeText={(v) => set('title', v)}
              error={errors.title}
              maxLength={FIELD_LIMITS.title}
              placeholder={loose ? `e.g. White marble ${PRODUCT_TYPE_LABELS[type].toLowerCase()} — fresh stock` : 'e.g. Ziarat White slabs — fresh lot'}
            />
            <Input
              label="Description"
              optional
              multiline
              value={form.description}
              onChangeText={(v) => set('description', v)}
              error={errors.description}
              maxLength={FIELD_LIMITS.description}
              placeholder="Tell buyers about this stone — colour and veining, where it's from, what it's best used for, and what makes this lot special."
              hint="50–80 words is ideal — it shows on the listing page and helps buyers find it on Google."
            />
            {rules.finish ? <ChoiceChips label="Finish" options={FINISH_OPTIONS} value={form.finish || null} error={errors.finish} onChange={(v) => v && set('finish', v)} /> : null}
            {rules.surface ? <ChoiceChips label="Surface" options={SURFACE_OPTIONS} value={form.surface || null} error={errors.surface} onChange={(v) => v && set('surface', v)} /> : null}
            {!loose ? (
              <>
                <ChoiceChips
                  label="Origin"
                  options={ORIGIN_OPTIONS}
                  value={form.originType}
                  onChange={(v) => v && set('originType', v)}
                  hint={form.originType === 'imported' ? 'Buyers see “Imported” — the country shows only when you give it.' : undefined}
                />
                {form.originType === 'imported' ? (
                  <>
                    <Input label="Country" optional value={form.originCountry} onChangeText={(v) => set('originCountry', v)} error={errors.originCountry} maxLength={FIELD_LIMITS.originCity} placeholder="e.g. Turkey" autoCapitalize="words" />
                    <ChoiceChips options={COUNTRY_OPTIONS} value={countryPick} clearable onChange={(v) => set('originCountry', v ?? '')} />
                  </>
                ) : (
                  <>
                    <Input label="Quarry region" optional value={form.originCity} onChangeText={(v) => set('originCity', v)} error={errors.originCity} maxLength={FIELD_LIMITS.originCity} placeholder="e.g. Ziarat" autoCapitalize="words" />
                    <ChoiceChips options={REGION_OPTIONS} value={regionPick} clearable onChange={(v) => set('originCity', v ?? '')} />
                  </>
                )}
              </>
            ) : null}
            {rules.uses !== 'none' ? (
              <MultiChips
                label={rules.uses === 'chips' ? 'Used for' : 'Suitable for'}
                optional={rules.uses === 'chips'}
                hint={rules.uses === 'chips' ? undefined : 'Pre-selected for you — tap to change.'}
                options={usesFor(type).map((a) => ({ value: a, label: ALL_APPLICATION_LABELS[a as keyof typeof ALL_APPLICATION_LABELS] ?? labelize(a) }))}
                value={form.applications}
                onChange={(v) => setForm((f) => withApplications(f, v))}
              />
            ) : null}
            {rules.sizeRanges ? (
              <MultiChips label="Size range (mm)" hint="Choose all you have." options={SIZE_OPTIONS} value={form.sizeRangesMm} error={errors.sizeRangesMm} onChange={(v) => set('sizeRangesMm', v)} />
            ) : null}
            {rules.thickness ? (
              <Input label="Thickness (mm)" optional value={form.thicknessMm} onChangeText={(v) => set('thicknessMm', v)} error={errors.thicknessMm} keyboardType="number-pad" placeholder="e.g. 18" />
            ) : null}
            {rules.size ? (
              <Input label="Size" optional value={form.sizeDescription} onChangeText={(v) => set('sizeDescription', v)} error={errors.sizeDescription} maxLength={FIELD_LIMITS.sizeDescription} placeholder="e.g. 8×4 ft slabs" />
            ) : null}
          </Section>

          <Section title={LISTING_STEP_LABELS.price} hint={LISTING_STEP_HINTS.price}>
            <ChoiceChips
              label="Pricing"
              options={PRICE_OPTIONS}
              value={form.priceType}
              onChange={(v) => v && set('priceType', v)}
              hint={onRequest ? 'Buyers will see “Price on request” and can ask through an inquiry. Listings with a visible price rank higher in the feed.' : undefined}
            />
            {!onRequest ? (
              <>
                <Input
                  label="Amount (Rs)"
                  value={form.priceAmount}
                  onChangeText={(v) => set('priceAmount', v)}
                  error={errors.priceAmount}
                  keyboardType="number-pad"
                  placeholder="e.g. 450"
                  hint={`Buyers see: ${formatListingPrice(pricePreviewOf(form))}`}
                />
                <ChoiceChips
                  label="Unit"
                  options={rules.units.map((u) => ({ value: u, label: ALL_PRICE_UNIT_LABELS[u] }))}
                  value={rules.units.includes(form.priceUnit) ? form.priceUnit : null}
                  error={errors.priceUnit}
                  onChange={(u) => {
                    if (!u) return;
                    setForm((f) => withPriceUnit(f, u));
                    clearError('priceUnit', 'bagWeightKg');
                  }}
                />
                {form.priceUnit === 'per_bag' ? (
                  <>
                    <ChoiceChips label="Bag weight" options={BAG_OPTIONS} value={form.bagChoice} error={form.bagChoice === 'other' ? undefined : errors.bagWeightKg} onChange={(v) => v && set('bagChoice', v)} />
                    {form.bagChoice === 'other' ? (
                      <Input
                        accessibilityLabel="Bag weight in kg"
                        value={form.bagOther}
                        onChangeText={(v) => set('bagOther', v)}
                        error={errors.bagWeightKg}
                        keyboardType="number-pad"
                        placeholder="Bag weight in kg — e.g. 40"
                        hint={`1–${BAG_WEIGHT_MAX_KG} kg`}
                      />
                    ) : null}
                  </>
                ) : null}
              </>
            ) : null}
            <Input
              label="Available quantity"
              optional
              value={form.availableQuantity}
              onChangeText={(v) => set('availableQuantity', v)}
              error={errors.availableQuantity}
              maxLength={FIELD_LIMITS.availableQuantity}
              placeholder={loose ? 'e.g. 400 bags ready, more on order' : 'e.g. 120 slabs ready, more on order'}
            />
            <Input
              label={`City (where the ${loose ? 'stock' : 'stone'} is)`}
              value={form.city}
              onChangeText={(v) => set('city', v)}
              error={errors.city}
              maxLength={FIELD_LIMITS.city}
              placeholder="e.g. Rawalpindi"
              autoCapitalize="words"
            />
          </Section>

          <Section title={LISTING_STEP_LABELS.media} hint={`${LISTING_STEP_HINTS.media} Up to ${MEDIA_LIMITS.maxPhotos} photos.`}>
            <MediaEditor
              target="stone"
              itemId={itemId}
              media={media}
              onChanged={() => item.refetch()}
              ensureItem={async () => (await persist())?.id ?? null}
              videoRequired
              videoHint={
                type === 'chips' || type === 'pebbles'
                  ? `Film the ${type} dry in daylight. Show the size against a hand or a scale object, and pour a handful so buyers see the crush.`
                  : 'Film dry stone in daylight. Buyers only see listings with a video.'
              }
            />
          </Section>
        </>
      ) : null}
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  content: { gap: t.spacing.xl, paddingTop: t.spacing.sm },
  footer: { flexDirection: 'row', gap: t.spacing.md },
  footerButton: { flex: 1 },
}));
