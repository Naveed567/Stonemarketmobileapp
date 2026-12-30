import { useState } from 'react';
import { View } from 'react-native';

import { makeStyles } from '@/theme';
import { Banner, Button, Input, Text } from '@/ui';

import { formatDateTime } from './format';

export interface ThreadMessage {
  id: string;
  /** Who wrote it: buyer | seller | admin (StoneMarket) | provider … */
  sender: string;
  body: string;
  createdAt: string;
}

export interface ThreadProps {
  messages: readonly ThreadMessage[];
  /** The sender value that is "me" (right-aligned bubbles). */
  me: string;
  /** Names for the other senders. The buyer is only ever "Buyer" — never a name or a number. */
  senderLabels?: Record<string, string>;
  /** Why the composer is hidden (thread closed, not forwarded yet); undefined = open. */
  closedReason?: string | null;
  onSend?: (body: string) => Promise<unknown>;
  sending?: boolean;
  maxLength?: number;
  placeholder?: string;
}

const DEFAULT_LABELS: Record<string, string> = { buyer: 'Buyer', seller: 'You', admin: 'StoneMarket', provider: 'You' };

/** A message thread with a composer. The parent screen scrolls; this renders the bubbles + the input. */
export function Thread({ messages, me, senderLabels, closedReason, onSend, sending, maxLength = 2000, placeholder = 'Write a message…' }: ThreadProps) {
  const s = useStyles();
  const [draft, setDraft] = useState('');
  const labels = { ...DEFAULT_LABELS, ...senderLabels };
  const send = async () => {
    const body = draft.trim();
    if (!body || !onSend) return;
    try {
      await onSend(body);
      setDraft('');
    } catch {
      // the caller shows the error; keep the draft
    }
  };
  return (
    <View style={s.root}>
      {messages.length === 0 ? (
        <Text color="muted" align="center" style={s.empty}>
          No messages yet.
        </Text>
      ) : null}
      {messages.map((m) => {
        const mine = m.sender === me;
        const team = m.sender === 'admin';
        return (
          <View key={m.id} style={[s.bubbleRow, mine && s.bubbleRowMine]}>
            <View style={[s.bubble, mine ? s.bubbleMine : team ? s.bubbleTeam : s.bubbleOther]} accessibilityLabel={`${mine ? 'You' : (labels[m.sender] ?? m.sender)}: ${m.body}`}>
              {!mine ? (
                <Text variant="caption" color={team ? 'brand' : 'muted'} style={s.sender}>
                  {labels[m.sender] ?? m.sender}
                </Text>
              ) : null}
              <Text color={mine ? 'onBrand' : 'ink'} selectable>
                {m.body}
              </Text>
              <Text variant="caption" color={mine ? 'onBrand' : 'subtle'} style={s.time}>
                {formatDateTime(m.createdAt)}
              </Text>
            </View>
          </View>
        );
      })}
      {closedReason ? (
        <Banner tone="info" message={closedReason} />
      ) : onSend ? (
        <View style={s.composer}>
          <Input value={draft} onChangeText={setDraft} placeholder={placeholder} multiline maxLength={maxLength} containerStyle={s.input} />
          <Button label="Send" icon="send" size="sm" fullWidth={false} loading={sending} disabled={!draft.trim()} onPress={() => void send()} style={s.send} />
        </View>
      ) : null}
    </View>
  );
}

export interface TimelineEntry {
  key: string;
  title: string;
  note?: string | null;
  at?: string | null;
}

/** Status history, newest last (orders, bookings). */
export function Timeline({ entries }: { entries: readonly TimelineEntry[] }) {
  const s = useStyles();
  return (
    <View style={s.timeline}>
      {entries.map((e, i) => (
        <View key={e.key} style={s.step}>
          <View style={s.rail}>
            <View style={[s.dot, i === entries.length - 1 && s.dotCurrent]} />
            {i < entries.length - 1 ? <View style={s.line} /> : null}
          </View>
          <View style={s.stepBody}>
            <Text variant="bodyStrong">{e.title}</Text>
            {e.note ? <Text color="muted">{e.note}</Text> : null}
            {e.at ? <Text variant="caption">{formatDateTime(e.at)}</Text> : null}
          </View>
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { gap: t.spacing.sm },
  empty: { paddingVertical: t.spacing.xl },
  bubbleRow: { flexDirection: 'row', justifyContent: 'flex-start' },
  bubbleRowMine: { justifyContent: 'flex-end' },
  bubble: { maxWidth: '86%', gap: 2, paddingHorizontal: t.spacing.md, paddingVertical: t.spacing.sm + 2, borderRadius: t.radii.md },
  bubbleMine: { backgroundColor: t.colors.brand, borderBottomRightRadius: 4 },
  bubbleOther: { backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.line, borderBottomLeftRadius: 4 },
  bubbleTeam: { backgroundColor: t.colors.brandTint, borderBottomLeftRadius: 4 },
  sender: { fontFamily: t.fonts.semibold },
  time: { alignSelf: 'flex-end', opacity: 0.85 },
  composer: { gap: t.spacing.sm, marginTop: t.spacing.sm },
  input: { flex: 1 },
  send: { alignSelf: 'flex-end' },
  timeline: { gap: 0 },
  step: { flexDirection: 'row', gap: t.spacing.md },
  rail: { width: 16, alignItems: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5, marginTop: 6, backgroundColor: t.colors.lineStrong },
  dotCurrent: { backgroundColor: t.colors.brand },
  line: { flex: 1, width: 2, backgroundColor: t.colors.line, marginVertical: 2 },
  stepBody: { flex: 1, gap: 2, paddingBottom: t.spacing.lg },
}));
