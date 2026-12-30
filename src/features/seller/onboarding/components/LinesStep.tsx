import { Pressable, View } from 'react-native';

import { haptic } from '@/lib/haptics';
import { makeStyles } from '@/theme';
import { Banner, Icon, Input, Text } from '@/ui';
import type { Vertical } from '@shared/seller-schema';
import type { LineQuestion, OnboardingLine } from '@shared/seller-schema/onboarding';

import { ChoiceChips, MultiChips } from '../../kit';
import type { LinesForm } from '../model';

const YES_NO = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
] as const;

function QuestionField({ q, value, disabled, onChange }: { q: LineQuestion; value: string | string[] | undefined; disabled?: boolean; onChange: (v: string | string[] | undefined) => void }) {
  const label = `${q.label}${q.required ? ' *' : ''}`;
  if (q.kind === 'text') {
    return <Input label={q.label} value={typeof value === 'string' ? value : ''} onChangeText={onChange} maxLength={q.max ?? 200} placeholder={q.hint} editable={!disabled} />;
  }
  if (q.kind === 'multi') {
    return <MultiChips label={label} hint={q.hint} options={q.options ?? []} value={Array.isArray(value) ? value : []} onChange={onChange} disabled={disabled} />;
  }
  return (
    <ChoiceChips
      label={label}
      hint={q.hint}
      options={q.kind === 'yesno' ? YES_NO : (q.options ?? [])}
      value={typeof value === 'string' ? value : null}
      onChange={(v) => onChange(v ?? undefined)}
      clearable
      disabled={disabled}
    />
  );
}

export interface LinesStepProps {
  /** The lines offered to this seller (country + flags) — `offeredLines`. */
  lines: readonly OnboardingLine[];
  form: LinesForm;
  problem: string | null;
  country: string;
  disabled?: boolean;
  onToggle: (line: Vertical) => void;
  onAnswer: (line: Vertical, key: string, value: string | string[] | undefined) => void;
}

/**
 * Step 2 — "What you sell": one card per line, rendered from `ONBOARDING_LINES`
 * (title, description, category chips, short questions). A new line or
 * question is added in the shared schema, not here.
 */
export function LinesStep({ lines, form, problem, country, disabled, onToggle, onAnswer }: LinesStepProps) {
  const s = useStyles();
  return (
    <View style={s.root}>
      {problem ? <Banner tone="danger" message={problem} /> : null}
      {lines.map((l) => {
        const on = form.selected.includes(l.line);
        return (
          <View key={l.line} style={[s.card, on && s.cardOn]}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on, disabled: !!disabled }}
              accessibilityLabel={l.title}
              accessibilityHint={l.description}
              disabled={disabled}
              onPress={() => {
                haptic('selection');
                onToggle(l.line);
              }}
              style={({ pressed }) => [s.head, pressed && s.pressed, disabled && s.disabled]}
            >
              <View style={[s.box, on && s.boxOn]}>{on ? <Icon name="checkmark" size={16} color="onBrand" /> : null}</View>
              <View style={s.headTexts}>
                <Text variant="bodyStrong">{l.title}</Text>
                <Text variant="caption">{l.description}</Text>
                {l.categories.length ? (
                  <View style={s.tags}>
                    {l.categories.map((c) => (
                      <View key={c} style={s.tag}>
                        <Text variant="caption">{c}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            </Pressable>
            {on && l.questions.length ? (
              <View style={s.questions}>
                {l.questions.map((q) => (
                  <QuestionField key={q.key} q={q} value={form.answers[l.line]?.[q.key]} disabled={disabled} onChange={(v) => onAnswer(l.line, q.key, v)} />
                ))}
              </View>
            ) : null}
          </View>
        );
      })}
      {!lines.length ? <Banner tone="info" message="No product line is open for your country in the app right now. Contact StoneMarket support." /> : null}
      {country !== 'PK' ? <Text variant="caption">Stone and Services are for sellers based in Pakistan.</Text> : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { gap: t.spacing.md },
  card: { borderRadius: t.radii.card, borderWidth: 1, borderColor: t.colors.line, backgroundColor: t.colors.surface, overflow: 'hidden' },
  cardOn: { borderColor: t.colors.brand },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.md, padding: t.spacing.lg, minHeight: 56 },
  pressed: { backgroundColor: t.colors.surfaceAlt },
  disabled: { opacity: 0.6 },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 1.5, borderColor: t.colors.lineStrong, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.surface },
  boxOn: { backgroundColor: t.colors.brand, borderColor: t.colors.brand },
  headTexts: { flex: 1, gap: 4 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.xs + 2, marginTop: t.spacing.xs },
  tag: { paddingHorizontal: t.spacing.sm, paddingVertical: 3, borderRadius: t.radii.pill, backgroundColor: t.colors.surfaceAlt },
  questions: { gap: t.spacing.lg, padding: t.spacing.lg, borderTopWidth: 1, borderTopColor: t.colors.line, backgroundColor: t.colors.brandTint },
}));
