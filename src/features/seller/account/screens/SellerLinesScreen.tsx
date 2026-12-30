import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { errorMessage } from '@/api';
import { haptic } from '@/lib/haptics';
import { href } from '@/navigation/links';
import { makeStyles } from '@/theme';
import { AppRefreshControl, Badge, Banner, Button, Input, Screen, Text, showToast, usePullToRefresh } from '@/ui';
import type { TermsLine, Vertical } from '@shared/seller-schema';
import type { LineQuestion, OnboardingAnswers } from '@shared/seller-schema/onboarding';

import { useSeller, useSellerLines } from '../../hooks';
import { CheckRow, ChoiceChips, FormSkeleton, MultiChips, QueryView, Section, StackHeader } from '../../kit';
import { sellerRoutes } from '../../routes';
import { useAcceptLineTerms, useLinesState, useRequestLines } from '../api';
import { firstRequestProblem, lineHome, lineKeyOf, lineRows, requestBody, requestLabel, requestProblems, rowsWith, termsOf, togglePicked, withAnswer, type LineRow } from '../model';
import type { LinesState } from '../types';

const YES_NO = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
] as const;

/**
 * Product lines (`/dashboard/account/lines`) — the web account page's
 * "Product lines" card: the lines StoneMarket approved for this seller, the
 * ones waiting for approval, and a request for another line
 * (`PUT /api/onboarding/lines` — the team reviews it; it grants nothing by
 * itself). An approved line with its own terms shows them here to accept
 * (`POST /api/auth/line-terms`), the same step `LineGate` asks for.
 */
export function SellerLinesScreen() {
  const s = useStyles();
  const { verified, refetch: refetchSeller } = useSeller();
  const state = useLinesState();
  const { refetch } = state;
  const refresh = usePullToRefresh(() => Promise.all([refetch(), refetchSeller()]));
  const request = useRequestLines();
  const [picked, setPicked] = useState<Vertical[]>([]);
  const [answers, setAnswers] = useState<OnboardingAnswers>({});
  const [submitted, setSubmitted] = useState(false);

  const profile = state.data?.profile ?? null;
  const send = () => {
    setSubmitted(true);
    const problem = firstRequestProblem(picked, answers);
    if (problem) {
      haptic('warning');
      showToast({ kind: 'error', message: problem });
      return;
    }
    request.mutate(requestBody(profile, picked, answers), {
      onSuccess: () => {
        setPicked([]);
        setAnswers({});
        setSubmitted(false);
        haptic('success');
        showToast({ kind: 'success', message: 'Request sent — StoneMarket will review it.' });
      },
      onError: (e) => showToast({ kind: 'error', message: errorMessage(e) }),
    });
  };

  return (
    <Screen
      mode="form"
      header={<StackHeader title="Product lines" subtitle="What you sell on StoneMarket" fallback={sellerRoutes.account} />}
      refreshControl={<AppRefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />}
      footer={picked.length > 0 ? <Button label={requestLabel(picked.length)} loading={request.isPending} onPress={send} /> : undefined}
      contentStyle={s.content}
    >
      <QueryView query={state} skeleton={<FormSkeleton />}>
        {(data) =>
          verified && data.profile ? (
            <Lines
              data={data}
              picked={picked}
              answers={answers}
              showProblems={submitted}
              busy={request.isPending}
              onToggle={(line) => setPicked((cur) => togglePicked(cur, line))}
              onAnswer={(line, key, value) => setAnswers((cur) => withAnswer(cur, line, key, value))}
            />
          ) : (
            <Banner tone="info" title="Available once you are verified" message="You choose what you sell while setting up your seller profile. After StoneMarket verifies you, you can ask for more lines here." />
          )
        }
      </QueryView>
    </Screen>
  );
}

interface LinesProps {
  data: LinesState;
  picked: readonly Vertical[];
  answers: OnboardingAnswers;
  showProblems: boolean;
  busy: boolean;
  onToggle: (line: Vertical) => void;
  onAnswer: (line: Vertical, key: string, value: string | string[] | null) => void;
}

function Lines({ data, picked, answers, showProblems, busy, onToggle, onAnswer }: LinesProps) {
  const s = useStyles();
  const router = useRouter();
  const { has, blockOf } = useSellerLines();
  const rows = lineRows(data.profile, data.declarable);
  const approved = rowsWith(rows, 'approved');
  const pending = rowsWith(rows, 'pending');
  const available = rowsWith(rows, 'available');
  const problems = showProblems ? requestProblems(picked, answers) : {};

  return (
    <>
      <Section title="Approved" hint="You can list in these lines.">
        {approved.map((row, i) => {
          const key = lineKeyOf(row.line);
          const closed = blockOf(key) === 'flag-off';
          return (
            <View key={row.line} style={[s.line, i > 0 && s.divided]}>
              <LineHead row={row} badge={<Badge label="Approved" tone="success" icon="checkmark-circle" />} />
              {row.line === 'STONE' && has('furniture') ? <Text variant="caption">Includes stone furniture & decor.</Text> : null}
              {closed ? (
                <Text variant="caption">This section is not open in the app at the moment.</Text>
              ) : row.termsDue && row.termsLine ? (
                <TermsStep line={row.termsLine} />
              ) : (
                <Button label={`Open ${row.short}`} variant="secondary" size="sm" iconRight="arrow-forward" onPress={() => router.push(href(lineHome(key)))} style={s.open} />
              )}
            </View>
          );
        })}
      </Section>

      {pending.length > 0 ? (
        <Section title="Waiting for approval" hint="StoneMarket reviews each line separately and tells you when it is decided.">
          {pending.map((row, i) => (
            <View key={row.line} style={[s.line, i > 0 && s.divided]}>
              <LineHead row={row} badge={<Badge label="Waiting for approval" tone="warning" icon="time-outline" />} />
            </View>
          ))}
        </Section>
      ) : null}

      <Section title="Sell something else too?" hint="Tick it and StoneMarket will review the request.">
        {available.length === 0 ? (
          <Text color="muted">There is no other line to ask for right now.</Text>
        ) : (
          available.map((row, i) => {
            const on = picked.includes(row.line);
            return (
              <View key={row.line} style={[s.line, i > 0 && s.divided]}>
                <CheckRow label={row.title} description={row.description} checked={on} disabled={busy} onChange={() => onToggle(row.line)} />
                {row.categories.length ? <Text variant="caption">{row.categories.join(' · ')}</Text> : null}
                {on
                  ? row.questions.map((q) => (
                      <Question key={q.key} question={q} value={answers[row.line]?.[q.key]} error={problems[row.line]?.[q.key] ?? null} disabled={busy} onChange={(value) => onAnswer(row.line, q.key, value)} />
                    ))
                  : null}
              </View>
            );
          })
        )}
      </Section>
    </>
  );
}

function LineHead({ row, badge }: { row: LineRow; badge: ReactNode }) {
  const s = useStyles();
  return (
    <View style={s.head}>
      <View style={s.headRow}>
        <Text variant="bodyStrong" style={s.flex}>
          {row.title}
        </Text>
        {badge}
      </View>
      <Text variant="caption">{row.description}</Text>
    </View>
  );
}

/** One question of a line, drawn from `ONBOARDING_LINES` (multi / single / yes-no / text). */
function Question({ question: q, value, error, disabled, onChange }: { question: LineQuestion; value: string | string[] | undefined; error: string | null; disabled: boolean; onChange: (value: string | string[] | null) => void }) {
  if (q.kind === 'text') {
    return <Input label={q.label} optional={!q.required} placeholder={q.hint} value={typeof value === 'string' ? value : ''} maxLength={q.max ?? 200} editable={!disabled} error={error} onChangeText={onChange} />;
  }
  if (q.kind === 'multi') {
    return <MultiChips label={q.label} hint={q.hint} optional={!q.required} error={error} options={q.options ?? []} value={Array.isArray(value) ? value : []} disabled={disabled} onChange={onChange} />;
  }
  return (
    <ChoiceChips
      label={q.label}
      hint={q.hint}
      optional={!q.required}
      error={error}
      options={q.kind === 'yesno' ? YES_NO : (q.options ?? [])}
      value={typeof value === 'string' ? value : null}
      clearable
      disabled={disabled}
      onChange={onChange}
    />
  );
}

/** An approved line whose current terms are not accepted yet: read, tick, accept. */
function TermsStep({ line }: { line: TermsLine }) {
  const s = useStyles();
  const text = termsOf(line);
  const accept = useAcceptLineTerms();
  const [open, setOpen] = useState(false);
  const [agree, setAgree] = useState(false);

  if (!open) {
    return (
      <Banner
        tone="warning"
        title="Accept the terms to start listing"
        message={`Read and accept the ${text.title} once before your first listing in this line.`}
        actionLabel="Read the terms"
        onAction={() => setOpen(true)}
      />
    );
  }
  return (
    <View style={s.terms}>
      <Text variant="subheading">{text.title}</Text>
      <Text variant="caption">Version {text.version}</Text>
      {text.points.map((point, i) => (
        <View key={point} style={s.point}>
          <Text variant="bodyStrong" color="brand" style={s.pointNo}>
            {i + 1}.
          </Text>
          <Text style={s.flex}>{point}</Text>
        </View>
      ))}
      <CheckRow label={`I have read and agree to the ${text.title} (v${text.version}).`} checked={agree} disabled={accept.isPending} onChange={setAgree} />
      <Button
        label="Accept and continue"
        disabled={!agree}
        loading={accept.isPending}
        onPress={() =>
          accept.mutate(line, {
            onSuccess: () => {
              haptic('success');
              showToast({ kind: 'success', message: 'Thanks — terms accepted.' });
            },
            onError: (e) => showToast({ kind: 'error', message: errorMessage(e) }),
          })
        }
      />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  content: { gap: t.spacing.xl, paddingTop: t.spacing.sm, paddingBottom: t.spacing.huge },
  flex: { flex: 1 },
  line: { gap: t.spacing.md },
  divided: { paddingTop: t.spacing.lg, borderTopWidth: 1, borderTopColor: t.colors.line },
  head: { gap: t.spacing.xs },
  headRow: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.sm },
  open: { alignSelf: 'flex-start' },
  terms: { gap: t.spacing.md, padding: t.spacing.md, borderRadius: t.radii.md, backgroundColor: t.colors.surfaceAlt },
  point: { flexDirection: 'row', gap: t.spacing.sm },
  pointNo: { width: 22 },
}));
