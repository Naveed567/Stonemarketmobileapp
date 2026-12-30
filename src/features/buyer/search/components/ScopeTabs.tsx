import { ScrollView } from 'react-native';

import { makeStyles } from '@/theme';
import { Chip } from '@/ui';

import { SCOPE_LABELS, type Scope } from '../search-model';

export interface ScopeLink {
  key: string;
  label: string;
  onPress: () => void;
}

/**
 * Search scope: Stone always; Machinery / Blocks / Supplies search in place
 * while each passes the chrome rule; Furniture / Services are links to their
 * own sections (as the web's hero tabs). Hidden when stone is the only choice.
 */
export function ScopeTabs({ scopes, scope, onScope, links }: { scopes: readonly Scope[]; scope: Scope; onScope: (scope: Scope) => void; links: readonly ScopeLink[] }) {
  const s = useStyles();
  if (scopes.length < 2 && links.length === 0) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.row} accessibilityRole="tablist" accessibilityLabel="Search in">
      {scopes.map((key) => (
        <Chip key={key} label={SCOPE_LABELS[key]} selected={key === scope} onPress={() => onScope(key)} />
      ))}
      {links.map((link) => (
        <Chip key={link.key} label={link.label} icon="arrow-forward" onPress={link.onPress} />
      ))}
    </ScrollView>
  );
}

const useStyles = makeStyles((t) => ({
  row: { gap: t.spacing.sm, alignItems: 'center', paddingHorizontal: t.layout.screenPadding },
}));
