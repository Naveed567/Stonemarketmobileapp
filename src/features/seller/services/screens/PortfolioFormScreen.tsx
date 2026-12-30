import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { errorMessage } from '@/api';
import { MediaEditor, photosOf, videoLimitText } from '@/features/media';
import { href } from '@/navigation/links';
import { makeStyles } from '@/theme';
import { Banner, Button, EmptyState, Input, Screen, Select, Text, showToast } from '@/ui';
import { FIXER_LIMITS } from '@shared/fixers-schema';

import { FormSkeleton, LineGate, QueryView, Section, StackHeader, useUnsavedGuard } from '../../kit';
import { sellerRoutes } from '../../routes';
import { useMyFixer, useSaveItem } from '../api';
import {
  ITEM_LIMITS,
  ITEM_REVIEW_WARNING,
  categoryOptions,
  editSendsItemToReview,
  emptyItemForm,
  itemFormFromRow,
  itemPayload,
  itemTitleExample,
  needsCategory,
  sameItemForm,
  showsStone,
  stoneRequired,
  validateItem,
  type ItemErrors,
  type ItemForm,
} from '../item-model';
import { firstError } from '../profile-model';
import type { FixerItem, MyFixer } from '../types';

function Editor({ fixer, initial }: { fixer: MyFixer; initial: FixerItem | null }) {
  const s = useStyles();
  const router = useRouter();
  const query = useMyFixer();
  const type = fixer.serviceType;

  const [createdId, setCreatedId] = useState<string | null>(null);
  const itemId = initial?.id ?? createdId;
  /** The item as the API has it now (its media arrive with `/me`). */
  const row = (itemId ? fixer.items.find((it) => it.id === itemId) : null) ?? initial;
  const media = row?.media ?? [];

  const [form, setForm] = useState<ItemForm>(() => (initial ? itemFormFromRow(initial) : emptyItemForm(fixer)));
  const [saved, setSaved] = useState<ItemForm>(form);
  const [errors, setErrors] = useState<ItemErrors>({});
  const [leaving, setLeaving] = useState(false);
  const saveM = useSaveItem();

  const dirty = !sameItemForm(form, saved);
  useUnsavedGuard(dirty && !leaving);
  // Leave only after the guard has seen the saved state (it reads `dirty` from the last render).
  useEffect(() => {
    if (!leaving) return;
    if (router.canGoBack()) router.back();
    else router.replace(href(sellerRoutes.servicesPortfolio));
  }, [leaving, router]);

  const set = <K extends keyof ItemForm>(key: K, value: ItemForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  /** Validates and writes the item; null when the form has errors. Throws the API's error. */
  const persist = async (): Promise<FixerItem | null> => {
    const problems = validateItem(form, type);
    setErrors(problems);
    const first = firstError(problems);
    if (first) {
      showToast({ kind: 'error', message: first });
      return null;
    }
    const snapshot = form;
    const out = await saveM.mutateAsync({ id: itemId, body: itemPayload(snapshot, type) });
    setCreatedId(out.id);
    setSaved(snapshot);
    return out;
  };

  const save = async (thenLeave: boolean) => {
    try {
      const hadId = !!itemId;
      const out = await persist();
      if (!out) return;
      showToast({ kind: 'success', message: !hadId ? 'Saved — now add photos.' : out.status === 'pending_review' && row?.status !== 'pending_review' ? 'Saved — sent to StoneMarket for review.' : 'Saved.' });
      if (thenLeave) setLeaving(true);
    } catch (e) {
      showToast({ kind: 'error', message: errorMessage(e, 'Could not save.') });
    }
  };

  /** An approved item whose details change goes back to review — ask first. */
  const onSave = (thenLeave: boolean) => {
    if (!row || row.status !== 'approved' || !editSendsItemToReview(row, form, type)) return void save(thenLeave);
    Alert.alert('Edit an approved item?', ITEM_REVIEW_WARNING, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Save changes', onPress: () => void save(thenLeave) },
    ]);
  };

  /** "Done": everything is saved; an item without a photo is not reviewed, so say so once. */
  const onDone = () => {
    if (dirty || !itemId) return onSave(!!itemId);
    if (!photosOf(media).length) {
      Alert.alert('No photo yet', 'Add at least one photo — StoneMarket reviews an item by its photos.', [
        { text: 'Add photos', style: 'cancel' },
        { text: 'Leave anyway', onPress: () => setLeaving(true) },
      ]);
      return;
    }
    setLeaving(true);
  };

  /** MediaEditor: a new item is saved first, so its photos have somewhere to go. */
  const ensureItem = async (): Promise<string | null> => {
    if (itemId) return itemId;
    try {
      const out = await persist();
      if (out) showToast({ kind: 'success', message: 'Saved — now add photos.' });
      return out?.id ?? null;
    } catch (e) {
      showToast({ kind: 'error', message: errorMessage(e, 'Could not save.') });
      return null;
    }
  };

  const untagged = !!row && needsCategory(row, type);

  return (
    <Screen
      mode="form"
      header={<StackHeader title={itemId ? 'Edit portfolio item' : 'Add portfolio item'} fallback={sellerRoutes.servicesPortfolio} />}
      footer={<Button label={!itemId ? 'Save and add photos' : dirty ? 'Save changes' : 'Done'} loading={saveM.isPending} disabled={saveM.isPending} onPress={onDone} />}
      contentStyle={s.content}
    >
      {row?.status === 'rejected' ? (
        <Banner tone="danger" title="Not approved" message={`${row.rejectionReason ? `Reason: ${row.rejectionReason}\n` : ''}Fix it and save — a saved change sends the item back to StoneMarket for review.`} />
      ) : null}
      {row?.status === 'approved' ? <Banner tone="warning" message={ITEM_REVIEW_WARNING} /> : null}
      {row?.status === 'pending_review' && !untagged ? <Banner tone="info" message="StoneMarket is reviewing this item. You can still correct it." /> : null}
      {untagged ? <Banner tone="warning" message="Your service type changed — choose a category for this item so StoneMarket can review it again." /> : null}

      <Section title="The job" hint="What you did, where and with which stone.">
        <Select label="Category" title="Category" placeholder="Choose a category" value={form.speciality || null} options={categoryOptions(type)} onChange={(v) => set('speciality', v)} error={errors.speciality} searchable={false} />
        <Input label="Title" placeholder={itemTitleExample(type)} value={form.title} onChangeText={(v) => set('title', v)} maxLength={ITEM_LIMITS.titleMax} error={errors.title} />
        <Input label="City" optional placeholder="e.g. Lahore" value={form.city} onChangeText={(v) => set('city', v)} maxLength={ITEM_LIMITS.cityMax} error={errors.city} />
        {showsStone(type) ? (
          <Input label="Stone used" optional={!stoneRequired(type)} placeholder="e.g. Ziarat White" value={form.stoneUsed} onChangeText={(v) => set('stoneUsed', v)} maxLength={ITEM_LIMITS.stoneUsedMax} error={errors.stoneUsed} />
        ) : null}
        <Input
          label="Description"
          optional
          multiline
          placeholder="What the job involved, how long it took…"
          value={form.description}
          onChangeText={(v) => set('description', v)}
          maxLength={ITEM_LIMITS.descriptionMax}
          error={errors.description}
        />
      </Section>

      <Section title="Photos & video" hint={`At least one photo; up to ${FIXER_LIMITS.maxItemPhotos}, and one optional video.`} card={false}>
        <MediaEditor
          target="services-item"
          itemId={itemId}
          media={media}
          onChanged={() => query.refetch()}
          ensureItem={ensureItem}
          videoHint={`Optional. ${videoLimitText('services')}.`}
          disabled={saveM.isPending}
        />
      </Section>
      <Text variant="caption">StoneMarket reviews every item. {FIXER_LIMITS.minApprovedItems} approved item makes an approved profile live.</Text>
    </Screen>
  );
}

function PortfolioFormLoader() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editId = typeof id === 'string' && id ? id : null;
  const query = useMyFixer();
  const fixer = query.data?.fixer ?? null;
  const item = editId ? (fixer?.items.find((it) => it.id === editId) ?? null) : null;

  if (fixer && (!editId || item)) return <Editor key={editId ?? 'new'} fixer={fixer} initial={item} />;
  return (
    <Screen mode="fixed" header={<StackHeader title={editId ? 'Edit portfolio item' : 'Add portfolio item'} fallback={sellerRoutes.servicesPortfolio} />} padded={false}>
      <QueryView query={query} skeleton={<FormSkeleton />}>
        {(data) =>
          data.fixer ? (
            <EmptyState icon="images-outline" title="Item not found" message="It may have been removed." actionLabel="Back to portfolio" onAction={() => router.replace(href(sellerRoutes.servicesPortfolio))} />
          ) : (
            <EmptyState
              icon="hammer-outline"
              title="Create your provider profile first"
              message="The portfolio hangs off your profile."
              actionLabel="Create profile"
              onAction={() => router.replace(href(sellerRoutes.servicesProfile))}
            />
          )
        }
      </QueryView>
    </Screen>
  );
}

/** Portfolio item form — new and `?id=` edit (web: `/dashboard/services/portfolio/new`). */
export function PortfolioFormScreen() {
  return (
    <LineGate line="services">
      <PortfolioFormLoader />
    </LineGate>
  );
}

const useStyles = makeStyles((t) => ({
  content: { gap: t.spacing.xl, paddingTop: t.spacing.md },
}));
