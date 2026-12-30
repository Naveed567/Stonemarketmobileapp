import { Image } from 'expo-image';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, View } from 'react-native';

import { errorMessage } from '@/api';
import { PhotoViewer } from '@/features/buyer/kit';
import { pickDocument, pickPhotos, takePhoto, type LocalFile } from '@/features/media';
import { haptic } from '@/lib/haptics';
import { makeStyles, useTheme } from '@/theme';
import { Badge, Banner, Button, Icon, IconButton, Skeleton, Text, showToast } from '@/ui';
import { DOCUMENT_LIMITS, documentRulesFor } from '@shared/seller-schema/onboarding';

import { ActionSheet, type SheetAction } from '../../kit';
import { downloadDocument, previewFile, uploadDocument, useApplyOnboarding, useDocumentFile, useRemoveDocument } from '../api';
import { DOC_STATUS_META, canRemoveDoc, documentRows, fileProblem, formatBytes, isPdf, type DocumentRow } from '../model';
import type { OnboardingData, OnboardingDoc } from '../types';

type Source = 'camera' | 'photos' | 'files';

const pickFrom = async (source: Source): Promise<LocalFile | null> => {
  if (source === 'camera') return takePhoto();
  if (source === 'photos') return (await pickPhotos(1))[0] ?? null;
  return pickDocument();
};

/* ───────────────────────── one uploaded file ───────────────────────── */

function DocTile({ doc, busy, onMenu }: { doc: OnboardingDoc; busy: boolean; onMenu: (() => void) | null }) {
  const s = useStyles();
  const t = useTheme();
  const pdf = isPdf(doc);
  // Private bytes: fetched with the bearer header into a temporary file (never a public URL).
  const file = useDocumentFile(doc, !pdf);
  const [viewing, setViewing] = useState(false);
  const [opening, setOpening] = useState(false);
  const meta = DOC_STATUS_META[doc.status] ?? DOC_STATUS_META.pending;

  const open = async () => {
    if (!pdf) {
      if (file.data) setViewing(true);
      else if (file.isError) void file.refetch();
      return;
    }
    if (opening) return;
    setOpening(true);
    try {
      const uri = await downloadDocument(doc);
      if (!(await previewFile(uri, doc.mime, doc.kindLabel))) showToast({ kind: 'info', message: 'No app on this phone can open a PDF. The file is saved with your application.' });
    } catch (e) {
      showToast({ kind: 'error', message: errorMessage(e, 'Could not open this file.') });
    } finally {
      setOpening(false);
    }
  };

  return (
    <View style={[s.tile, busy && s.dim]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Open ${doc.kindLabel}${pdf ? ' (PDF)' : ''}`} onPress={() => void open()} style={({ pressed }) => [s.thumb, pressed && s.dim]}>
        {pdf ? (
          opening ? (
            <ActivityIndicator color={t.colors.brand} />
          ) : (
            <Icon name="document-text-outline" size={26} color="muted" />
          )
        ) : file.data ? (
          <Image source={{ uri: file.data }} style={s.thumbImage} contentFit="cover" cachePolicy="none" accessibilityIgnoresInvertColors />
        ) : file.isError ? (
          <Icon name="refresh" size={22} color="muted" />
        ) : (
          <Skeleton width={56} height={56} radius={10} />
        )}
      </Pressable>
      <View style={s.tileTexts}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {doc.fileName || doc.kindLabel}
        </Text>
        <View style={s.tileMeta}>
          <Badge label={meta.label} tone={meta.tone} />
          <Text variant="caption">{[pdf ? 'PDF' : 'Photo', formatBytes(doc.size)].filter(Boolean).join(' · ')}</Text>
        </View>
        {doc.status === 'rejected' && doc.rejectReason ? (
          <Text variant="caption" color="danger">
            {doc.rejectReason}
          </Text>
        ) : null}
      </View>
      {busy ? <ActivityIndicator color={t.colors.brand} /> : onMenu ? <IconButton icon="ellipsis-vertical" accessibilityLabel={`Options for ${doc.fileName || doc.kindLabel}`} onPress={onMenu} /> : null}
      {!pdf && file.data ? <PhotoViewer visible={viewing} photos={[file.data]} title={doc.kindLabel} onClose={() => setViewing(false)} /> : null}
    </View>
  );
}

/* ───────────────────────── one document kind ───────────────────────── */

interface Pending {
  file: LocalFile;
  /** 0–100. */
  progress: number;
  error: string | null;
  /** The file this upload replaces (removed once the new one is in). */
  replacing: OnboardingDoc | null;
}

function KindCard({ row, canUpload, locked }: { row: DocumentRow; canUpload: boolean; locked: boolean }) {
  const s = useStyles();
  const apply = useApplyOnboarding();
  const remove = useRemoveDocument();
  const [pending, setPending] = useState<Pending | null>(null);
  const [menu, setMenu] = useState<OnboardingDoc | null>(null);
  const [replacing, setReplacing] = useState<OnboardingDoc | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const busy = !!pending && !pending.error;
  // "Replace" frees its own slot, so a full row can still replace.
  const canAdd = canUpload && (!row.full || !!replacing);

  const send = async (file: LocalFile, replaces: OnboardingDoc | null) => {
    let old = replaces;
    setPending({ file, progress: 0, error: null, replacing: old });
    try {
      if (old && row.full) {
        // No free slot: the old file has to go first.
        await remove.mutateAsync(old.id);
        old = null;
        setPending((cur) => (cur && cur.file === file ? { ...cur, replacing: null } : cur));
      }
      apply(await uploadDocument(row.kind, file, (progress) => setPending((cur) => (cur && cur.file === file ? { ...cur, progress } : cur))));
    } catch (e) {
      setPending((cur) => (cur && cur.file === file ? { ...cur, error: errorMessage(e, 'Upload failed — check your connection.') } : cur));
      return;
    }
    setPending(null);
    haptic('success');
    if (!old) return showToast({ kind: 'success', message: 'Uploaded.' });
    try {
      await remove.mutateAsync(old.id);
      showToast({ kind: 'success', message: 'Replaced.' });
    } catch (e) {
      showToast({ kind: 'error', message: `The new file is uploaded, but the old one could not be removed. ${errorMessage(e, '')}`.trim() });
    }
  };

  const add = async (source: Source) => {
    if (busy) return;
    const file = await pickFrom(source);
    if (!file) return;
    const problem = fileProblem(file);
    if (problem) {
      haptic('warning');
      return showToast({ kind: 'error', message: problem });
    }
    const old = replacing;
    setReplacing(null);
    await send(file, old);
  };

  const confirmRemove = (doc: OnboardingDoc) =>
    Alert.alert('Remove this file?', `${doc.fileName || doc.kindLabel} will be deleted from your application.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          setRemovingId(doc.id);
          remove
            .mutateAsync(doc.id)
            .then(() => showToast({ kind: 'success', message: 'Removed.' }))
            .catch((e: unknown) => showToast({ kind: 'error', message: errorMessage(e, 'Could not remove this file.') }))
            .finally(() => setRemovingId(null));
        },
      },
    ]);

  const actions: SheetAction[] = menu
    ? [
        { key: 'replace', label: 'Replace with a new file', icon: 'swap-horizontal-outline', disabled: !canUpload || busy, onPress: () => setReplacing(menu) },
        { key: 'remove', label: 'Remove', icon: 'trash-outline', tone: 'danger', onPress: () => confirmRemove(menu) },
      ]
    : [];

  return (
    <View style={s.card}>
      <View style={s.cardHead}>
        <Text variant="bodyStrong" style={s.cardTitle}>
          {row.label}
        </Text>
        <Badge label={row.tag} tone={row.tag === 'Optional' ? 'neutral' : 'brand'} />
      </View>

      {row.docs.map((d) => (
        <DocTile key={d.id} doc={d} busy={removingId === d.id || (busy && pending?.replacing?.id === d.id)} onMenu={canRemoveDoc(d, locked) && !busy ? () => setMenu(d) : null} />
      ))}

      {pending ? (
        <View style={[s.tile, pending.error ? s.tileError : null]}>
          <View style={s.thumb}>
            {pending.file.mimeType.startsWith('image/') ? (
              // The picked file on this device — shown while it uploads.
              <Image source={{ uri: pending.file.uri }} style={s.thumbImage} contentFit="cover" cachePolicy="none" />
            ) : (
              <Icon name="document-text-outline" size={26} color="muted" />
            )}
          </View>
          <View style={s.tileTexts}>
            <Text variant="bodyStrong" numberOfLines={1}>
              {pending.file.name || row.label}
            </Text>
            {pending.error ? (
              <Text variant="caption" color="danger" accessibilityRole="alert">
                {pending.error}
              </Text>
            ) : (
              <>
                <View style={s.track} accessible accessibilityRole="progressbar" accessibilityLabel="Upload progress" accessibilityValue={{ min: 0, max: 100, now: pending.progress }}>
                  <View style={[s.fill, { width: `${Math.max(4, pending.progress)}%` }]} />
                </View>
                <Text variant="caption">{pending.progress >= 100 ? 'Checking the file…' : `Uploading ${pending.progress}%`}</Text>
              </>
            )}
          </View>
          {pending.error ? (
            <View style={s.pendingActions}>
              <IconButton icon="refresh" accessibilityLabel="Try the upload again" color="brand" onPress={() => void send(pending.file, pending.replacing)} />
              <IconButton icon="close" accessibilityLabel="Discard this file" onPress={() => setPending(null)} />
            </View>
          ) : null}
        </View>
      ) : null}

      {replacing ? <Banner tone="info" message={`Choose the new file for “${replacing.fileName || replacing.kindLabel}”.`} actionLabel="Cancel" onAction={() => setReplacing(null)} /> : null}

      {canAdd ? (
        <View style={s.buttons}>
          <Button label="Take photo" icon="camera-outline" variant="secondary" size="sm" disabled={busy} onPress={() => void add('camera')} />
          <Button label="Photos" icon="images-outline" variant="secondary" size="sm" disabled={busy} onPress={() => void add('photos')} />
          <Button label="PDF or file" icon="document-attach-outline" variant="secondary" size="sm" disabled={busy} onPress={() => void add('files')} />
        </View>
      ) : canUpload && row.full ? (
        <Text variant="caption">Up to {DOCUMENT_LIMITS.perKind} files for this document — remove one to add another.</Text>
      ) : null}

      <ActionSheet visible={!!menu} title={menu?.fileName || menu?.kindLabel} actions={actions} onClose={() => setMenu(null)} />
    </View>
  );
}

/* ───────────────────────── the step ───────────────────────── */

export interface DocumentsStepProps {
  data: OnboardingData;
  /** The API takes uploads while the application is pending (also after it is sent). */
  canUpload: boolean;
  /** Sent: files can be added but not removed. */
  locked: boolean;
}

/**
 * Step 3 — verification documents. Camera, photo library or a PDF from Files;
 * one multipart request per file with progress; private previews.
 */
export function DocumentsStep({ data, canUpload, locked }: DocumentsStepProps) {
  const s = useStyles();
  const country = data.profile?.country ?? 'PK';
  const rule = documentRulesFor(country);
  return (
    <View style={s.root}>
      <Banner
        tone="info"
        icon="lock-closed-outline"
        title={`We need: ${rule.ask}.`}
        message={`Documents are private — only the StoneMarket team sees them, to confirm your business. Buyers never do.${rule.anyOf.length > 1 ? ' Upload one option.' : ''} JPG, PNG or PDF, up to 10 MB each.`}
      />
      {locked && canUpload ? <Banner tone="warning" message="Your application is with our team. You can still upload a new file if one was not accepted." /> : null}
      {documentRows(country, data.documents).map((row) => (
        <KindCard key={row.kind} row={row} canUpload={canUpload} locked={locked} />
      ))}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { gap: t.spacing.md },
  card: { gap: t.spacing.md, padding: t.spacing.lg, borderRadius: t.radii.card, borderWidth: 1, borderColor: t.colors.line, backgroundColor: t.colors.surface },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  cardTitle: { flex: 1 },
  tile: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, padding: t.spacing.sm, borderRadius: t.radii.md, borderWidth: 1, borderColor: t.colors.line, backgroundColor: t.colors.page },
  tileError: { borderColor: t.colors.danger, backgroundColor: t.colors.dangerTint },
  dim: { opacity: 0.5 },
  thumb: { width: 56, height: 56, borderRadius: t.radii.sm, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: t.colors.surfaceAlt },
  thumbImage: { width: 56, height: 56 },
  tileTexts: { flex: 1, gap: 4 },
  tileMeta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.spacing.sm },
  track: { height: 6, borderRadius: 3, backgroundColor: t.colors.surfaceAlt, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: t.colors.brand },
  pendingActions: { flexDirection: 'row' },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
}));
