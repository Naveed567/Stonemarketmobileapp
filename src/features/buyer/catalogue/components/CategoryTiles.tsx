import { useRouter } from 'expo-router';
import { memo } from 'react';
import { Pressable, View } from 'react-native';

import type { CatalogTreeNode } from '@shared/catalog-schema';

import { href } from '@/navigation/links';
import { makeStyles } from '@/theme';
import { Icon, Text } from '@/ui';

import { categoryTarget, tileCaption } from '../targets';

const Tile = memo(function Tile({ node, onOpen }: { node: CatalogTreeNode; onOpen: (node: CatalogTreeNode) => void }) {
  const s = useStyles();
  const caption = tileCaption(node.vertical, node.count);
  const empty = node.count !== undefined && node.count < 1;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={caption ? `${node.label}, ${caption}` : node.label}
      onPress={() => onOpen(node)}
      style={({ pressed }) => [s.tile, empty && s.tileEmpty, pressed && s.pressed]}
    >
      <View style={s.texts}>
        <Text variant="bodyStrong" color={empty ? 'muted' : 'ink'} numberOfLines={2}>
          {node.label}
        </Text>
        {caption ? (
          <Text variant="caption" color={empty ? 'subtle' : 'muted'} numberOfLines={1}>
            {caption}
          </Text>
        ) : null}
      </View>
      <Icon name="chevron-forward" size={16} color={empty ? 'subtle' : 'muted'} />
    </Pressable>
  );
});

/**
 * Category tiles (hub + category screens): label and live count. A node with
 * nothing live stays a link but reads muted ("No listings yet"). Each tile
 * leads where `categoryTarget` says: the category screen, or the section's own screen.
 */
export function CategoryTiles({ nodes }: { nodes: readonly CatalogTreeNode[] }) {
  const s = useStyles();
  const router = useRouter();
  const open = (node: CatalogTreeNode) => router.push(href(categoryTarget(node).path));
  return (
    <View style={s.grid}>
      {nodes.map((node) => (
        <View key={node.key} style={s.cell}>
          <Tile node={node} onOpen={open} />
        </View>
      ))}
    </View>
  );
}

const GAP = 10;

const useStyles = makeStyles((t) => ({
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -GAP / 2, rowGap: GAP },
  cell: { width: '50%', paddingHorizontal: GAP / 2 },
  tile: {
    flex: 1,
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingHorizontal: t.spacing.md + 2,
    paddingVertical: t.spacing.md,
    borderRadius: t.radii.md + 2,
    borderWidth: 1,
    borderColor: t.colors.line,
    backgroundColor: t.colors.surface,
  },
  tileEmpty: { backgroundColor: t.colors.surfaceAlt },
  pressed: { opacity: 0.8 },
  texts: { flex: 1, gap: 2 },
}));
