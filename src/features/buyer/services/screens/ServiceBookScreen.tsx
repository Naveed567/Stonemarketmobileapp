import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { FIXER_LIMITS, SERVICE_TYPES, SERVICE_TYPE_LABELS, subcategoriesFor, type ServiceType } from '@shared/fixers-schema';

import { errorMessage } from '@/api';
import { GuestFields, StackHeader, VerticalGate, type GuestContact } from '@/features/buyer/kit';
import { CheckRow } from '@/features/buyer/machinery/common/parts';
import { useBuyerOrder } from '@/features/buyer/orders/api';
import { pickPhotos } from '@/features/media/pickers';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { useSession } from '@/session';
import { makeStyles } from '@/theme';
import { Banner, Button, Field, IconButton, Input, Screen, Select, Skeleton, Text, showToast } from '@/ui';

import { uploadSitePhoto, useAdvancePercent, useCreateBooking, useProvider } from '../api';
import { bookingBody, bookingFormOf, bookingProblems, linkedOrderOf, preferredDateOptions, resolveServiceSegment, type BookingForm } from '../model';

const TYPE_OPTIONS = SERVICE_TYPES.map((t) => ({ value: t, label: SERVICE_TYPE_LABELS[t] }));

/**
 * /services/book (`?fixer=` a chosen provider · `?order=&vertical=` a stone /
 * furniture order to fix · `?type=`) — the booking request. No login wall: a
 * guest gives name + phone. The request goes to StoneMarket, which quotes
 * first; the buyer never deals with the provider directly before assignment.
 */
export function ServiceBookScreen() {
  return (
    <VerticalGate vertical="services">
      <BookForm />
    </VerticalGate>
  );
}

function BookForm() {
  const s = useStyles();
  const router = useRouter();
  const params = useLocalSearchParams<{ fixer?: string; order?: string; vertical?: string; type?: string }>();
  const account = useSession('buyer')?.user ?? null;
  const signedIn = !!account;
  const fixerTarget = resolveServiceSegment(params.fixer);
  const fixerId = fixerTarget.kind === 'provider' ? fixerTarget.id : null;
  const linked = linkedOrderOf(params.order, params.vertical);
  const providerQuery = useProvider(fixerId);
  const provider = providerQuery.data?.provider ?? null;
  // Prefill from the linked order (stone, city, delivery address) — signed-in buyers only, as on the site.
  const order = useBuyerOrder(linked.vertical ? linked.id : null, linked.vertical ?? 'stone', false).data ?? null;
  const advancePercent = useAdvancePercent();
  const create = useCreateBooking();

  const [edits, setEdits] = useState<Partial<BookingForm>>({});
  const [guest, setGuest] = useState<GuestContact>({ name: '', phone: '' });
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [tried, setTried] = useState(false);
  const [dateOptions] = useState(() => preferredDateOptions(Date.now()));

  const form = bookingFormOf({ typeParam: params.type, provider, order, accountCity: account?.city }, edits);
  const set = (patch: Partial<BookingForm>) => setEdits((e) => ({ ...e, ...patch }));
  const problems = bookingProblems(form, signedIn, guest);
  const subs = subcategoriesFor(form.type);
  const typeLocked = !!provider && !form.choose;
  const photoSlots = FIXER_LIMITS.maxSitePhotos - photos.length;

  const addPhotos = async () => {
    const files = await pickPhotos(photoSlots);
    if (!files.length) return;
    setUploading(true);
    try {
      for (const file of files) {
        const url = await uploadSitePhoto({ uri: file.uri, name: file.name, type: file.mimeType });
        setPhotos((p) => (p.length < FIXER_LIMITS.maxSitePhotos ? [...p, url] : p));
      }
    } catch (e) {
      showToast({ kind: 'error', message: errorMessage(e, 'That photo was not uploaded. Try again.') });
    } finally {
      setUploading(false);
    }
  };

  const submit = () => {
    setTried(true);
    if (Object.keys(problems).length || create.isPending || uploading) return;
    create.mutate(bookingBody(form, { signedIn, guest, fixerId: provider?.id, orderId: linked.id, orderVertical: linked.vertical, photos }), {
      onSuccess: (data) =>
        router.replace(
          href(
            appRoutes.inquirySent({
              ref: data.refNumber ?? data.booking.refNumber,
              vertical: 'services',
              id: data.booking.id,
              guest: data.guest ? '1' : undefined,
              account: data.guest ? (data.account === 'existing' ? 'existing' : 'new') : undefined,
              phone: data.guest ? guest.phone.trim() : undefined,
              title: provider && !form.choose ? provider.displayName : SERVICE_TYPE_LABELS[form.type],
            }),
          ),
        ),
      onError: (e) => showToast({ kind: 'error', message: errorMessage(e, 'Your booking was not sent. Try again.') }),
    });
  };

  return (
    <Screen
      mode="form"
      header={<StackHeader title="Book a service" fallback={appRoutes.services()} />}
      footer={<Button label={create.isPending ? 'Sending…' : 'Request a quote'} icon="send" loading={create.isPending} disabled={create.isPending || uploading} onPress={submit} />}
    >
      <View style={s.body}>
        <View style={s.intro}>
          <Text variant="subheading">Tell us the job</Text>
          <Text color="muted">StoneMarket quotes labour, materials and the advance — usually within a day.</Text>
        </View>

        {signedIn ? null : (
          <>
            <GuestFields value={guest} onChange={setGuest} problems={tried ? problems : undefined} />
            <Text variant="caption">With an account you can attach site photos and follow the quote in the app.</Text>
          </>
        )}

        {provider ? (
          <CheckRow checked={!form.choose} onChange={(checked) => set({ choose: !checked })} title={provider.displayName} description="Untick to let StoneMarket choose the best provider for this job." />
        ) : fixerId && providerQuery.isPending ? (
          <Skeleton height={48} radius={12} />
        ) : fixerId ? (
          <Banner tone="warning" message="That provider is not available right now — StoneMarket will choose the best provider for this job." />
        ) : (
          <Banner tone="info" icon="sparkles-outline" message="StoneMarket will choose the best verified provider for this job." />
        )}

        <Select<ServiceType> label="Service type" title="Service type" value={form.type} options={TYPE_OPTIONS} onChange={(type) => set({ type, sub: '' })} disabled={typeLocked} hint={typeLocked ? "This provider's line of work." : undefined} />
        <Select
          label="Work needed"
          title="Work needed"
          placeholder="Choose…"
          value={form.sub || null}
          options={[...subs.map((c) => ({ value: c.key, label: c.label })), { value: '', label: 'Not sure yet' }]}
          onChange={(sub) => set({ sub })}
        />
        <Input
          label="Approximate area (sq ft)"
          optional
          value={form.areaSqft}
          onChangeText={(areaSqft) => set({ areaSqft: areaSqft.replace(/[^\d,]/g, '') })}
          error={tried ? problems.areaSqft : undefined}
          keyboardType="number-pad"
          inputMode="numeric"
          maxLength={9}
        />
        <Input label="City" icon="location-outline" value={form.city} onChangeText={(city) => set({ city })} error={tried ? problems.city : undefined} maxLength={60} autoCapitalize="words" />
        <Input label="Area / address" optional value={form.area} onChangeText={(area) => set({ area })} hint="Shared with the provider only once StoneMarket assigns the job." maxLength={120} />
        <Input label="Stone" optional value={form.stone} onChangeText={(stone) => set({ stone })} placeholder="e.g. Ziarat White — or your StoneMarket order" maxLength={120} />
        <Select label="Preferred start date" title="Preferred start date" value={form.date} options={dateOptions} onChange={(date) => set({ date })} icon="calendar-outline" />
        <Input
          label="Notes"
          optional
          value={form.notes}
          onChangeText={(notes) => set({ notes })}
          placeholder="What needs doing, finish you want, access, timing…"
          multiline
          numberOfLines={3}
          maxLength={FIXER_LIMITS.notesMax}
        />

        {signedIn ? (
          <Field label="Site photos" optional hint={`Up to ${FIXER_LIMITS.maxSitePhotos} photos of the place or the stone — they help us quote.`}>
            <View style={s.photos}>
              {photos.map((uri, i) => (
                <View key={uri} style={s.photo}>
                  <Image source={{ uri }} style={s.photoImage} contentFit="cover" accessibilityLabel={`Site photo ${i + 1}`} />
                  <IconButton icon="close" size={14} variant="overlay" accessibilityLabel={`Remove site photo ${i + 1}`} onPress={() => setPhotos((p) => p.filter((u) => u !== uri))} style={s.photoRemove} />
                </View>
              ))}
              {photoSlots > 0 ? (
                <Button
                  label={uploading ? 'Uploading…' : `Add photos (${photos.length}/${FIXER_LIMITS.maxSitePhotos})`}
                  icon="camera-outline"
                  variant="secondary"
                  size="sm"
                  fullWidth={false}
                  loading={uploading}
                  disabled={uploading}
                  onPress={() => void addPhotos()}
                  style={s.photoAdd}
                />
              ) : null}
            </View>
          </Field>
        ) : null}

        <Banner
          tone="info"
          icon="shield-checkmark-outline"
          message={`StoneMarket quotes first. You pay ${advancePercent}% advance to StoneMarket once you accept, the provider is assigned, and the balance is settled after you confirm the work. You never deal with the provider directly before that.`}
        />
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  body: { gap: t.spacing.lg, paddingTop: t.spacing.md, paddingBottom: t.spacing.xl },
  intro: { gap: t.spacing.xs },
  photos: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.spacing.sm },
  photo: { width: 64, height: 64, borderRadius: t.radii.sm, overflow: 'hidden', backgroundColor: t.colors.surfaceAlt },
  photoImage: { width: '100%', height: '100%' },
  photoRemove: { position: 'absolute', top: 0, right: 0 },
  photoAdd: { alignSelf: 'center' },
}));
