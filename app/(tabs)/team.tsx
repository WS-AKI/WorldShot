import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useWallet } from '../../contexts/wallet-context';
import { useLocale } from '../../contexts/locale-context';
import { GAME_RULES } from '@/src/constants/GameRules';
import {
  getProfile,
  getTeam,
  getTeamMemberCount,
  getTeamsList,
  createTeamAndJoinLeader,
  joinTeam,
  leaveTeam,
  incrementProfileSkr,
  type ProfileRow,
} from '../../lib/supabase-profiles';
import { OPERATOR_WALLET_ADDRESS } from '../../constants/admin';
import { useToast } from '../../components/ui/Toast';
import { COLORS, Spacing, Radius } from '../../constants/design';

export default function TeamScreen() {
  const { t } = useLocale();
  const { walletAddress, skrBalance, setSkrBalance } = useWallet();
  const toast = useToast();
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [teamName, setTeamName] = useState('');
  const [memberCount, setMemberCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [creatingTeam, setCreatingTeam] = useState(false);
  const [createInputName, setCreateInputName] = useState('');
  const [joinModalVisible, setJoinModalVisible] = useState(false);
  const [joinTeamIdInput, setJoinTeamIdInput] = useState('');
  const [teamsList, setTeamsList] = useState<{ id: string; name: string; created_at: string }[]>([]);
  const [leavingTeam, setLeavingTeam] = useState(false);
  const [joiningTeamId, setJoiningTeamId] = useState<string | null>(null);

  const hasTeam = profile?.team_id != null && String(profile.team_id).trim() !== '';

  const loadProfileAndTeam = async () => {
    if (!walletAddress?.trim()) {
      setProfile(null);
      setTeamName('');
      setMemberCount(0);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const p = await getProfile(walletAddress);
      setProfile(p ?? null);
      if (p?.team_id != null && String(p.team_id).trim()) {
        const team = await getTeam(p.team_id);
        if (team) setTeamName(team.name);
        const count = await getTeamMemberCount(p.team_id);
        setMemberCount(count);
      } else {
        setTeamName('');
        setMemberCount(0);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfileAndTeam();
  }, [walletAddress]);

  useEffect(() => {
    if (!hasTeam && walletAddress?.trim()) {
      getTeamsList().then(setTeamsList);
    } else {
      setTeamsList([]);
    }
  }, [hasTeam, walletAddress]);

  const onCreateTeam = async () => {
    if (!walletAddress?.trim()) {
      toast.show(t('profile.connectWalletFirst'), { title: t('common.error') });
      return;
    }
    const name = createInputName.trim();
    if (!name) {
      toast.show(t('profile.enterTeamName'), { title: t('common.error') });
      return;
    }
    const fee = GAME_RULES.TEAM_CREATION_FEE;
    if (skrBalance < fee) {
      toast.show(t('profile.teamCreationFee', { fee: String(fee), current: String(skrBalance) }), { title: t('profile.insufficientBalance') });
      return;
    }
    setCreatingTeam(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const res = await createTeamAndJoinLeader(name, walletAddress);
      if (!res) {
        toast.show(t('profile.teamCreateFailed'), { title: t('common.error') });
        return;
      }
      setSkrBalance((prev) => prev - fee);
      await incrementProfileSkr(OPERATOR_WALLET_ADDRESS, fee);
      await loadProfileAndTeam();
      setCreateInputName('');
      toast.show(t('profile.teamCreated', { name, fee: String(fee) }), { title: t('profile.createTeam') });
    } catch (e) {
      const msg = e instanceof Error ? e.message : t('profile.teamCreateFailed');
      toast.show(msg, { title: t('common.error') });
    } finally {
      setCreatingTeam(false);
    }
  };

  const onJoinTeamSubmit = async () => {
    const tid = joinTeamIdInput.trim();
    if (!tid) {
      toast.show(t('profile.enterTeamId'), { title: t('common.error') });
      return;
    }
    if (!walletAddress?.trim()) {
      toast.show(t('profile.connectWalletFirst'), { title: t('common.error') });
      return;
    }
    setJoinModalVisible(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const ok = await joinTeam(walletAddress, tid);
    if (ok) {
      await loadProfileAndTeam();
      setJoinTeamIdInput('');
      toast.show(t('profile.joinDone'), { title: t('profile.joinTeam') });
    } else {
      toast.show(t('profile.joinFailed'), { title: t('common.error') });
    }
  };

  const onJoinTeamFromList = async (teamId: string) => {
    if (!walletAddress?.trim()) {
      toast.show(t('profile.connectWalletFirst'), { title: t('common.error') });
      return;
    }
    setJoiningTeamId(teamId);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const ok = await joinTeam(walletAddress, teamId);
    setJoiningTeamId(null);
    if (ok) {
      await loadProfileAndTeam();
      toast.show(t('profile.joinDone'), { title: t('profile.joinTeam') });
    } else {
      toast.show(t('profile.joinFailed'), { title: t('common.error') });
    }
  };

  const onLeaveTeam = () => {
    Alert.alert(
      t('profile.leaveTeamConfirm'),
      t('profile.leaveTeamConfirmSub'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('profile.leaveBtn'),
          style: 'destructive',
          onPress: async () => {
            if (!walletAddress?.trim()) return;
            setLeavingTeam(true);
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            const ok = await leaveTeam(walletAddress);
            setLeavingTeam(false);
            if (ok) {
              await loadProfileAndTeam();
              toast.show(t('profile.leaveDone'));
            } else {
              toast.show(t('profile.leaveFailed'), { title: t('common.error') });
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>{t('profile.myTeam')}</Text>
          <Text style={styles.subtitle}>{t('profile.teamDemoHint')}</Text>
        </View>
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!walletAddress?.trim()) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>{t('profile.myTeam')}</Text>
          <Text style={styles.subtitle}>{t('profile.teamDemoHint')}</Text>
        </View>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('profile.myTeam')}</Text>
            <View style={styles.teamPlaceholder}>
              <Text style={styles.teamPlaceholderText}>{t('profile.notInTeam')}</Text>
              <Text style={styles.teamPlaceholderSub}>{t('profile.connectWalletFirst')}</Text>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
        <View style={styles.header}>
        <Text style={styles.title}>{t('profile.myTeam')}</Text>
        <Text style={styles.subtitle}>{t('profile.teamDemoHint')}</Text>
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('profile.myTeam')}</Text>
          {hasTeam ? (
            <>
              <View style={styles.teamCard}>
                <Text style={styles.teamCardLabel}>{t('profile.myTeamCard')}</Text>
                <Text style={styles.teamName}>{teamName || '—'}</Text>
                <Text style={styles.teamMemberCount}>{t('profile.members')}: {memberCount}</Text>
              </View>
              <TouchableOpacity
                style={[styles.leaveTeamBtn, leavingTeam && styles.btnDisabled]}
                onPress={onLeaveTeam}
                activeOpacity={0.8}
                disabled={leavingTeam}
              >
                <Text style={styles.leaveTeamBtnText}>
                  {leavingTeam ? 'Leaving...' : t('profile.leaveTeam')}
                </Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <View style={styles.teamPlaceholder}>
                <Text style={styles.teamPlaceholderText}>{t('profile.notInTeam')}</Text>
                <Text style={styles.teamPlaceholderSub}>{t('profile.teamDemoHint')}</Text>
              </View>
              <Text style={styles.feeHint}>
                {t('profile.createCost', { fee: String(GAME_RULES.TEAM_CREATION_FEE) })}
              </Text>
              <TextInput
                style={styles.input}
                placeholder={t('profile.teamNamePlaceholder')}
                placeholderTextColor={COLORS.textDim}
                value={createInputName}
                onChangeText={setCreateInputName}
              />
              <TouchableOpacity
                style={[styles.createBtn, creatingTeam && styles.btnDisabled]}
                onPress={onCreateTeam}
                activeOpacity={0.8}
                disabled={creatingTeam}
              >
                <Text style={styles.createBtnText}>
                  {creatingTeam ? 'Creating...' : t('profile.createTeam')}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.joinBtn}
                onPress={() => setJoinModalVisible(true)}
                activeOpacity={0.8}
              >
                <Text style={styles.joinBtnText}>{t('profile.joinTeam')}</Text>
              </TouchableOpacity>

              <Text style={styles.sectionTitle}>{t('profile.myTeam')}</Text>
              {teamsList.length === 0 ? (
                <Text style={styles.listEmptyText}>No teams yet. Create one above.</Text>
              ) : (
                teamsList.map((team) => (
                  <View key={team.id} style={styles.teamRow}>
                    <View style={styles.teamRowInfo}>
                      <Text style={styles.teamRowName}>{team.name || '—'}</Text>
                      <Text style={styles.teamRowId}>{team.id.slice(0, 8)}…</Text>
                    </View>
                    <TouchableOpacity
                      style={[styles.joinListBtn, joiningTeamId === team.id && styles.btnDisabled]}
                      onPress={() => onJoinTeamFromList(team.id)}
                      activeOpacity={0.8}
                      disabled={joiningTeamId !== null}
                    >
                      <Text style={styles.joinListBtnText}>
                        {joiningTeamId === team.id ? 'Joining...' : t('profile.join')}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </>
          )}
        </View>
      </ScrollView>

      <Modal transparent visible={joinModalVisible} animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{t('profile.joinTeamModal')}</Text>
            <Text style={styles.modalSubtitle}>{t('profile.joinTeamSub')}</Text>
            <TextInput
              style={styles.modalInput}
              placeholder={t('profile.teamIdPlaceholder')}
              placeholderTextColor={COLORS.textDim}
              value={joinTeamIdInput}
              onChangeText={setJoinTeamIdInput}
              autoCapitalize="none"
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setJoinModalVisible(false)}
              >
                <Text style={styles.modalCancelText}>{t('common.cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalOkBtn} onPress={onJoinTeamSubmit}>
                <Text style={styles.modalOkText}>{t('profile.join')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: { padding: Spacing.lg, paddingTop: Spacing.sm + 4, borderBottomWidth: 1, borderColor: COLORS.border },
  title: { color: COLORS.primary, fontSize: 24, fontWeight: '900', letterSpacing: 1 },
  subtitle: { color: COLORS.textDim, fontSize: 12, marginTop: 4 },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 100 },
  section: { marginBottom: 24 },
  sectionTitle: { color: COLORS.primary, fontSize: 14, fontWeight: 'bold', marginBottom: 10 },
  loadingBox: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { color: COLORS.textDim, marginTop: 12 },
  placeholderBox: { flex: 1, justifyContent: 'center', padding: 24 },
  placeholderText: { color: COLORS.textDim, textAlign: 'center' },
  teamCard: {
    backgroundColor: COLORS.cardBg,
    padding: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
  },
  teamCardLabel: { color: COLORS.textDim, fontSize: 12, marginBottom: 8 },
  teamName: { color: COLORS.text, fontSize: 20, fontWeight: 'bold' },
  teamMemberCount: { color: COLORS.primary, fontSize: 14, marginTop: 8 },
  leaveTeamBtn: {
    backgroundColor: '#cc2244',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 16,
    borderWidth: 1,
    borderColor: '#aa0022',
  },
  leaveTeamBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 14 },
  teamRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.cardBg,
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  teamRowInfo: { flex: 1 },
  teamRowName: { color: COLORS.text, fontSize: 16, fontWeight: '600' },
  teamRowId: { color: COLORS.textDim, fontSize: 11, marginTop: 4 },
  joinListBtn: {
    backgroundColor: COLORS.success,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  joinListBtnText: { color: '#000', fontWeight: 'bold', fontSize: 14 },
  listEmptyText: { color: COLORS.textDim, fontSize: 13, marginBottom: 16, textAlign: 'center' },
  teamPlaceholder: {
    backgroundColor: COLORS.cardBg,
    padding: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 16,
  },
  teamPlaceholderText: { color: COLORS.textDim, textAlign: 'center' },
  teamPlaceholderSub: { color: COLORS.textDim, fontSize: 12, textAlign: 'center', marginTop: 4 },
  feeHint: { color: COLORS.textDim, fontSize: 12, marginBottom: 10 },
  input: {
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 14,
    color: COLORS.text,
    fontSize: 16,
    marginBottom: 12,
  },
  createBtn: {
    backgroundColor: COLORS.primary,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 10,
  },
  createBtnText: { color: '#000', fontWeight: 'bold', fontSize: 16 },
  btnDisabled: { opacity: 0.6 },
  joinBtn: {
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderStyle: 'dashed',
  },
  joinBtnText: { color: COLORS.primary, fontWeight: 'bold' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', alignItems: 'center' },
  modalContent: {
    width: '85%',
    backgroundColor: COLORS.cardBg,
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modalTitle: { color: COLORS.text, fontSize: 20, fontWeight: 'bold', marginBottom: 8 },
  modalSubtitle: { color: COLORS.textDim, fontSize: 12, marginBottom: 16 },
  modalInput: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 14,
    color: COLORS.text,
    fontSize: 16,
    marginBottom: 20,
  },
  modalButtons: { flexDirection: 'row', gap: 12, justifyContent: 'flex-end' },
  modalCancelBtn: { padding: 12 },
  modalCancelText: { color: COLORS.textDim },
  modalOkBtn: { backgroundColor: COLORS.success, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 },
  modalOkText: { color: '#000', fontWeight: 'bold' },
});
