import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, View, type TextInputInstance } from 'react-native';

import { nodeBySlug } from '@shared/catalog-schema';

import { useVisibleVerticals } from '@/config/hooks';
import { useListingCities } from '@/features/listings/api';
import { useCityStore } from '@/features/listings/city-store';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { makeStyles } from '@/theme';
import { IconButton, Input, PickerSheet, Screen, type SelectOption } from '@/ui';

import { ChipBar } from '../components/ChipBar';
import { FilterSheet } from '../components/FilterSheet';
import { ScopeTabs, type ScopeLink } from '../components/ScopeTabs';
import { SectionResults } from '../components/SectionResults';
import { StoneResults } from '../components/StoneResults';
import { SuggestPanel } from '../components/SuggestPanel';
import { useRecentSearches } from '../recent-store';
import {
  SORTS,
  SORT_LABELS,
  activeChips,
  adoptLinkCity,
  applyFilterDraft,
  clearFilters,
  effectiveCity,
  followMemory,
  parseSearchParams,
  pickCity,
  removeChip,
  scopesFor,
  searchParamsPatch,
  withKeyword,
  type ChipKey,
  type ParamsLike,
  type Scope,
  type SearchState,
  type Sort,
} from '../search-model';

const ALL_CITIES = '__all__';
const SORT_OPTIONS: SelectOption<Sort>[] = SORTS.map((value) => ({ value, label: SORT_LABELS[value] }));
const PLACEHOLDER: Record<Scope, string> = {
  stone: 'Search marble, granite, onyx…',
  machinery: 'Search machinery',
  blocks: 'Search blocks',
  supplies: 'Search supplies',
};

/**
 * Buyer Search — the web's /search in one screen. The route parameters ARE the
 * state (`search-model.ts`): `appRoutes.search({ q, node, city })` and an
 * incoming `/search?…` link open it with the same keyword, filters, scope and
 * city mode, and every change is written back with `setParams`.
 *
 *   box focused  → suggestions / recent searches cover the results
 *   Stone        → filter sheet, sort, removable chips, city fallback rules
 *   other scopes → keyword results of Machinery / Blocks / Supplies (chrome rule)
 */
export function SearchScreen() {
  const s = useStyles();
  const router = useRouter();
  // `router.setParams` writes to whichever screen has focus; this one stays mounted behind
  // the other tabs and follows the remembered city, so it writes to its own route.
  const navigation = useNavigation<{ setParams: (params: Record<string, string | undefined>) => void }>();
  const params = useLocalSearchParams() as ParamsLike;
  const visible = useVisibleVerticals();
  const scopes = useMemo(() => scopesFor(visible), [visible]);
  const state = useMemo(() => parseSearchParams(params, scopes), [params, scopes]);
  const write = useCallback((next: SearchState) => navigation.setParams(searchParamsPatch(next)), [navigation]);

  /* ───────── City: the link's mode over the remembered city ───────── */
  const memory = useCityStore((store) => store.city);
  const hydrated = useCityStore((store) => store.hydrated);
  const setMemory = useCityStore((store) => store.setCity);
  const city = effectiveCity(state, memory);
  const cities = useListingCities();

  // A link that names a city: the memory takes it and the route goes back to inheriting.
  useEffect(() => {
    const linked = adoptLinkCity(state);
    if (!linked) return;
    setMemory(linked.memory);
    write(linked.state);
  }, [state, setMemory, write]);

  // The buyer changed the city somewhere else (Home's pill): "all cities" from a link gives way to it.
  const seen = useRef({ memory, hydrated });
  useEffect(() => {
    const before = seen.current;
    seen.current = { memory, hydrated };
    if (!before.hydrated || before.memory === memory) return; // the start-up read is not the buyer
    const next = followMemory(state, memory);
    if (next !== state) write(next);
  }, [memory, hydrated, state, write]);

  /* ───────── Keyword box ───────── */
  const input = useRef<TextInputInstance>(null);
  const [text, setText] = useState(state.q);
  const [editing, setEditing] = useState(false);
  // A link (or a category screen) can change the keyword while the tab stays mounted: the box follows it.
  const [seenQ, setSeenQ] = useState(state.q);
  if (seenQ !== state.q) {
    setSeenQ(state.q);
    setText(state.q);
  }

  const loadRecents = useRecentSearches((store) => store.load);
  const remember = useRecentSearches((store) => store.add);
  useEffect(() => loadRecents(), [loadRecents]);

  const search = (term: string, everywhere = false) => {
    const next = withKeyword(state, term, everywhere);
    setText(next.q);
    setEditing(false);
    input.current?.blur();
    if (next.q) remember(next.q);
    write(next);
  };
  const cancel = () => {
    setText(state.q);
    setEditing(false);
    input.current?.blur();
  };
  // Android's Back hides the keyboard without taking the focus away: what was typed becomes the search.
  useEffect(() => {
    if (!editing) return undefined;
    const subscription = Keyboard.addListener('keyboardDidHide', () => search(text));
    return () => subscription.remove();
  });

  /* ───────── Chips, pickers, filter sheet ───────── */
  const [sheet, setSheet] = useState<'filters' | 'city' | 'sort' | null>(null);
  const stone = state.scope === 'stone';
  const nodeLabel = state.node ? (nodeBySlug(state.node)?.label ?? null) : null;
  const chips = activeChips(state, { city, withCity: state.scope !== 'blocks', nodeLabel }).filter((chip) => stone || chip.key === 'city');

  const cityOptions = useMemo(() => {
    const names = new Set(cities.data ?? []);
    for (const name of [memory, city]) if (name) names.add(name); // the buyer's city stays selectable without stock
    return [{ value: ALL_CITIES, label: 'All cities' }, ...[...names].sort((a, b) => a.localeCompare(b)).map((name) => ({ value: name, label: name }))];
  }, [cities.data, memory, city]);

  const chooseCity = (value: string) => {
    const picked = pickCity(state, value === ALL_CITIES ? null : value);
    setMemory(picked.memory);
    write(picked.state);
  };
  const remove = (key: ChipKey) => {
    const removed = removeChip(state, key);
    if (removed.clearMemory) setMemory(null);
    write(removed.state);
  };
  const allCities = () => write({ ...withKeyword(state, state.q), city: 'all' });

  const links: ScopeLink[] = [
    ...(visible.furniture ? [{ key: 'furniture', label: 'Furniture', onPress: () => router.push(href(appRoutes.furniture())) }] : []),
    ...(visible.services ? [{ key: 'services', label: 'Services', onPress: () => router.push(href(appRoutes.services())) }] : []),
  ];

  return (
    <Screen
      mode="fixed"
      edges={['top']}
      header={
        <View style={[s.header, editing && s.headerEditing]}>
          <View style={s.searchRow}>
            {editing ? <IconButton icon="arrow-back" accessibilityLabel="Cancel search" onPress={cancel} style={s.back} /> : null}
            <Input
              ref={input}
              placeholder={PLACEHOLDER[state.scope]}
              icon="search"
              value={text}
              onChangeText={setText}
              onFocus={() => setEditing(true)}
              onSubmitEditing={() => search(text)}
              returnKeyType="search"
              autoCorrect={false}
              autoCapitalize="none"
              maxLength={120}
              accessibilityLabel={PLACEHOLDER[state.scope].replace('…', '')}
              containerStyle={s.input}
              right={
                text ? (
                  <IconButton
                    icon="close-circle"
                    accessibilityLabel="Clear search"
                    color="subtle"
                    style={s.clear}
                    onPress={() => {
                      setText('');
                      if (editing) return;
                      if (state.q) write(withKeyword(state, ''));
                      input.current?.focus();
                    }}
                  />
                ) : null
              }
            />
          </View>
          {editing ? null : (
            <>
              <ScopeTabs scopes={scopes} scope={state.scope} links={links} onScope={(scope) => write({ ...withKeyword(state, state.q), scope })} />
              <ChipBar
                showFilters={stone}
                showCity={state.scope !== 'blocks'}
                city={city}
                sort={state.sort ?? 'relevance'}
                chips={chips}
                onFilters={() => setSheet('filters')}
                onCity={() => setSheet('city')}
                onSort={() => setSheet('sort')}
                onRemove={remove}
                onClearAll={() => write(clearFilters(state))}
              />
            </>
          )}
        </View>
      }
    >
      <View style={s.body}>
        <View style={s.body} accessibilityElementsHidden={editing} importantForAccessibility={editing ? 'no-hide-descendants' : 'auto'}>
          {state.scope === 'stone' ? (
            <StoneResults state={state} city={city} memory={memory} onAllCities={allCities} onCityOnly={() => write({ ...state, strict: true })} onClearFilters={() => write(clearFilters(state))} />
          ) : (
            <SectionResults key={state.scope} scope={state.scope} q={state.q} city={city} />
          )}
        </View>
        {editing ? <SuggestPanel text={text} city={state.scope === 'blocks' ? '' : city} suggest={stone} onPick={(term) => search(term)} onAllCities={(term) => search(term, true)} /> : null}
      </View>

      {sheet === 'filters' ? (
        <FilterSheet
          state={state}
          city={city}
          cities={cities.data ?? []}
          onClose={() => setSheet(null)}
          onApply={(draft, chosen) => {
            setSheet(null);
            const applied = applyFilterDraft(state, draft, city, chosen);
            if (applied.memory !== undefined) setMemory(applied.memory);
            write(applied.state);
          }}
        />
      ) : null}
      <PickerSheet
        visible={sheet === 'city'}
        title="Show listings in"
        options={cityOptions}
        value={city || ALL_CITIES}
        onClose={() => setSheet(null)}
        onChange={(value) => {
          setSheet(null);
          chooseCity(value);
        }}
      />
      <PickerSheet
        visible={sheet === 'sort'}
        title="Sort by"
        options={SORT_OPTIONS}
        value={state.sort ?? 'relevance'}
        searchable={false}
        onClose={() => setSheet(null)}
        onChange={(value) => {
          setSheet(null);
          write({ ...state, sort: value === 'relevance' ? undefined : value });
        }}
      />
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  header: { paddingTop: t.spacing.md, gap: t.spacing.md },
  headerEditing: { paddingBottom: t.spacing.sm },
  searchRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: t.layout.screenPadding },
  back: { marginLeft: -10, marginRight: t.spacing.xs },
  input: { flex: 1 },
  clear: { marginRight: -10 },
  body: { flex: 1 },
}));
