/**
 * Buyer kit — the building blocks every buyer screen shares (M2). Import from
 * '@/features/buyer/kit'. Screens of all sections are assembled from these
 * plus '@/ui'; see "Buyer kit" in CLAUDE.md.
 */
export { Section, SellerNote, SpecTable, TrustPoints } from './blocks';
export { formatDate, formatDateTime, formatStamp, formatTime, sameDay } from './dates';
export { FeedList, useFeedItems, usePagedFeed, type FeedListProps, type FeedPage } from './FeedList';
export { guestBody, guestIsValid, guestPhone, guestProblems, type GuestContact, type GuestProblems } from './guest';
export { GuestFields } from './GuestFields';
export { PhotoViewer, type PhotoViewerProps } from './PhotoViewer';
export { StackHeader, useGoBack, type StackHeaderProps } from './StackHeader';
export { useTeamContact, type TeamContact } from './support';
export { ThreadView, type ThreadMessage, type ThreadViewProps } from './ThreadView';
export { NotAvailable, VerticalGate } from './VerticalGate';
