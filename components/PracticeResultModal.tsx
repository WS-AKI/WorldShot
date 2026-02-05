import React, { useEffect, useRef } from 'react';
import { Modal, StyleSheet, Text, View, TouchableOpacity, Animated, Dimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Confetti: 200 pieces, 5 sec duration, dual origin (left + right)
const CONFETTI_COUNT = 200;
const CONFETTI_DURATION_MS = 5000;
const CONFETTI_SPAWN_WINDOW_MS = 1500; // Stagger spawn over 1.5 sec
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
  const displayPrize = isWin && !isReal ? Math.max(prizeSkr, 200) : prizeSkr;
  const prizeSuffix = isReal ? ' SKR' : ' SKR (Demo)';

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
        {/* 放射状ネオン（紫・シアン） */}
        <View style={[styles.radialNeon, styles.radialPurple]} />
        <View style={[styles.radialNeon, styles.radialCyan]} />

        {/* 勝利時のみ: 紙吹雪（ネオン背景の上に絶対配置） */}
        {isWin && <ConfettiCannon />}

        <View style={[styles.card, isWin && styles.cardWin]}>
          {/* Header */}
          <Text
            style={[
              styles.headerText,
              isWin ? styles.headerWin : styles.headerLose,
            ]}
          >
            {isWin ? '🎉 CONGRATULATIONS! 🎉' : 'NICE TRY!'}
          </Text>

          {/* Main */}
          <Text
            style={[
              styles.resultLabel,
              isWin ? styles.resultLabelWin : styles.resultLabelLose,
            ]}
          >
            {isWin ? 'YOU WIN!!' : 'LOSE'}
          </Text>

          {isWin && (
            <Text style={styles.winSubtext}>🏆 Champion of the Arena 🏆</Text>
          )}

          <View style={[styles.prizeBox, isWin && styles.prizeBoxWin]}>
            <Text style={styles.prizeIcon}>{isWin ? '🏅' : '💰'}</Text>
            <Text style={[styles.prizeText, isWin && styles.prizeTextWin]}>
              {isWin ? 'Prize' : 'Salvage'}: +{displayPrize}{prizeSuffix}
            </Text>
          </View>

          {!isReal && (
            <Text style={styles.note}>
              ※練習モードのため、成績とSKRは保存されません
            </Text>
          )}

          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={[styles.btn, isWin ? styles.btnRetryWin : styles.btnRetry]}
              onPress={handlePrimary}
              activeOpacity={0.8}
            >
              <Text style={styles.btnRetryText}>
                {isReal ? 'CLOSE' : isWin ? 'PLAY AGAIN' : 'RETRY'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.btn, styles.btnHome]}
              onPress={handleSecondary}
              activeOpacity={0.8}
            >
              <Text style={styles.btnHomeText}>
                {isReal ? 'CHECK PROFILE' : 'BACK TO HOME'}
              </Text>
            </TouchableOpacity>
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
    width: SCREEN_WIDTH * 1.6,
    height: SCREEN_HEIGHT * 1.3,
    borderRadius: SCREEN_WIDTH,
    backgroundColor: 'transparent',
    borderWidth: 160,
    top: -SCREEN_HEIGHT * 0.2,
  },
  radialPurple: {
    borderColor: 'rgba(139,92,246,0.2)',
    left: -SCREEN_WIDTH * 0.3,
  },
  radialCyan: {
    borderColor: 'rgba(0,243,255,0.12)',
    width: SCREEN_WIDTH * 1.9,
    height: SCREEN_HEIGHT * 1.5,
    borderWidth: 200,
    top: -SCREEN_HEIGHT * 0.35,
    right: -SCREEN_WIDTH * 0.4,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: COLORS.cardBg,
    borderRadius: 20,
    padding: 28,
    borderWidth: 2,
    borderColor: COLORS.neonPurple,
    alignItems: 'center',
    shadowColor: COLORS.neonPurple,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 12,
    zIndex: 15,
  },
  cardWin: {
    borderColor: COLORS.gold,
    shadowColor: COLORS.gold,
    shadowOpacity: 0.6,
    shadowRadius: 24,
  },
  headerText: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 2,
    marginBottom: 16,
    textAlign: 'center',
  },
  headerWin: {
    color: COLORS.gold,
    textShadowColor: COLORS.gold,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 16,
    fontSize: 18,
  },
  headerLose: {
    color: COLORS.neonPurple,
    textShadowColor: COLORS.neonPurple,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  resultLabel: {
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 4,
    marginBottom: 12,
  },
  resultLabelWin: {
    color: COLORS.gold,
    fontSize: 36,
    textShadowColor: COLORS.neonCyan,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 20,
  },
  resultLabelLose: {
    color: 'rgba(255,255,255,0.5)',
  },
  winSubtext: {
    color: COLORS.neonCyan,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 20,
    letterSpacing: 1,
  },
  prizeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(0,243,255,0.08)',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.neonCyan,
    marginBottom: 16,
  },
  prizeBoxWin: {
    backgroundColor: 'rgba(255,215,0,0.15)',
    borderColor: COLORS.gold,
    borderWidth: 2,
    paddingVertical: 18,
  },
  prizeIcon: {
    fontSize: 24,
  },
  prizeText: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.gold,
    textShadowColor: COLORS.neonCyan,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 6,
  },
  prizeTextWin: {
    fontSize: 20,
    textShadowColor: COLORS.gold,
    textShadowRadius: 10,
  },
  note: {
    fontSize: 11,
    color: COLORS.textDim,
    marginBottom: 24,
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
  btnRetry: {
    backgroundColor: COLORS.success,
    borderWidth: 2,
    borderColor: 'rgba(0,255,157,0.5)',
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
