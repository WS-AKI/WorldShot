import React, { useEffect, useRef } from 'react';
import { Modal, StyleSheet, Text, View, TouchableOpacity, Animated, Dimensions, ImageBackground } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { SkrCountUp } from '@/components/SkrCountUp';
import { useLocale } from '@/contexts/locale-context';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Confetti: lighter amount to avoid visual clutter
const CONFETTI_COUNT = 48;
const CONFETTI_DURATION_MS = 2600;
const CONFETTI_SPAWN_WINDOW_MS = 900;
const CONFETTI_COLORS = ['#ffd700', '#00f3ff', '#ff0055', '#00ff9d', '#bf00ff', '#ff6b35', '#ffffff'];

const COLORS = {
  bg: 'rgba(0,0,0,0.92)',
  cardBg: '#12121a',
  border: '#2a2a35',
  text: '#ffffff',
  textDim: 'rgba(255,255,255,0.6)',
  neonPurple: '#8b5cf6',
  neonBlue: '#38bdf8',
  neonCyan: '#00f3ff',
  gold: '#ffd700',
  success: '#00ff9d',
  secondary: '#ff0055',
};

type ConfettiOrigin = 'left' | 'right';

// Single Confetti Piece - spawns from left or right, falls for 5 sec, fades out
function ConfettiPiece({
  delay,
  color,
  origin,
  startX,
  startY,
  driftX,
  duration,
  size,
}: {
  delay: number;
  color: string;
  origin: ConfettiOrigin;
  startX: number;
  startY: number;
  driftX: number;
  duration: number;
  size: number;
}) {
  const translateY = useRef(new Animated.Value(0)).current;
  const translateX = useRef(new Animated.Value(0)).current;
  const rotate = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let cancelled = false;
    const timeout = setTimeout(() => {
      if (cancelled) return;
      Animated.timing(opacity, {
        toValue: 1,
        duration: 150,
        useNativeDriver: true,
      }).start();

      setTimeout(() => {
        if (cancelled) return;
        Animated.parallel([
          Animated.timing(translateY, {
            toValue: SCREEN_HEIGHT + 150,
            duration,
            useNativeDriver: true,
          }),
          Animated.timing(translateX, {
            toValue: driftX,
            duration,
            useNativeDriver: true,
          }),
          Animated.timing(rotate, {
            toValue: 360 * (3 + Math.random() * 4),
            duration,
            useNativeDriver: true,
          }),
          Animated.timing(opacity, {
            toValue: 0,
            duration: 800,
            delay: Math.max(0, duration - 1200),
            useNativeDriver: true,
          }),
        ]).start();
      }, 50);
    }, delay);

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, []);

  const spin = rotate.interpolate({
    inputRange: [0, 360],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <Animated.View
      style={[
        styles.confettiPiece,
        {
          left: startX,
          top: startY,
          width: size,
          height: size * 0.6,
          backgroundColor: color,
          transform: [{ translateY }, { translateX }, { rotate: spin }],
          opacity,
        },
      ]}
    />
  );
}

// Confetti Cannon - 200 pieces from left & right, 5 sec total
function ConfettiCannon() {
  const half = Math.floor(CONFETTI_COUNT / 2);
  const pieces = Array.from({ length: CONFETTI_COUNT }, (_, i) => {
    const origin = i < half ? 'left' : 'right';
    return {
      id: i,
      delay: Math.random() * CONFETTI_SPAWN_WINDOW_MS,
      color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
      origin: origin as ConfettiOrigin,
      startX: origin === 'left' ? -20 - Math.random() * 30 : SCREEN_WIDTH + 20 + Math.random() * 30,
      startY: -30 - Math.random() * 50,
      driftX: origin === 'left' ? 80 + Math.random() * 200 : -(80 + Math.random() * 200),
      duration: CONFETTI_DURATION_MS + (Math.random() - 0.5) * 1000,
      size: 6 + Math.random() * 10,
    };
  });

  return (
    <View style={styles.confettiContainer} pointerEvents="none">
      {pieces.map((piece) => (
        <ConfettiPiece
          key={piece.id}
          delay={piece.delay}
          color={piece.color}
          origin={piece.origin}
          startX={piece.startX}
          startY={piece.startY}
          driftX={piece.driftX}
          duration={piece.duration}
          size={piece.size}
        />
      ))}
    </View>
  );
}

export type GameResultVariant = 'practice' | 'real';

type PracticeResultModalProps = {
  visible: boolean;
  result: 'win' | 'lose';
  prizeSkr: number;
  onRetry: () => void;
  onClose: () => void;
  /** 本番バトル用: 'real' のとき注釈・ボタン文言を変更 */
  variant?: GameResultVariant;
  /** 本番用: CHECK PROFILE タップ時 */
  onCheckProfile?: () => void;
};

export function PracticeResultModal({
  visible,
  result,
  prizeSkr,
  onRetry,
  onClose,
  variant = 'practice',
  onCheckProfile,
}: PracticeResultModalProps) {
  const { t } = useLocale();
  const isReal = variant === 'real';

  const handlePrimary = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (isReal) onClose();
    else onRetry();
  };

  const handleSecondary = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (isReal && onCheckProfile) onCheckProfile();
    else onClose();
  };

  const handleClose = () => {
    onClose();
  };

  useEffect(() => {
    if (visible && result === 'win') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, [visible, result]);

  if (!visible) return null;

  const isWin = result === 'win';
  const resultArtwork = isWin
    ? require('@/assets/images/effects/result-victory.png')
    : require('@/assets/images/effects/result-defeat.png');
  const displayPrize = isWin && !isReal ? Math.max(prizeSkr, 200) : prizeSkr;
  const showCelebration = isWin && !isReal;
  const prizeSuffix = isReal ? ` ${t('result.skrSuffix')}` : ` ${t('result.skrDemoSuffix')}`;

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      {/* 共通: ネオン背景（勝利・敗北とも） */}
      <LinearGradient
        colors={[
          'rgba(20,10,40,0.98)',
          'rgba(40,15,60,0.95)',
          'rgba(15,25,45,0.96)',
        ]}
        style={styles.neonOverlay}
      >
        {/* 放射状ネオンは抑えめにして情報の可読性を優先 */}
        <View style={[styles.radialNeon, styles.radialPurple]} />
        {/* 勝利演出は練習時のみ軽く表示 */}
        {showCelebration && <ConfettiCannon />}

        <View style={[styles.card, isWin && styles.cardWin]}>
          <ImageBackground source={resultArtwork} style={styles.resultArtworkBg} imageStyle={styles.resultArtworkImage}>
            <View style={[styles.resultArtworkScrim, isWin ? styles.resultArtworkScrimWin : styles.resultArtworkScrimLose]} />
          </ImageBackground>
          <View style={styles.cardContent}>
            {!isWin && (
              <Text style={styles.loseEyebrow}>{t('result.loseHeader')}</Text>
            )}
            {/* Main */}
            <Text
              style={[
                styles.resultLabel,
                isWin ? styles.resultLabelWin : styles.resultLabelLose,
              ]}
            >
              {isWin ? t('result.winLabel') : t('result.loseLabel')}
            </Text>

            {isWin && (
              <Text style={styles.winSubtext}>{t('result.winSubtext')}</Text>
            )}

            <View style={[styles.prizeBox, isWin && styles.prizeBoxWin]}>
              <View style={styles.prizeRow}>
                <Text style={[styles.prizeLabel, isWin ? styles.prizeTextWin : styles.prizeLabelLose]}>
                  {isWin ? t('result.prize') : t('result.salvage')}: +
                </Text>
                <SkrCountUp
                  value={displayPrize}
                  duration={900}
                  suffix={prizeSuffix}
                  style={[styles.prizeText, isWin ? styles.prizeTextWin : styles.prizeTextLose]}
                />
              </View>
            </View>

            {!isReal && (
              <Text style={styles.note}>
                {t('result.practiceNote')}
              </Text>
            )}

            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={[styles.btn, isWin ? styles.btnRetryWin : styles.btnRetryLose]}
                onPress={handlePrimary}
                activeOpacity={0.8}
              >
                <Text style={isWin ? styles.btnRetryText : styles.btnRetryTextLose}>
                  {isReal ? t('result.close') : isWin ? t('result.playAgain') : t('result.retry')}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, styles.btnHome]}
                onPress={handleSecondary}
                activeOpacity={0.8}
              >
                <Text style={isWin ? styles.btnHomeText : styles.btnHomeTextLose}>
                  {isReal ? t('result.checkProfile') : t('result.backToHome')}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </LinearGradient>
    </Modal>
  );
}

const styles = StyleSheet.create({
  neonOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  radialNeon: {
    position: 'absolute',
    width: SCREEN_WIDTH * 1.3,
    height: SCREEN_HEIGHT * 0.9,
    borderRadius: SCREEN_WIDTH,
    backgroundColor: 'transparent',
    borderWidth: 110,
    top: -SCREEN_HEIGHT * 0.06,
  },
  radialPurple: {
    borderColor: 'rgba(139,92,246,0.12)',
    left: -SCREEN_WIDTH * 0.12,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: 'rgba(8, 8, 14, 0.9)',
    borderRadius: 20,
    padding: 24,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 20,
    elevation: 10,
    zIndex: 15,
    overflow: 'hidden',
  },
  resultArtworkBg: {
    ...StyleSheet.absoluteFillObject,
  },
  resultArtworkImage: {
    opacity: 0.82,
  },
  resultArtworkScrim: {
    ...StyleSheet.absoluteFillObject,
  },
  resultArtworkScrimWin: {
    backgroundColor: 'rgba(7, 7, 12, 0.62)',
  },
  resultArtworkScrimLose: {
    backgroundColor: 'rgba(3, 3, 7, 0.72)',
  },
  cardContent: {
    width: '100%',
    zIndex: 2,
    alignItems: 'center',
  },
  cardWin: {
    borderColor: 'rgba(255,215,0,0.72)',
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 20,
  },
  loseEyebrow: {
    color: 'rgba(255,120,120,0.92)',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.3,
    marginBottom: 6,
    textTransform: 'uppercase',
    textShadowColor: 'rgba(0,0,0,0.4)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 4,
  },
  resultLabel: {
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 8,
  },
  resultLabelWin: {
    color: COLORS.gold,
    fontSize: 42,
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },
  resultLabelLose: {
    color: 'rgba(255,186,186,0.96)',
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },
  winSubtext: {
    color: 'rgba(255,255,255,0.95)',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 18,
    letterSpacing: 0.4,
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 6,
  },
  prizeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.38)',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.42)',
    marginBottom: 16,
    width: '100%',
  },
  prizeBoxWin: {
    backgroundColor: 'rgba(0,0,0,0.42)',
    borderColor: 'rgba(255,215,0,0.85)',
    borderWidth: 1.5,
    paddingVertical: 14,
  },
  prizeRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    flexWrap: 'wrap',
  },
  prizeLabel: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.gold,
    marginRight: 0,
  },
  prizeText: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.gold,
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 5,
  },
  prizeTextWin: {
    fontSize: 30,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowRadius: 8,
  },
  prizeLabelLose: {
    color: 'rgba(255,190,190,0.95)',
    fontSize: 17,
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 5,
  },
  prizeTextLose: {
    color: '#ffd1d1',
    fontSize: 20,
    textShadowColor: 'rgba(0,0,0,0.4)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 6,
  },
  note: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.78)',
    marginBottom: 18,
    textAlign: 'center',
  },
  buttonRow: {
    width: '100%',
    gap: 12,
  },
  btn: {
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnRetryLose: {
    backgroundColor: 'rgba(255,90,90,0.95)',
    borderWidth: 2,
    borderColor: 'rgba(255,170,170,0.65)',
  },
  btnRetryWin: {
    backgroundColor: COLORS.gold,
    borderWidth: 2,
    borderColor: 'rgba(255,215,0,0.5)',
  },
  btnRetryText: {
    color: '#000',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1,
  },
  btnRetryTextLose: {
    color: '#2b0606',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1,
  },
  btnHome: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  btnHomeText: {
    color: COLORS.textDim,
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  btnHomeTextLose: {
    color: 'rgba(255,220,220,0.82)',
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  // Confetti styles
  confettiContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10,
  },
  confettiPiece: {
    position: 'absolute',
    top: -20,
    borderRadius: 2,
  },
});

/** 本番・練習どちらでも使える汎用リザルトモーダル（PracticeResultModal の別名） */
export const GameResultModal = PracticeResultModal;
