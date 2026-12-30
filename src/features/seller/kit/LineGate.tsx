import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { api, errorMessage } from '@/api';
import { haptic } from '@/lib/haptics';
import { href } from '@/navigation/links';
import { makeStyles, useTheme } from '@/theme';
import { Button, EmptyState, Screen, Text, showToast } from '@/ui';

import { useRefreshSeller, useSeller, useSellerLines } from '../hooks';
import { lineMeta, lineTermsText, type SellerLineKey } from '../lines';
import { sellerRoutes } from '../routes';
import { CheckRow } from './Choice';
import { StackHeader } from './StackHeader';

export interface LineGateProps {
  line: SellerLineKey;
  children: ReactNode;
}

/**
 * Wraps every screen of a product line. The screens open only when the line
 * is approved for this seller AND its feature flag is on; a line with its own
 * terms (Machinery / Blocks / Services / Supplies) first shows them — read,
 * tick, accept (`POST /api/auth/line-terms`), exactly like the web's
 * `LineTermsGate`. The API enforces all of it again.
 */
export function LineGate({ line, children }: LineGateProps) {
  const s = useStyles();
  const t = useTheme();
  const router = useRouter();
  const { fresh } = useSeller();
  const { blockOf } = useSellerLines();
  const refresh = useRefreshSeller();
  const [agree, setAgree] = useState(false);
  const meta = lineMeta(line);
  const block = blockOf(line);

  const accept = useMutation({
    mutationFn: () => api.post('/api/auth/line-terms', { body: { line: meta.termsLine }, auth: 'seller' }),
    onSuccess: async () => {
      await refresh();
      haptic('success');
      showToast({ kind: 'success', message: 'Thanks — terms accepted.' });
    },
    onError: (e) => showToast({ kind: 'error', message: errorMessage(e) }),
  });

  if (!block) return <>{children}</>;

  // The stored snapshot carries no line terms — wait for `/api/auth/me` before asking for them.
  if (!fresh && block !== 'flag-off') {
    return (
      <Screen mode="fixed" header={<StackHeader title={meta.label} />}>
        <View style={s.center}>
          <ActivityIndicator color={t.colors.brand} />
        </View>
      </Screen>
    );
  }

  if (block === 'terms' && meta.termsLine) {
    const text = lineTermsText(meta.termsLine);
    return (
      <Screen
        header={<StackHeader title={text.title} subtitle={`Version ${text.version}`} />}
        footer={<Button label="Accept and continue" disabled={!agree} loading={accept.isPending} onPress={() => accept.mutate()} />}
        contentStyle={s.terms}
      >
        <Text color="muted">Read and accept these terms once before your first listing in this line.</Text>
        {text.points.map((point, i) => (
          <View key={point} style={s.point}>
            <Text variant="bodyStrong" color="brand" style={s.pointNo}>
              {i + 1}.
            </Text>
            <Text style={s.pointText}>{point}</Text>
          </View>
        ))}
        <CheckRow label={`I have read and agree to the ${text.title} (v${text.version}).`} checked={agree} onChange={setAgree} />
      </Screen>
    );
  }

  return (
    <Screen mode="fixed" header={<StackHeader title={meta.label} />}>
      {block === 'not-approved' ? (
        <EmptyState
          icon="lock-closed-outline"
          title={`${meta.label} is not on your account yet`}
          message="Ask for this product line from your account. StoneMarket approves each line separately."
          actionLabel="Product lines"
          onAction={() => router.push(href(sellerRoutes.accountLines))}
        />
      ) : block === 'not-verified' ? (
        <EmptyState
          icon="shield-checkmark-outline"
          title="Your account is not verified yet"
          message="Finish your seller profile. Once StoneMarket verifies you, this section opens."
          actionLabel="Continue setup"
          onAction={() => router.replace(href(sellerRoutes.onboarding()))}
        />
      ) : (
        <EmptyState icon="time-outline" title={`${meta.label} is not open yet`} message="This section is not available at the moment." actionLabel="Back to dashboard" onAction={() => router.replace(href(sellerRoutes.home))} />
      )}
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  terms: { gap: t.spacing.md, paddingTop: t.spacing.sm },
  point: { flexDirection: 'row', gap: t.spacing.sm },
  pointNo: { width: 22 },
  pointText: { flex: 1 },
}));
