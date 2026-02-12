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
              Take a photo and enter a battle. Choose STREET / GALLERY / WORLD, then pay the entry fee in SOL or SKR.
            </Text>
          </View>
          <View style={styles.card}>
            <Text style={styles.stepLabel}>2. MATCH</Text>
            <Text style={styles.body}>
              When matched, the battle starts. Other players vote on your photo vs the opponent's. First to 15 votes wins.
            </Text>
          </View>
          <View style={styles.card}>
            <Text style={styles.stepLabel}>3. JUDGE</Text>
            <Text style={styles.body}>
              Vote on other players' battles in the Judge tab to earn SKR. Use stamina to vote and compete on this month's theme.
            </Text>
          </View>
          <View style={styles.card}>
            <Text style={styles.stepLabel}>4. EARN</Text>
            <Text style={styles.body}>
              Win to earn prize SKR; salvage rewards on defeat. Join a team and earn contribution points.
            </Text>
          </View>
        </View>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>PRACTICE MODE</Text>
          <Text style={styles.body}>
            Try battles and judging in Practice mode before connecting a wallet. No on-chain payments are made.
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
