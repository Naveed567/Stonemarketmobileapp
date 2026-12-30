import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';

import { href } from '@/navigation/links';
import { HIT_TARGET, makeStyles } from '@/theme';
import { Chip, Icon, Skeleton, Text, type IconName } from '@/ui';

/** An in-text style link with a full-size touch target: "See all marble prices in Pakistan →". */
export function TextLink({ label, onPress, icon = 'arrow-forward', accessibilityLabel }: { label: string; onPress: () => void; icon?: IconName | null; accessibilityLabel?: string }) {
  const s = useStyles();
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={accessibilityLabel ?? label} onPress={onPress} style={({ pressed }) => [s.link, pressed && s.pressed]}>
      <Text variant="bodyStrong" color="brand" style={s.linkText}>
        {label}
      </Text>
      {icon ? <Icon name={icon} size={16} color="brand" /> : null}
    </Pressable>
  );
}

export interface Crumb {
  label: string;
  /** App path; the last crumb (the current screen) has none. */
  path?: string;
}

/** Breadcrumb trail: every crumb but the last is a link. Wraps on narrow screens. */
export function Crumbs({ crumbs }: { crumbs: readonly Crumb[] }) {
  const s = useStyles();
  const router = useRouter();
  return (
    <View style={s.crumbs} accessibilityRole="header" accessibilityLabel={`You are in: ${crumbs.map((c) => c.label).join(', ')}`}>
      {crumbs.map((c, i) => (
        <View key={`${c.label}-${i}`} style={s.crumb}>
          {i > 0 ? <Icon name="chevron-forward" size={12} color="subtle" /> : null}
          {c.path ? (
            <Pressable accessibilityRole="link" accessibilityLabel={`Go to ${c.label}`} hitSlop={{ top: 12, bottom: 12, left: 4, right: 4 }} onPress={() => router.push(href(c.path as string))}>
              <Text variant="label" color="muted">
                {c.label}
              </Text>
            </Pressable>
          ) : (
            <Text variant="label" numberOfLines={1}>
              {c.label}
            </Text>
          )}
        </View>
      ))}
    </View>
  );
}

/** Title + intro of a catalogue screen. */
export function PageIntro({ title, children }: { title: string; children?: string | null }) {
  const s = useStyles();
  return (
    <View style={s.intro}>
      <Text variant="title">{title}</Text>
      {children ? <Text color="muted">{children}</Text> : null}
    </View>
  );
}

/** Placeholder of a catalogue screen while its first answer loads. */
export function PageSkeleton() {
  const s = useStyles();
  return (
    <View style={s.skeleton} accessibilityLabel="Loading" accessibilityRole="progressbar">
      <Skeleton height={14} width="45%" />
      <Skeleton height={30} width="80%" />
      <Skeleton height={16} />
      <Skeleton height={16} width="70%" />
      <Skeleton height={120} radius={16} />
      <Skeleton height={220} radius={16} />
    </View>
  );
}

export interface LinkChip {
  key: string;
  label: string;
  count?: number;
  path: string;
}

/** A wrapping row of chips that each open a screen ("Marble in other cities"). */
export function LinkChips({ links }: { links: readonly LinkChip[] }) {
  const s = useStyles();
  const router = useRouter();
  if (!links.length) return null;
  return (
    <View style={s.chips}>
      {links.map((link) => (
        <Chip key={link.key} label={link.label} count={link.count} onPress={() => router.push(href(link.path))} />
      ))}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  skeleton: { gap: t.spacing.md, paddingTop: t.spacing.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  link: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs, minHeight: HIT_TARGET, alignSelf: 'flex-start' },
  linkText: { flexShrink: 1 },
  pressed: { opacity: 0.6 },
  crumbs: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: t.spacing.xs, rowGap: t.spacing.xs },
  crumb: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs, maxWidth: '100%' },
  intro: { gap: t.spacing.sm },
}));
