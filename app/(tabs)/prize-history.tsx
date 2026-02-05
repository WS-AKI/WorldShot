import React from 'react';
import { StyleSheet, Text, View, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePrizeHistory } from '@/contexts/prize-history-context';

const COLORS = {
  bg: '#050508',
  cardBg: '#12121a',
  primary: '#00f3ff',
  secondary: '#ff0055',
  success: '#00ff9d',
  text: '#ffffff',
  textDim: '#889bb5',
  border: '#2a2a35',
};

export default function PrizeHistoryScreen() {
  const { prizeHistory } = usePrizeHistory();

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>賞金履歴</Text>
        <Text style={styles.subtitle}>過去のバトルで獲得した SOL / SKR</Text>
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {prizeHistory.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>まだ賞金履歴がありません</Text>
            <Text style={styles.emptySub}>バトルで勝利するとここに表示されます</Text>
          </View>
        ) : (
          prizeHistory.map((log, i) => (
            <View key={i} style={styles.card}>
              <View style={styles.cardLeft}>
                <Text style={[styles.cardType, log.type === 'SOL' ? { color: '#9945FF' } : { color: COLORS.success }]}>
                  {log.type}
                </Text>
                <Text style={styles.cardMode}>{log.mode}</Text>
                <Text style={styles.cardDate}>{log.date}</Text>
              </View>
              <Text style={styles.cardAmount}>+{log.amount} {log.type}</Text>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: { padding: 20, paddingTop: 12, borderBottomWidth: 1, borderColor: COLORS.border },
  title: { color: COLORS.text, fontSize: 24, fontWeight: '900' },
  subtitle: { color: COLORS.textDim, fontSize: 12, marginTop: 4 },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 100 },
  empty: { padding: 40, alignItems: 'center' },
  emptyText: { color: COLORS.textDim, fontSize: 16 },
  emptySub: { color: COLORS.textDim, fontSize: 12, marginTop: 8 },
  card: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.cardBg,
    padding: 16,
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardLeft: {},
  cardType: { fontSize: 14, fontWeight: 'bold' },
  cardMode: { color: COLORS.textDim, fontSize: 12, marginTop: 2 },
  cardDate: { color: COLORS.textDim, fontSize: 11, marginTop: 2 },
  cardAmount: { color: COLORS.primary, fontSize: 16, fontWeight: 'bold' },
});
