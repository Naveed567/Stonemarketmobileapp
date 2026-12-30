import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Section, SpecTable, formatDateTime } from '@/features/buyer/kit';
import { makeStyles } from '@/theme';
import { Badge, Button, Card, Icon, Text } from '@/ui';

import { leadStatusMeta, leadSteps } from './lead';

export interface LeadViewProps {
  refNumber: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
  /** The item the request is about; null for a request with no listing (machinery "wanted"). */
  listing: { title: string; subtitle?: string | null; coverUrl: string | null } | null;
  noListingTitle?: string;
  onOpenListing?: () => void;
  /** What the buyer asked for (quantity, target price …) — label / value rows. */
  details?: readonly (readonly [string, string | number | null | undefined])[];
  message?: string | null;
  /** Follow-up with the StoneMarket desk; hidden when the desk has no WhatsApp number. */
  onWhatsApp?: () => void;
  children?: ReactNode;
}

/**
 * A status-only lead (machinery inquiry, block quote request): the item, the
 * Q- number, where it stands on the pipeline and what was sent. There is no
 * thread — StoneMarket follows up by phone / WhatsApp. The buyer API sends no
 * quote figures for these, so none are shown.
 */
export function LeadView({ refNumber, status, createdAt, updatedAt, listing, noListingTitle, onOpenListing, details, message, onWhatsApp, children }: LeadViewProps) {
  const s = useStyles();
  const meta = leadStatusMeta(status);
  const steps = leadSteps(status);
  return (
    <View style={s.root}>
      <Card padded={false}>
        <Pressable
          accessibilityRole={onOpenListing ? 'button' : undefined}
          accessibilityLabel={listing ? `${listing.title}${onOpenListing ? '. Open the listing' : ''}` : noListingTitle}
          disabled={!onOpenListing}
          onPress={onOpenListing}
          style={({ pressed }) => [s.listing, pressed && s.pressed]}
        >
          <View style={s.thumb}>
            {listing?.coverUrl ? <Image source={{ uri: listing.coverUrl }} style={s.image} contentFit="cover" /> : <Icon name="document-text-outline" size={24} color="subtle" />}
          </View>
          <View style={s.flex}>
            {refNumber ? (
              <Text variant="overline" color="brand">
                {refNumber}
              </Text>
            ) : null}
            <Text variant="bodyStrong" numberOfLines={2}>
              {listing?.title ?? noListingTitle ?? 'Your request'}
            </Text>
            {listing?.subtitle ? (
              <Text variant="caption" numberOfLines={1}>
                {listing.subtitle}
              </Text>
            ) : null}
          </View>
          {onOpenListing ? <Icon name="chevron-forward" size={18} color="muted" /> : null}
        </Pressable>
      </Card>

      <Section title="Status">
        <Card style={s.statusCard}>
          <Badge label={meta.label} tone={meta.tone} />
          {meta.note ? <Text color="muted">{meta.note}</Text> : null}
          <View style={s.steps} accessibilityRole="list">
            {steps.map((step, i) => (
              <View key={step.key} style={s.step} accessible accessibilityLabel={`${step.label}: ${step.state === 'done' ? 'done' : step.state === 'current' ? 'current step' : 'not yet'}`}>
                <View style={s.rail}>
                  <Icon name={step.state === 'done' ? 'checkmark-circle' : step.state === 'current' ? 'radio-button-on' : 'ellipse-outline'} size={20} color={step.state === 'todo' ? 'subtle' : 'brand'} />
                  {i < steps.length - 1 ? <View style={[s.line, step.state === 'done' && s.lineDone]} /> : null}
                </View>
                <Text variant={step.state === 'current' ? 'bodyStrong' : 'body'} color={step.state === 'todo' ? 'subtle' : 'ink'} style={s.stepLabel}>
                  {step.label}
                </Text>
              </View>
            ))}
          </View>
          <Text variant="caption">
            Sent {formatDateTime(createdAt)}
            {updatedAt && updatedAt !== createdAt ? ` · Updated ${formatDateTime(updatedAt)}` : ''}
          </Text>
        </Card>
      </Section>

      {details?.some((d) => d[1] !== null && d[1] !== undefined && String(d[1]).trim() !== '') ? (
        <Section title="Your request">
          <SpecTable rows={details} />
        </Section>
      ) : null}

      {message ? (
        <Section title="Your message">
          <Card>
            <Text selectable>{message}</Text>
          </Card>
        </Section>
      ) : null}

      {children}

      <Card style={s.desk}>
        <View style={s.deskHead}>
          <Icon name="shield-checkmark" size={20} color="brand" />
          <Text variant="bodyStrong" style={s.flex}>
            StoneMarket handles this for you
          </Text>
        </View>
        <Text variant="caption">Your advisor confirms availability and price with the seller and gets back to you by phone or WhatsApp. You never deal with the seller directly.</Text>
        {onWhatsApp ? <Button label="Follow up on WhatsApp" icon="logo-whatsapp" variant="secondary" onPress={onWhatsApp} /> : null}
      </Card>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { gap: t.spacing.xl, paddingTop: t.spacing.md },
  flex: { flex: 1 },
  pressed: { opacity: 0.8 },
  listing: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, padding: t.spacing.md, minHeight: 80 },
  thumb: { width: 64, height: 64, borderRadius: t.radii.sm, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.surfaceAlt },
  image: { width: '100%', height: '100%' },
  statusCard: { gap: t.spacing.md },
  steps: { gap: 0 },
  step: { flexDirection: 'row', gap: t.spacing.md, minHeight: 40 },
  rail: { alignItems: 'center', width: 20 },
  line: { flex: 1, width: 2, backgroundColor: t.colors.line, marginVertical: 2 },
  lineDone: { backgroundColor: t.colors.brand },
  stepLabel: { flex: 1, paddingBottom: t.spacing.md },
  desk: { gap: t.spacing.md, backgroundColor: t.colors.brandTint, borderColor: t.colors.brandTint },
  deskHead: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
}));
