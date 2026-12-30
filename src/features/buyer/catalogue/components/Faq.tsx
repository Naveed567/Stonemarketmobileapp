import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { faqParts, faqPlainText } from '@shared/user-ui-constants/faqs';

import { haptic } from '@/lib/haptics';
import { makeStyles } from '@/theme';
import { Card, Divider, Icon, Text } from '@/ui';

/**
 * Questions that open one at a time (the site's <details> list). Answers may
 * carry links as `[text](/path)`: with `onLink` they are tappable, without it
 * the answer prints as plain text.
 */
export function Faq({ items, onLink }: { items: readonly { q: string; a: string }[]; onLink?: (href: string) => void }) {
  const s = useStyles();
  const [open, setOpen] = useState<string | null>(null);
  if (!items.length) return null;
  return (
    <Card padded={false}>
      {items.map((item, i) => {
        const expanded = open === item.q;
        return (
          <View key={item.q}>
            {i > 0 ? <Divider /> : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item.q}
              accessibilityState={{ expanded }}
              accessibilityHint={expanded ? 'Hides the answer' : 'Shows the answer'}
              onPress={() => {
                haptic('selection');
                setOpen(expanded ? null : item.q);
              }}
              style={({ pressed }) => [s.question, pressed && s.pressed]}
            >
              <Text variant="bodyStrong" style={s.flex}>
                {item.q}
              </Text>
              <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color="muted" />
            </Pressable>
            {expanded ? (
              <Text color="muted" style={s.answer}>
                {onLink
                  ? faqParts(item.a).map((part, n) =>
                      part.href ? (
                        <Text key={n} variant="bodyStrong" color="brand" accessibilityRole="link" onPress={() => onLink(part.href as string)}>
                          {part.text}
                        </Text>
                      ) : (
                        part.text
                      ),
                    )
                  : faqPlainText(item.a)}
              </Text>
            ) : null}
          </View>
        );
      })}
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  question: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, minHeight: 52, paddingHorizontal: t.spacing.lg, paddingVertical: t.spacing.md },
  pressed: { backgroundColor: t.colors.surfaceAlt },
  answer: { paddingHorizontal: t.spacing.lg, paddingBottom: t.spacing.lg },
}));
