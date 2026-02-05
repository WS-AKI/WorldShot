import React from 'react';
import { StyleSheet, Text, View, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const COLORS = {
  bg: '#050508',
  cardBg: '#12121a',
  primary: '#00f3ff',
  secondary: '#ff0055',
  success: '#00ff9d',
  gold: '#ffd700',
  text: '#ffffff',
  textDim: '#889bb5',
  border: '#2a2a35',
};

export default function ExploreScreen() {
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>WorldShot</Text>
        <Text style={styles.subtitle}>Photo Battle on Solana</Text>
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>HOW TO PLAY</Text>
          <View style={styles.card}>
            <Text style={styles.stepLabel}>1. SHOOT</Text>
            <Text style={styles.body}>
              写真を撮ってバトルにエントリー。STREET / GALLERY / WORLD のいずれかを選び、SOL または SKR で参加費を支払います。
            </Text>
          </View>
          <View style={styles.card}>
            <Text style={styles.stepLabel}>2. MATCH</Text>
            <Text style={styles.body}>
              マッチングが成立すると対戦開始。ほかのプレイヤーがあなたの写真と相手の写真に投票。先に15票獲得した方が勝利です。
            </Text>
          </View>
          <View style={styles.card}>
            <Text style={styles.stepLabel}>3. JUDGE</Text>
            <Text style={styles.body}>
              Judge タブでほかの人のバトルに投票すると SKR を獲得。スタミナを消費して投票し、今月のテーマに沿った目利きを競います。
            </Text>
          </View>
          <View style={styles.card}>
            <Text style={styles.stepLabel}>4. EARN</Text>
            <Text style={styles.body}>
              勝利で賞金 SKR、敗北時もサルベージ報酬。チームに参加して貢献ポイントを貯めましょう。
            </Text>
          </View>
        </View>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>PRACTICE MODE</Text>
          <Text style={styles.body}>
            ウォレット接続前でも「練習モード」でバトルやジャッジの流れを体験できます。オンチェーン送金は発生しません。
          </Text>
        </View>
        <View style={styles.footer}>
          <Text style={styles.footerText}>Monolith Hackathon • Solana Mobile</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    padding: 20,
    paddingTop: 12,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
  },
  title: {
    color: COLORS.primary,
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 2,
  },
  subtitle: { color: COLORS.textDim, fontSize: 12, marginTop: 4 },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 60 },
  section: { marginBottom: 24 },
  sectionTitle: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 12,
    letterSpacing: 1,
  },
  card: {
    backgroundColor: COLORS.cardBg,
    padding: 16,
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  stepLabel: {
    color: COLORS.gold,
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  body: {
    color: COLORS.text,
    fontSize: 14,
    lineHeight: 22,
  },
  footer: { alignItems: 'center', marginTop: 24, marginBottom: 16 },
  footerText: { color: COLORS.textDim, fontSize: 11 },
});
