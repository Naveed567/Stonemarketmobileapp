import { useMutation, useQueryClient } from '@tanstack/react-query';
import { View } from 'react-native';

import { errorMessage } from '@/api';
import { useIsSignedIn, type Role } from '@/session';
import { makeStyles } from '@/theme';
import { AppRefreshControl, Banner, Card, Divider, ErrorState, Select, Skeleton, Text, showToast, usePullToRefresh } from '@/ui';

import { accountKeys, savePreferences, usePreferences } from '../api';
import { AccountFrame, useAccountRole } from '../components/AccountFrame';
import { AppSwitch, SwitchRow } from '../components/SwitchRow';
import { CHANNELS, DEFAULT_QUIET_HOURS, applyPreferencesPatch, channelReach, groupEvents, inversePatch, quietHoursProblem, timeOptions } from '../logic/prefs';
import type { Channel, PrefEvent, Preferences, PreferencesPatch, QuietHours } from '../types';

/**
 * Notification settings (`/account/notifications`): one switch per event and
 * channel, the push switch and quiet hours. Every change is saved on its own
 * (optimistic; put back when the save fails).
 */
export function NotificationSettingsScreen({ role: roleProp }: { role?: Role }) {
  const s = useStyles();
  const role = useAccountRole(roleProp);
  const signedIn = useIsSignedIn(role);
  const query = usePreferences(role, signedIn);
  const refresh = usePullToRefresh(query.refetch);
  const queryClient = useQueryClient();
  const key = accountKeys.preferences(role);
  const mutationKey = ['account', 'save-preferences', role] as const;

  const save = useMutation({
    mutationKey,
    mutationFn: (patch: PreferencesPatch) => savePreferences(role, patch),
    onMutate: async (patch) => {
      await queryClient.cancelQueries({ queryKey: key });
      const before = queryClient.getQueryData<Preferences>(key);
      if (!before) return { undo: null };
      queryClient.setQueryData<Preferences>(key, applyPreferencesPatch(before, patch));
      return { undo: inversePatch(before, patch) };
    },
    onError: (error, _patch, context) => {
      const undo = context?.undo;
      if (undo) queryClient.setQueryData<Preferences>(key, (current) => (current ? applyPreferencesPatch(current, undo) : current));
      showToast({ kind: 'error', message: errorMessage(error, 'That setting could not be saved.') });
    },
    onSuccess: (saved) => {
      // several switches may be in flight — take the server's copy only from the last one
      if (queryClient.isMutating({ mutationKey }) <= 1 && Array.isArray(saved?.events)) queryClient.setQueryData<Preferences>(key, saved);
    },
  });

  const prefs = query.data;

  return (
    <AccountFrame
      role={role}
      title="Notification settings"
      guest={{ icon: 'notifications-outline', title: 'Sign in to choose your notifications', message: 'Decide how StoneMarket tells you about your inquiries, orders and account.' }}
      refreshControl={<AppRefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />}
    >
      {!signedIn ? null : prefs ? (
        <PreferencesView prefs={prefs} onChange={(patch) => save.mutate(patch)} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} retrying={query.isFetching} />
      ) : (
        <View style={s.skeleton} accessibilityLabel="Loading" accessibilityRole="progressbar">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} height={132} radius={20} />
          ))}
        </View>
      )}
    </AccountFrame>
  );
}

function PreferencesView({ prefs, onChange }: { prefs: Preferences; onChange: (patch: PreferencesPatch) => void }) {
  const s = useStyles();
  const reach = channelReach(prefs);
  const groups = groupEvents(prefs.events);
  const reachNotes = [reach.email, reach.sms].filter((note): note is string => !!note);
  const quiet: QuietHours | null = prefs.quietHours ? { ...DEFAULT_QUIET_HOURS, ...prefs.quietHours } : null;

  const setQuiet = (next: QuietHours) => {
    const problem = quietHoursProblem(next);
    if (problem) showToast({ kind: 'error', message: problem });
    else onChange({ quietHours: next });
  };

  return (
    <>
      <Text color="muted">Choose how StoneMarket tells you about your inquiries, orders and account. Changes are saved as you make them.</Text>

      {prefs.push ? (
        <Card style={s.card}>
          <SwitchRow
            title="Push notifications on this account"
            subtitle={
              prefs.push.available
                ? 'Alerts on your phone for everything you get in the app.'
                : 'Push notifications are not switched on yet. Your choice is kept and applies as soon as they are.'
            }
            value={prefs.push.enabled}
            onValueChange={(value) => onChange({ push: value })}
          />
        </Card>
      ) : null}

      {reachNotes.length ? <Banner tone="info" message={`${reachNotes.join(' ')} Those switches are off until then; your saved choices are kept.`} /> : null}

      {groups.map(({ group, events }) => (
        <View key={group} style={s.group}>
          <Text variant="overline" style={s.groupTitle}>
            {group}
          </Text>
          <Card padded={false}>
            {events.map((event, index) => (
              <View key={event.key}>
                {index > 0 ? <Divider /> : null}
                <EventRow event={event} reach={reach} onChange={onChange} />
              </View>
            ))}
          </Card>
        </View>
      ))}

      {quiet ? (
        <View style={s.group}>
          <Text variant="overline" style={s.groupTitle}>
            Quiet hours
          </Text>
          <Card style={s.card}>
            <SwitchRow
              title="Quiet hours for SMS"
              subtitle="Pakistan time. SMS waits until the quiet hours end; in-app and email are not delayed."
              value={quiet.enabled}
              onValueChange={(enabled) => setQuiet({ ...quiet, enabled })}
            />
            <View style={s.times}>
              <View style={s.time}>
                <Select label="From" title="Quiet hours start" value={quiet.start} options={timeOptions(quiet.start)} disabled={!quiet.enabled} onChange={(start) => setQuiet({ ...quiet, start })} />
              </View>
              <View style={s.time}>
                <Select label="Until" title="Quiet hours end" value={quiet.end} options={timeOptions(quiet.end)} disabled={!quiet.enabled} onChange={(end) => setQuiet({ ...quiet, end })} />
              </View>
            </View>
          </Card>
        </View>
      ) : null}
    </>
  );
}

function EventRow({ event, reach, onChange }: { event: PrefEvent; reach: Record<Channel, string | null>; onChange: (patch: PreferencesPatch) => void }) {
  const s = useStyles();
  return (
    <View style={s.event}>
      <Text variant="bodyStrong">{event.label}</Text>
      {event.description ? <Text variant="caption">{event.description}</Text> : null}
      <View style={s.channels}>
        {CHANNELS.map((channel) => {
          const blocked = reach[channel.key];
          return (
            <View key={channel.key} style={s.channel}>
              <Text variant="label" color={blocked ? 'subtle' : 'muted'}>
                {channel.label}
              </Text>
              <AppSwitch
                accessibilityLabel={`${event.label}: ${channel.label}${blocked ? `. ${blocked}` : ''}`}
                value={!blocked && !!event.channels[channel.key]}
                disabled={!!blocked}
                onValueChange={(value) => onChange({ prefs: { [event.key]: { [channel.key]: value } } })}
              />
            </View>
          );
        })}
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  skeleton: { gap: t.spacing.md },
  card: { gap: t.spacing.md },
  group: { gap: t.spacing.sm },
  groupTitle: { marginLeft: t.spacing.xs },
  event: { padding: t.spacing.lg, gap: t.spacing.xs },
  channels: { flexDirection: 'row', marginTop: t.spacing.sm },
  channel: { flex: 1, alignItems: 'flex-start', gap: 2 },
  times: { flexDirection: 'row', gap: t.spacing.md },
  time: { flex: 1 },
}));
