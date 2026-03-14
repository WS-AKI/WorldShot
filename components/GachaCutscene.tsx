import React from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import { Video, ResizeMode, AVPlaybackStatus } from 'expo-av';
import { CompressedEffectVideos } from '@/src/constants/evolutionVideoMap';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export type GachaCutsceneVideoType = 'summon' | 'hatch';

export type GachaCutsceneProps = {
  isVisible: boolean;
  videoType: GachaCutsceneVideoType;
  onFinish: () => void;
};

export function GachaCutscene({
  isVisible,
  videoType,
  onFinish,
}: GachaCutsceneProps) {
  const source = CompressedEffectVideos[videoType];

  const handlePlaybackStatusUpdate = (status: AVPlaybackStatus) => {
    if (!status.isLoaded) return;
    if (status.didJustFinish) {
      onFinish();
    }
  };

  if (!isVisible) return null;

  return (
    <View style={styles.container} pointerEvents="box-none">
      <Video
        source={source}
        style={styles.video}
        resizeMode={ResizeMode.COVER}
        shouldPlay
        isLooping={false}
        onPlaybackStatusUpdate={handlePlaybackStatusUpdate}
        useNativeControls={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 9999,
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
  },
  video: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
  },
});
