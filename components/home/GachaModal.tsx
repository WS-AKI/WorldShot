import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { GlassCard } from '@/components/ui/GlassCard';
import { NeonButton } from '@/components/ui/NeonButton';
import { SafeImage } from '@/components/ui/SafeImage';
import { COLORS, Spacing } from '@/constants/design';
import { getMyMonsters } from '@/lib/supabase-monsters';
import { getMonsterImage, getDefaultEggUri } from '@/src/utils/monsterAssets';

const EGG_IMAGE_URL = getDefaultEggUri();
const EGG_PRICE_SKR = 300;
const { width: SCREEN_WIDTH } = Dimensions.get('window');
const EGG_SIZE = SCREEN_WIDTH * 0.8;

export type GachaResultMonster = {
  id: string;
  name: string;
  imageUri: string;
  type: string;
  level: number;
  currentExp: number;
  nextLevelExp: number;
  /** 表示用: EGG | BABY | HATCHED | ADULT */
  status?: string;
  rarity?: string;
};

type Props = {
  visible: boolean;
  walletAddress: string | null;
  skrBalance: number;
  onClose: () => void;
  onSummon: () => Promise<GachaResultMonster | null>;
  onSummonSuccess?: () => void;
  labels: {
    title: string;
    subtitle: string;
    level: string;
    type: string;
    ability: string;
    abilityEgg: string;
    summonButton: string;
    costFree: string;
    costPaid: string;
    resultTitle: string;
    statType: string;
    statLevel: string;
    statAbility: string;
    okButton: string;
    yourBalance: string;
  };
};

export function GachaModal({
  visible,
  walletAddress,
  skrBalance,
  onClose,
  onSummon,
  onSummonSuccess,
  labels,
}: Props) {
  const [phase, setPhase] = useState<'ready' | 'result'>('ready');
  const [monsterCount, setMonsterCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [resultMonster, setResultMonster] = useState<GachaResultMonster | null>(null);

  const isFirstFree = monsterCount === 0;
  const costSkr = isFirstFree ? 0 : EGG_PRICE_SKR;
  const canAfford = isFirstFree || skrBalance >= EGG_PRICE_SKR;

  useEffect(() => {
    if (!visible || !walletAddress?.trim()) {
      setMonsterCount(0);
      return;
    }
    getMyMonsters(walletAddress).then((list) => setMonsterCount(list.length));
  }, [visible, walletAddress]);

  useEffect(() => {
    if (!visible) {
      setPhase('ready');
      setResultMonster(null);
    }
  }, [visible]);

  const handleSummon = async () => {
    if (!canAfford) return;
    setLoading(true);
    try {
      const monster = await onSummon();
      if (monster) {
        setResultMonster(monster);
        setPhase('result');
        onSummonSuccess?.();
      }
    } finally {
      setLoading(false);
    }
  };

  const handleOk = () => {
    onClose();
  };

  if (!visible) return null;

  return (
    <Modal transparent visible={visible} animationType="fade">
      <View style={styles.overlay}>
        <GlassCard style={styles.content}>
          {phase === 'ready' ? (
            <>
              <Text style={styles.title}>{labels.title}</Text>
              <Text style={styles.subtitle}>{labels.subtitle}</Text>
              <View style={styles.eggWrapper}>
                <SafeImage
                  source={getMonsterImage({ stage: 'EGG', rarity: 'COMMON' })}
                  style={styles.eggImage}
                  resizeMode="contain"
                />
              </View>
              <View style={styles.infoBox}>
                <Text style={styles.infoRow}><Text style={styles.infoLabel}>{labels.level}</Text> ???</Text>
                <Text style={styles.infoRow}><Text style={styles.infoLabel}>{labels.type}</Text> EGG</Text>
                <Text style={styles.infoRow}><Text style={styles.infoLabel}>{labels.ability}</Text> {labels.abilityEgg}</Text>
              </View>
              <Text style={styles.costText}>
                {isFirstFree ? labels.costFree : labels.costPaid}
              </Text>
              <Text style={styles.balanceText}>{labels.yourBalance.replace('{balance}', String(skrBalance))}</Text>
              <NeonButton
                style={canAfford && !loading ? styles.summonBtn : [styles.summonBtn, styles.summonBtnDisabled]}
                onPress={handleSummon}
                disabled={!canAfford || loading}
              >
                {loading ? (
                  <ActivityIndicator color="#000" size="small" />
                ) : (
                  labels.summonButton
                )}
              </NeonButton>
            </>
          ) : (
            <>
              <Text style={styles.resultTitle}>{labels.resultTitle}</Text>
              <View style={styles.resultImageWrap}>
                <SafeImage
                  source={getMonsterImage({
                    stage: (resultMonster?.status ?? 'EGG') as 'EGG' | 'BABY' | 'HATCHED' | 'ADULT',
                    type: resultMonster?.type,
                    rarity: (resultMonster?.rarity ?? 'COMMON').toString().toUpperCase(),
                  })}
                  style={styles.resultImage}
                  resizeMode="cover"
                />
              </View>
              {resultMonster && (
                <View style={styles.statsList}>
                  <Text style={styles.statRow}><Text style={styles.statLabel}>{labels.statType}</Text> {resultMonster.type}</Text>
                  <Text style={styles.statRow}><Text style={styles.statLabel}>{labels.statLevel}</Text> {resultMonster.level}</Text>
                  <Text style={styles.statRow}><Text style={styles.statLabel}>{labels.statAbility}</Text> EXP {resultMonster.currentExp} / {resultMonster.nextLevelExp}</Text>
                </View>
              )}
              <NeonButton style={styles.okBtn} onPress={handleOk}>
                {labels.okButton}
              </NeonButton>
            </>
          )}
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <Text style={styles.closeText}>✕</Text>
          </TouchableOpacity>
        </GlassCard>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    width: '92%',
    maxWidth: 400,
    padding: Spacing.xl,
    alignItems: 'center',
  },
  title: {
    color: COLORS.text,
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 4,
  },
  subtitle: {
    color: COLORS.primary,
    fontSize: 13,
    marginBottom: 16,
    opacity: 0.9,
  },
  eggWrapper: {
    width: EGG_SIZE,
    height: EGG_SIZE * 0.9,
    marginBottom: Spacing.lg,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.15)',
    backgroundColor: 'rgba(30,30,30,0.6)',
  },
  eggImage: {
    width: '100%',
    height: '100%',
  },
  infoBox: {
    alignSelf: 'stretch',
    backgroundColor: 'rgba(0,0,0,0.4)',
    padding: Spacing.md,
    borderRadius: 12,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  infoRow: { color: COLORS.text, fontSize: 14, marginBottom: 6 },
  infoLabel: { color: COLORS.textDim, fontWeight: '600', marginRight: 8 },
  costText: {
    color: COLORS.primary,
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 4,
  },
  balanceText: { color: COLORS.textDim, fontSize: 12, marginBottom: 16 },
  summonBtn: { width: '100%', paddingVertical: 14 },
  summonBtnDisabled: { opacity: 0.5 },
  resultTitle: {
    color: COLORS.primary,
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 1,
    marginBottom: 16,
    textAlign: 'center',
  },
  resultImageWrap: {
    width: EGG_SIZE,
    height: EGG_SIZE * 0.9,
    marginBottom: Spacing.lg,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: COLORS.primary,
    backgroundColor: 'rgba(30,30,30,0.6)',
  },
  resultImage: { width: '100%', height: '100%' },
  statsList: {
    alignSelf: 'stretch',
    backgroundColor: 'rgba(0,0,0,0.4)',
    padding: Spacing.md,
    borderRadius: 12,
    marginBottom: Spacing.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statRow: { color: COLORS.text, fontSize: 14, marginBottom: 8 },
  statLabel: { color: COLORS.textDim, fontWeight: '600', marginRight: 8 },
  okBtn: { width: '100%', paddingVertical: 14 },
  closeBtn: {
    position: 'absolute',
    top: Spacing.md,
    right: Spacing.md,
    padding: Spacing.sm,
  },
  closeText: { color: COLORS.textDim, fontSize: 20, fontWeight: '600' },
});
