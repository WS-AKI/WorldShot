import React from 'react';
import { StyleSheet, Text, View, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { usePrizeHistory } from '@/contexts/prize-history-context';
import { useLocale } from '@/contexts/locale-context';
import { EmptyState } from '@/components/EmptyState';
import { COLORS } from '@/constants/design';

export default function PrizeHistoryScreen() {
  const router = useRouter();
  const { t } = useLocale();
  const { prizeHistory } = usePrizeHistory();

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Prize History</Text>
        <Text style={styles.subtitle}>SOL / SKR earned from past battles</Text>
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {prizeHistory.length === 0 ? (
          <EmptyState
            icon="🏆"
            title={t('emptyState.noPrizeYet')}
            subtitle={t('emptyState.noPrizeYetSub')}
            actionLabel={t('emptyState.joinFirstBattle')}
            onAction={() => router.push('/(tabs)')}
          />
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
  scrollContent: { flexGrow: 1, padding: 16, paddingBottom: 100 },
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
