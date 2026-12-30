import { useRouter } from 'expo-router';
import { memo } from 'react';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';

import type { PublicListing } from '@/features/listings/types';
import { haptic } from '@/lib/haptics';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { HIT_TARGET, makeStyles } from '@/theme';
import { Icon, showToast } from '@/ui';

import { useIsSaved, useToggleSaved } from '../api';
import { nextToggle } from '../saved-set';

export interface SaveButtonProps {
  listing: PublicListing;
  /**
   * - `card`: small round chip on a card photo.
   * - `overlay`: 44-pt round control on media (detail header, reels rail).
   * - `surface`: bordered 44-pt control on a white bar (detail footer).
   */
  variant?: 'card' | 'overlay' | 'surface';
  /** The detail payload's own `saved`, used until the saved list has loaded. */
  savedHint?: boolean;
  /** Offer "Undo" after removing (the Saved tab). */
  undoable?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * The heart. Signed-in buyers save / unsave at once (optimistic, undone if the
 * API refuses); guests get a toast with "Sign in" — the app never redirects by
 * itself.
 */
export const SaveButton = memo(function SaveButton({ listing, variant = 'overlay', savedHint = false, undoable = false, style }: SaveButtonProps) {
  const s = useStyles();
  const router = useRouter();
  const { saved, ready, signedIn } = useIsSaved(listing.id, savedHint);
  const toggle = useToggleSaved();
  const busy = toggle.isPending || !ready;

  const onPress = () => {
    const next = nextToggle(signedIn, saved);
    if (!next.allowed) {
      showToast({ message: 'Sign in to save listings and find them again on any device.', actionLabel: 'Sign in', onAction: () => router.push(href(appRoutes.signIn('buyer'))) });
      return;
    }
    if (busy) return;
    haptic(next.saved ? 'success' : 'light');
    toggle.mutate({ listing, saved: next.saved, undoable });
  };

  const small = variant === 'card';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={saved ? `Remove ${listing.stoneName} from saved` : `Save ${listing.stoneName}`}
      accessibilityState={{ selected: saved, busy: toggle.isPending }}
      hitSlop={small ? 8 : 6}
      onPress={onPress}
      style={({ pressed }) => [s.base, small ? s.card : s.full, variant === 'surface' ? (saved ? s.surfaceOn : s.surface) : s.overlay, pressed && s.pressed, style]}
    >
      <Icon name={saved ? 'heart' : 'heart-outline'} size={small ? 17 : 22} color={variant === 'surface' ? (saved ? 'brand' : 'ink') : 'white'} />
    </Pressable>
  );
});

const useStyles = makeStyles((t) => ({
  base: { alignItems: 'center', justifyContent: 'center' },
  card: { width: 32, height: 32, borderRadius: 16 },
  full: { width: HIT_TARGET, height: HIT_TARGET, borderRadius: HIT_TARGET / 2 },
  overlay: { backgroundColor: 'rgba(10, 27, 19, 0.55)' },
  surface: { backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.lineStrong },
  surfaceOn: { backgroundColor: t.colors.brandTint, borderWidth: 1, borderColor: t.colors.brand },
  pressed: { opacity: 0.65 },
}));
