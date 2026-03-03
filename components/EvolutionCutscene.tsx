import React, { useMemo } from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import { Video, ResizeMode, AVPlaybackStatus } from 'expo-av';
import { EvolutionVideoMap } from '@/src/constants/evolutionVideoMap';
import type { EvolutionVideoAttribute, EvolutionVideoMonsterId } from '@/src/constants/evolutionVideoMap';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export type EvolutionCutsceneRarity = 'sr' | 'ur';

export type EvolutionCutsceneProps = {
  isVisible: boolean;
  rarity: EvolutionCutsceneRarity;
  attribute: string;
  monsterId: string;
  onFinish: () => void;
};

function getVideoSource(
  rarity: EvolutionCutsceneRarity,
  attribute: string,
  monsterId: string
): number {
  if (rarity === 'sr') {
    const key = attribute as EvolutionVideoAttribute;
    if (key in EvolutionVideoMap.sr) {
      return EvolutionVideoMap.sr[key];
    }
    return EvolutionVideoMap.sr.fire;
  }
  const key = monsterId as EvolutionVideoMonsterId;
  if (key in EvolutionVideoMap.ur) {
    return EvolutionVideoMap.ur[key];
  }
  return EvolutionVideoMap.ur.dark_01;
}

export function EvolutionCutscene({
  isVisible,
  rarity,
  attribute,
  monsterId,
  onFinish,
}: EvolutionCutsceneProps) {
  const source = useMemo(
    () => getVideoSource(rarity, attribute, monsterId),
    [rarity, attribute, monsterId]
  );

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
