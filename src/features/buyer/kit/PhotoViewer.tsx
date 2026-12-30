import { Image } from 'expo-image';
import { useState } from 'react';
import { FlatList, Modal, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles } from '@/theme';
import { IconButton, Text } from '@/ui';

export interface PhotoViewerProps {
  visible: boolean;
  /** Image URLs, in the order they are swiped. */
  photos: readonly string[];
  /** Which photo to open on. */
  initialIndex?: number;
  /** Read by screen readers ("<title> — photo 2 of 5"). */
  title?: string;
  onClose: () => void;
}

const MAX_SCALE = 4;

/**
 * Full-screen photos: swipe between them, pinch or double-tap to zoom, drag
 * while zoomed, hardware back closes. Used by every detail screen
 * (stone, machinery, blocks, furniture, supplies, provider portfolios).
 */
export function PhotoViewer({ visible, photos, initialIndex = 0, title, onClose }: PhotoViewerProps) {
  const s = useStyles();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [index, setIndex] = useState<number | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const shown = Math.min(index ?? initialIndex, Math.max(photos.length - 1, 0));

  const close = () => {
    setIndex(null);
    setZoomed(false);
    onClose();
  };

  return (
    <Modal visible={visible} transparent={false} animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
      <GestureHandlerRootView style={s.root}>
        <FlatList
          data={photos as string[]}
          horizontal
          pagingEnabled
          scrollEnabled={!zoomed}
          keyExtractor={(uri, i) => `${i}-${uri}`}
          initialScrollIndex={Math.min(initialIndex, Math.max(photos.length - 1, 0))}
          getItemLayout={(_d, i) => ({ length: width, offset: width * i, index: i })}
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
          renderItem={({ item, index: i }) => (
            <ZoomablePhoto uri={item} width={width} height={height} label={`${title ?? 'Photo'} — photo ${i + 1} of ${photos.length}`} onZoomChange={setZoomed} />
          )}
        />
        <View style={[s.bar, { top: insets.top + 8 }]}>
          <IconButton icon="close" accessibilityLabel="Close photos" variant="overlay" onPress={close} />
          {photos.length > 1 ? (
            <View style={s.counter}>
              <Text variant="caption" color="white" maxFontSizeMultiplier={1.2}>
                {shown + 1} / {photos.length}
              </Text>
            </View>
          ) : null}
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

function ZoomablePhoto({ uri, width, height, label, onZoomChange }: { uri: string; width: number; height: number; label: string; onZoomChange: (zoomed: boolean) => void }) {
  const [zoomed, setZoomedState] = useState(false);
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const savedTx = useSharedValue(0);
  const savedTy = useSharedValue(0);

  const report = (value: boolean) => {
    setZoomedState(value);
    onZoomChange(value);
  };

  const pinch = Gesture.Pinch()
    .onUpdate((e) => {
      scale.value = Math.min(MAX_SCALE, Math.max(1, savedScale.value * e.scale));
    })
    .onEnd(() => {
      if (scale.value < 1.05) {
        scale.value = withTiming(1);
        tx.value = withTiming(0);
        ty.value = withTiming(0);
        savedScale.value = 1;
        savedTx.value = 0;
        savedTy.value = 0;
        runOnJS(report)(false);
      } else {
        savedScale.value = scale.value;
        runOnJS(report)(true);
      }
    });

  const pan = Gesture.Pan()
    .enabled(zoomed)
    .onUpdate((e) => {
      const maxX = (width * (scale.value - 1)) / 2;
      const maxY = (height * (scale.value - 1)) / 2;
      tx.value = Math.min(maxX, Math.max(-maxX, savedTx.value + e.translationX));
      ty.value = Math.min(maxY, Math.max(-maxY, savedTy.value + e.translationY));
    })
    .onEnd(() => {
      savedTx.value = tx.value;
      savedTy.value = ty.value;
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      const zoomIn = scale.value < 1.05;
      scale.value = withTiming(zoomIn ? 2.5 : 1);
      savedScale.value = zoomIn ? 2.5 : 1;
      tx.value = withTiming(0);
      ty.value = withTiming(0);
      savedTx.value = 0;
      savedTy.value = 0;
      runOnJS(report)(zoomIn);
    });

  const style = useAnimatedStyle(() => ({ transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: scale.value }] }));

  return (
    <GestureDetector gesture={Gesture.Simultaneous(pinch, pan, doubleTap)}>
      <Animated.View style={[{ width, height }, style]}>
        <Image source={{ uri }} style={{ width, height }} contentFit="contain" transition={120} accessibilityLabel={label} />
      </Animated.View>
    </GestureDetector>
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: '#000000' },
  bar: { position: 'absolute', left: t.layout.screenPadding, right: t.layout.screenPadding, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  counter: { paddingHorizontal: t.spacing.md, paddingVertical: 6, borderRadius: t.radii.pill, backgroundColor: 'rgba(10, 27, 19, 0.62)' },
}));
