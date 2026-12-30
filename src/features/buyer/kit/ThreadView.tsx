import { useRef, useState, type ReactElement } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { errorMessage } from '@/api';
import { makeStyles, useTheme } from '@/theme';
import { Banner, IconButton, Input, Text, showToast } from '@/ui';

import { formatDate, formatTime, sameDay } from './dates';

export interface ThreadMessage {
  id: string;
  body: string;
  /** Sent by the person holding the phone. */
  mine: boolean;
  /** Shown above the other side's bubbles ("StoneMarket", "Seller"). Never a seller's name or phone. */
  author?: string;
  createdAt: string;
}

export interface ThreadViewProps {
  messages: readonly ThreadMessage[];
  /** Scrolls above the messages: the listing summary, status, quote card … */
  header?: ReactElement | null;
  /** Sends one message; reject to keep the text in the box (the error is shown as a toast). */
  onSend: (text: string) => Promise<unknown>;
  /** A closed thread hides the composer (won / lost / closed — the API refuses new messages). */
  closed?: boolean;
  closedNote?: string;
  placeholder?: string;
  maxLength?: number;
  refreshing?: boolean;
  onRefresh?: () => void;
}

/**
 * A message thread with its composer — one look for stone, furniture and
 * supplies inquiries and for service bookings. Oldest first, day separators,
 * sticks to the newest message, composer stays above the keyboard.
 */
export function ThreadView({ messages, header, onSend, closed = false, closedNote, placeholder = 'Write a message…', maxLength = 2000, refreshing = false, onRefresh }: ThreadViewProps) {
  const s = useStyles();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<ThreadMessage>>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const send = () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    onSend(body)
      .then(() => setText(''))
      .catch((e: unknown) => showToast({ kind: 'error', message: errorMessage(e, 'Your message was not sent. Try again.') }))
      .finally(() => setSending(false));
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={s.root}>
      <FlatList
        ref={listRef}
        data={messages as ThreadMessage[]}
        keyExtractor={(m) => m.id}
        ListHeaderComponent={header ?? undefined}
        ListEmptyComponent={
          <Text color="muted" align="center" style={s.empty}>
            No messages yet.
          </Text>
        }
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={t.colors.brand} colors={[t.colors.brand]} /> : undefined}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={s.content}
        renderItem={({ item, index }) => {
          const previous = index > 0 ? messages[index - 1] : undefined;
          const newDay = !previous || !sameDay(previous.createdAt, item.createdAt);
          const showAuthor = !item.mine && !!item.author && (newDay || previous?.mine || previous?.author !== item.author);
          return (
            <View>
              {newDay ? (
                <Text variant="caption" align="center" style={s.day}>
                  {formatDate(item.createdAt)}
                </Text>
              ) : null}
              <View style={[s.bubbleRow, item.mine ? s.rowMine : s.rowTheirs]} accessible accessibilityLabel={`${item.mine ? 'You' : (item.author ?? 'Reply')}, ${formatTime(item.createdAt)}: ${item.body}`}>
                <View style={[s.bubble, item.mine ? s.mine : s.theirs]}>
                  {showAuthor ? (
                    <Text variant="caption" color="brand" style={s.author}>
                      {item.author}
                    </Text>
                  ) : null}
                  <Text color={item.mine ? 'onBrand' : 'ink'} selectable>
                    {item.body}
                  </Text>
                  <Text variant="caption" color={item.mine ? 'onBrand' : 'subtle'} style={[s.time, item.mine && s.timeMine]}>
                    {formatTime(item.createdAt)}
                  </Text>
                </View>
              </View>
            </View>
          );
        }}
      />
      {closed ? (
        <View style={[s.closed, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <Banner tone="info" icon="lock-closed-outline" message={closedNote ?? 'This conversation is closed.'} />
        </View>
      ) : (
        <View style={[s.composer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
          <Input
            value={text}
            onChangeText={setText}
            placeholder={placeholder}
            multiline
            maxLength={maxLength}
            accessibilityLabel="Message"
            containerStyle={s.inputWrap}
          />
          <IconButton icon="send" accessibilityLabel="Send message" variant="tinted" disabled={!text.trim() || sending} onPress={send} style={s.send} />
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1 },
  content: { paddingHorizontal: t.layout.screenPadding, paddingBottom: t.spacing.lg, flexGrow: 1 },
  empty: { paddingVertical: t.spacing.xxl },
  day: { marginTop: t.spacing.lg, marginBottom: t.spacing.sm },
  bubbleRow: { flexDirection: 'row', marginBottom: t.spacing.sm },
  rowMine: { justifyContent: 'flex-end' },
  rowTheirs: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '84%', paddingHorizontal: t.spacing.md + 2, paddingVertical: t.spacing.sm + 2, borderRadius: t.radii.md + 4, gap: 2 },
  mine: { backgroundColor: t.colors.brand, borderBottomRightRadius: t.radii.xs },
  theirs: { backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.line, borderBottomLeftRadius: t.radii.xs },
  author: { fontFamily: t.fonts.semibold },
  time: { alignSelf: 'flex-end', fontSize: 11, lineHeight: 14 },
  timeMine: { opacity: 0.8 },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: t.spacing.sm,
    paddingHorizontal: t.layout.screenPadding,
    paddingTop: t.spacing.sm + 2,
    borderTopWidth: 1,
    borderTopColor: t.colors.line,
    backgroundColor: t.colors.surface,
  },
  inputWrap: { flex: 1 },
  send: { marginBottom: 4 },
  closed: { paddingHorizontal: t.layout.screenPadding, paddingTop: t.spacing.md, backgroundColor: t.colors.page },
}));
