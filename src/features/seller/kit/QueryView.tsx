import type { ReactNode } from 'react';
import { View } from 'react-native';

import { makeStyles } from '@/theme';
import { ErrorState, Skeleton } from '@/ui';

export interface QueryLike<T> {
  data: T | undefined;
  error: unknown;
  isPending: boolean;
  isFetching: boolean;
  refetch: () => Promise<unknown>;
}

export interface QueryViewProps<T> {
  query: QueryLike<T>;
  /** Placeholder while the first load runs (default: a few card-shaped skeletons). */
  skeleton?: ReactNode;
  children: (data: T) => ReactNode;
}

/**
 * Loading → skeleton, failure with nothing to show → error + retry, else the
 * content. Cached data keeps showing while a refetch fails (offline), so a
 * screen never goes blank once it has loaded.
 */
export function QueryView<T>({ query, skeleton, children }: QueryViewProps<T>) {
  if (query.data !== undefined) return <>{children(query.data)}</>;
  if (query.isPending && !query.error) return <>{skeleton ?? <ListSkeleton />}</>;
  return <ErrorState error={query.error} onRetry={() => void query.refetch()} retrying={query.isFetching} />;
}

/** Card-shaped placeholders for a list screen. */
export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  const s = useStyles();
  return (
    <View style={s.list} accessibilityLabel="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={s.row}>
          <Skeleton width={72} height={72} radius={14} />
          <View style={s.lines}>
            <Skeleton width="70%" height={16} />
            <Skeleton width="45%" height={12} />
            <Skeleton width="30%" height={12} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Placeholder for a form / detail screen. */
export function FormSkeleton() {
  const s = useStyles();
  return (
    <View style={s.list} accessibilityLabel="Loading">
      {[0, 1, 2, 3, 4].map((i) => (
        <View key={i} style={s.field}>
          <Skeleton width="35%" height={12} />
          <Skeleton height={50} radius={14} />
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  list: { gap: t.spacing.md, padding: t.layout.screenPadding },
  row: { flexDirection: 'row', gap: t.spacing.md, padding: t.spacing.md, borderRadius: t.radii.card, backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.line },
  lines: { flex: 1, gap: t.spacing.sm, justifyContent: 'center' },
  field: { gap: t.spacing.sm },
}));
