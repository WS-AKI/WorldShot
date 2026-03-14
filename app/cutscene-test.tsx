import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { GachaCutscene } from '@/components/GachaCutscene';
import { EvolutionCutscene } from '@/components/EvolutionCutscene';

type Phase = 'none' | 'egg' | 'normal' | 'sr' | 'ur';

const PHASE_LABELS: Record<Phase, string> = {
  none: '演出テスト',
  egg: 'ミステリー卵',
  normal: 'Nモンスター',
  sr: 'SRモンスター',
  ur: 'URモンスター',
};

export default function CutsceneTestScreen() {
  const router = useRouter();
  const [currentPhase, setCurrentPhase] = useState<Phase>('none');

  const [showSummon, setShowSummon] = useState(false);
  const [showHatch, setShowHatch] = useState(false);
  const [showSrEvolve, setShowSrEvolve] = useState(false);
  const [showUrEvolve, setShowUrEvolve] = useState(false);

  // 本番ビルドでは開発用画面へアクセスさせない（dApp Store 提出用）
  useEffect(() => {
    if (!__DEV__) router.replace('/(tabs)');
  }, [router]);
  if (!__DEV__) return null;

  return (
    <View style={styles.root}>
      <View style={styles.center}>
        <Text style={styles.phaseText}>{PHASE_LABELS[currentPhase]}</Text>
      </View>

      <View style={styles.buttons}>
        <TouchableOpacity
          style={styles.button}
          onPress={() => setShowSummon(true)}
          disabled={showSummon || showHatch || showSrEvolve || showUrEvolve}
        >
          <Text style={styles.buttonText}>ガチャを引く</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.button}
          onPress={() => setShowHatch(true)}
          disabled={showSummon || showHatch || showSrEvolve || showUrEvolve}
        >
          <Text style={styles.buttonText}>孵化させる</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.button}
          onPress={() => setShowSrEvolve(true)}
          disabled={showSummon || showHatch || showSrEvolve || showUrEvolve}
        >
          <Text style={styles.buttonText}>SRへ進化</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.button}
          onPress={() => setShowUrEvolve(true)}
          disabled={showSummon || showHatch || showSrEvolve || showUrEvolve}
        >
          <Text style={styles.buttonText}>URへ進化</Text>
        </TouchableOpacity>
      </View>

      <GachaCutscene
        isVisible={showSummon}
        videoType="summon"
        onFinish={() => {
          setShowSummon(false);
          setCurrentPhase('egg');
        }}
      />
      <GachaCutscene
        isVisible={showHatch}
        videoType="hatch"
        onFinish={() => {
          setShowHatch(false);
          setCurrentPhase('normal');
        }}
      />
      <EvolutionCutscene
        isVisible={showSrEvolve}
        rarity="sr"
        attribute="fire"
        monsterId="fire_02"
        onFinish={() => {
          setShowSrEvolve(false);
          setCurrentPhase('sr');
        }}
      />
      <EvolutionCutscene
        isVisible={showUrEvolve}
        rarity="ur"
        attribute="fire"
        monsterId="fire_02"
        onFinish={() => {
          setShowUrEvolve(false);
          setCurrentPhase('ur');
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: 'white',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  phaseText: {
    fontSize: 24,
    color: '#333',
  },
  buttons: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  button: {
    backgroundColor: '#333',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 12,
  },
  buttonText: {
    color: 'white',
    fontSize: 16,
  },
});
