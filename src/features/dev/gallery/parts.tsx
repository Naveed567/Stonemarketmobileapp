import type { ReactNode } from 'react';
import { Modal, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles } from '@/theme';
import { Button, Card, Text } from '@/ui';

/** A titled group of the gallery ("Buttons", "Buyer kit" …). */
export function Block({ title, children }: { title: string; children: ReactNode }) {
  const s = useStyles();
  return (
    <View style={s.block}>
      <Text variant="overline" color="brand">
        {title}
      </Text>
      {children}
    </View>
  );
}

/** One component of a block, under its export name. */
export function Demo({ name, note, children }: { name: string; note?: string; children?: ReactNode }) {
  const s = useStyles();
  return (
    <View style={s.demo}>
      <Text variant="label" color="muted">
        {name}
      </Text>
      {note ? <Text variant="caption">{note}</Text> : null}
      {children}
    </View>
  );
}

/** Two cards side by side, as in a 2-column feed. */
export function Pair({ left, right }: { left: ReactNode; right?: ReactNode }) {
  const s = useStyles();
  return (
    <View style={s.pair}>
      <View style={s.cell}>{left}</View>
      <View style={s.cell}>{right}</View>
    </View>
  );
}

/**
 * Full-screen preview for a component that is a whole screen or owns its own
 * list (it cannot sit inside the gallery's scroll view). Hardware Back closes it.
 */
export function Preview({ title, visible, onClose, children }: { title: string; visible: boolean; onClose: () => void; children: ReactNode }) {
  const s = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={[s.preview, { paddingTop: insets.top }]}>
        <View style={s.previewBar}>
          <Text variant="label" color="muted" numberOfLines={1} style={s.flex}>
            Preview · {title}
          </Text>
          <Button label="Close" size="sm" variant="secondary" fullWidth={false} onPress={onClose} />
        </View>
        <View style={s.flex}>{visible ? children : null}</View>
      </View>
    </Modal>
  );
}

/** Components that load their own data: named here, not rendered (the gallery makes no network calls). */
export function NetworkNote({ title = 'Needs the network — not rendered', items }: { title?: string; items: readonly (readonly [name: string, why: string])[] }) {
  const s = useStyles();
  return (
    <Card style={s.note}>
      <Text variant="bodyStrong">{title}</Text>
      {items.map(([name, why]) => (
        <Text key={name} variant="caption">
          <Text variant="label">{name}</Text> — {why}
        </Text>
      ))}
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  block: { gap: t.spacing.md },
  demo: { gap: t.spacing.sm },
  pair: { flexDirection: 'row', gap: t.spacing.md },
  cell: { flex: 1 },
  preview: { flex: 1, backgroundColor: t.colors.page },
  previewBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingHorizontal: t.layout.screenPadding,
    paddingVertical: t.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: t.colors.line,
    backgroundColor: t.colors.surface,
  },
  note: { gap: t.spacing.sm, backgroundColor: t.colors.surfaceAlt },
}));
