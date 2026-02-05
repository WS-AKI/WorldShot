import 'react-native-get-random-values';
import { Buffer } from 'buffer';
global.Buffer = Buffer;

import React, { useState, useEffect, useRef } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  TouchableOpacity, 
  ScrollView, 
  Alert, 
  SafeAreaView, 
  StatusBar, 
  Modal, 
  Image, 
  ActivityIndicator 
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';

// Solana Mobile Stack (SMS) - Mobile Wallet Adapter
import { createAndSignTransaction } from '../../lib/solana-mwa';
// Supabase: 写真アップロード & バトルDB
import { uploadBattlePhoto } from '../../lib/supabase-storage';
import { insertBattle, updateBattleResult } from '../../lib/supabase-battles';
import { getMonthlyTheme } from '../../lib/supabase-themes';
import { getProfile } from '../../lib/supabase-profiles';
import { useWallet } from '../../contexts/wallet-context';
import { useLocale } from '../../contexts/locale-context';
import { PracticeResultModal } from '../../components/PracticeResultModal';
import { useRouter } from 'expo-router';

import { COLORS } from '../../constants/design';
import { ErrorRetryBanner } from '../../components/ErrorRetryBanner';
import { PressableScale } from '../../components/PressableScale';
import SplashIcon from '../../assets/images/splash-icon.png';

// --- 🖼️ デモ用画像 ---
const DEMO_IMAGES = [
  "https://images.unsplash.com/photo-1514525253440-b393452e8d26?w=600&q=80",
  "https://images.unsplash.com/photo-1496442226666-8d4a0e62e6e9?w=600&q=80",
  "https://images.unsplash.com/photo-1542051841857-5f90071e7989?w=600&q=80",
  "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=600&q=80",
  "https://images.unsplash.com/photo-1551098888-c579435b699c?w=600&q=80",
];

const RATES: Record<string, { sol: number; skr: number; name: string }> = { 
  STREET:  { sol: 0.01, skr: 500, name: 'STREET SNAP' },
  GALLERY: { sol: 0.05, skr: 2500, name: 'ART GALLERY' },
  MUSEUM:  { sol: 0.20, skr: 10000, name: 'GRAND MUSEUM' }
};

// プレイヤーのステータス型定義
type PlayerStats = {
  shooter: { wins: number; battles: number; rate: number; rank: string };
  judge: { correct: number; total: number; rate: number; rank: string };
};

const TIER_KEYS: Record<string, string> = {
  STREET: 'home.tierStreet',
  GALLERY: 'home.tierGallery',
  MUSEUM: 'home.tierMuseum',
};

export default function App() {
  const router = useRouter();
  const { t } = useLocale();
  const {
    walletAddress,
    solBalance,
    skrBalance,
    setSkrBalance,
    connectWallet: connectWalletCtx,
    refreshBalances,
  } = useWallet();
  
  // 自分の戦績（プロフィールから取得、未取得時はプレースホルダー）
  const [myStats, setMyStats] = useState<PlayerStats>({
    shooter: { wins: 0, battles: 0, rate: 0, rank: '—' },
    judge: { correct: 0, total: 0, rate: 0, rank: '—' },
  });

  const [rivalStats, setRivalStats] = useState<PlayerStats | null>(null);
  const [inMatch, setInMatch] = useState(false); 
  const [isSearching, setIsSearching] = useState(false); 
  
  const [myVotes, setMyVotes] = useState(0);    
  const [oppVotes, setOppVotes] = useState(0);
  const [myPhotoUri, setMyPhotoUri] = useState<string | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedMode, setSelectedMode] = useState<string | null>(null);
  const [currentBattleId, setCurrentBattleId] = useState<string | null>(null);
  const [practiceMode, setPracticeMode] = useState(false);
  const [monthlyThemeTitle, setMonthlyThemeTitle] = useState<string | null>(null);
  const [monthlyThemeDesc, setMonthlyThemeDesc] = useState<string | null>(null);
  const [resultModalVisible, setResultModalVisible] = useState(false);
  const [resultWin, setResultWin] = useState(false);
  const [resultPrizeSkr, setResultPrizeSkr] = useState(0);
  const [walletConnectedToast, setWalletConnectedToast] = useState(false);
  const [themeLoadError, setThemeLoadError] = useState(false);
  const finishBattleCalledRef = useRef(false);

  useEffect(() => {
    const interval = setInterval(() => {
      if(inMatch) {
        if(Math.random() > 0.5) setMyVotes(p => p + 1);
        if(Math.random() > 0.5) setOppVotes(p => p + 1);
        if(myVotes >= 15 || oppVotes >= 15) finishBattle();
      }
    }, 800);
    return () => clearInterval(interval);
  }, [inMatch, myVotes, oppVotes]);

  // ウォレット接続時にプロフィールから戦績を取得
  useEffect(() => {
    if (!walletAddress?.trim()) return;
    getProfile(walletAddress).then((p) => {
      if (!p) return;
      const battles = p.battles_count ?? 0;
      const wins = p.wins ?? 0;
      const rate = battles > 0 ? Math.round((wins / battles) * 100) : 0;
      setMyStats((prev) => ({
        ...prev,
        shooter: {
          wins,
          battles,
          rate,
          rank: p.rank ?? '—',
        },
      }));
    });
  }, [walletAddress]);

  // 今月のテーマ（バトル用ヘッダー表示）
  const fetchMonthlyTheme = React.useCallback(() => {
    setThemeLoadError(false);
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    getMonthlyTheme(ym)
      .then((row) => {
        if (row) {
          setMonthlyThemeTitle(row.title);
          setMonthlyThemeDesc(row.description);
        } else {
          setMonthlyThemeTitle(null);
          setMonthlyThemeDesc(null);
        }
      })
      .catch(() => {
        setMonthlyThemeTitle(null);
        setMonthlyThemeDesc(null);
        setThemeLoadError(true);
      });
  }, []);

  useEffect(() => {
    fetchMonthlyTheme();
  }, [fetchMonthlyTheme]);

  const connectWallet = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    try {
      const { ok, message } = await connectWalletCtx();
      if (!ok) {
        Alert.alert(t('home.connectError'), message ?? t('home.connectFailed'));
        return;
      }
      await refreshBalances();
      setWalletConnectedToast(true);
      setTimeout(() => setWalletConnectedToast(false), 2800);
    } catch (e) {
      console.error(e);
      Alert.alert(t('home.connectError'), t('home.connectFailed'));
    }
  };

  const handleCamera = async () => {
    const result = await ImagePicker.launchCameraAsync({ allowsEditing: true, aspect: [1, 1], quality: 0.5 });
    if (!result.canceled) setMyPhotoUri(result.assets[0].uri);
  };

  const handleGallery = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ allowsEditing: true, aspect: [1, 1], quality: 0.5 });
    if (!result.canceled) setMyPhotoUri(result.assets[0].uri);
  };

  const handleEntry = (modeKey: string, practice: boolean = false) => {
    if (!walletAddress && !practice) return Alert.alert(t('common.error'), t('home.connectWalletFirst'));
    setSelectedMode(modeKey);
    setMyPhotoUri(null);
    setPracticeMode(practice);
    setModalVisible(true);
  };

  const payEntry = async (currency: 'SOL' | 'SKR') => {
    if (!myPhotoUri) return Alert.alert(t('common.error'), t('home.selectPhotoFirst'));
    if (!selectedMode) return;

    setIsSearching(true);
    setModalVisible(false);

    try {
      const rate = RATES[selectedMode];
      const amount = currency === 'SOL' ? rate.sol : rate.skr;
      const modeForInsert = selectedMode === 'MUSEUM' ? 'WORLD' : selectedMode;

      // 練習モード: オンチェーン送金・DB INSERT は行わず、ローカルだけで疑似バトル
      if (practiceMode) {
        setIsSearching(false);
        finishBattleCalledRef.current = false;
        setInMatch(true);
        setMyVotes(0);
        setOppVotes(0);
        setRivalStats({
          shooter: { wins: 0, battles: 0, rate: myStats.shooter.rate + (Math.floor(Math.random() * 10) - 5), rank: myStats.shooter.rank },
          judge: { correct: 0, total: 0, rate: 0, rank: '-' },
        });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        return;
      }

      // 1. 写真を Supabase Storage にアップロード
      if (!walletAddress) throw new Error('Wallet not connected');
      const photoUrl = await uploadBattlePhoto(myPhotoUri, walletAddress);

      // 2. エントリー料を SOL / SKR で送金（Devnet）
      const signature = await createAndSignTransaction({
        currency,
        amount,
      });

      // 3. バトルを DB に登録
      const inserted = await insertBattle({
        creator_address: walletAddress,
        mode: modeForInsert as 'STREET' | 'GALLERY' | 'WORLD',
        amount_sol: currency === 'SOL' ? amount : 0,
        photo_url: photoUrl,
        tx_signature: signature,
      });
      if (inserted) setCurrentBattleId(inserted.id);

      await refreshBalances();
      startMatchmaking();
    } catch (error) {
      console.error(error);
      Alert.alert(t('home.paymentError'), error instanceof Error ? error.message : t('home.txOrUploadFailed'));
      setIsSearching(false);
    }
  };

  const startMatchmaking = async () => {
    // setIsSearching(true); // payEntryですでにtrueにしているので不要

    // payEntry で
    // const signature = await SolanaService.createAndSignTransaction(amount);
    // があったが、startMatchmaking ではそれと入れ替えるサンプル

    // 引数amountはこの関数では扱われていないので、signatureの想定例だけ記す
    // もし signature受け取りが必要なら startMatchmaking(signature) とする

    // ここでは signature を受け取ったことにして何か処理をしたい場合の例:
    // 例: signatureの内容を記録したりログ出したりなど

    // ここを signature取得・利用部分と見なして記述
    // const signature = await SolanaService.createAndSignTransaction(amount); // ← payEntryへ移動済

    // signatureの利用（例: ログ or マッチメイキング開始通知）
    // signatureが必要であれば、引数で受け取る形に↓
    // 例: const startMatchmaking = async (signature: string) => { ... }
    // 今回はsignature利用例のみ挿入
    // console.log("Received transaction signature:", signature);

    setTimeout(() => {
      setIsSearching(false);
      finishBattleCalledRef.current = false;
      setInMatch(true);
      setMyVotes(0);
      setOppVotes(0);

      setRivalStats({
        shooter: { wins: 0, battles: 0, rate: myStats.shooter.rate + (Math.floor(Math.random()*10)-5), rank: myStats.shooter.rank },
        judge: { correct: 0, total: 0, rate: 0, rank: '-' }
      });
      
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }, 2000);
  };
  const finishBattle = async () => {
    if (finishBattleCalledRef.current) return;
    finishBattleCalledRef.current = true;

    const isWin = myVotes >= oppVotes;
    const prizeSkr = isWin && !practiceMode ? 900 : isWin && practiceMode ? 0 : 100;

    if (currentBattleId && !practiceMode) {
      await updateBattleResult({
        battle_id: currentBattleId,
        result: isWin ? 'WIN' : 'LOSE',
        my_votes: myVotes,
        opp_votes: oppVotes,
      });
      setCurrentBattleId(null);
    }
    setInMatch(false);

    if (isWin && !practiceMode) {
      setSkrBalance((p: number) => p + 900);
      setMyStats(prev => ({
        ...prev,
        shooter: { ...prev.shooter, wins: prev.shooter.wins + 1, battles: prev.shooter.battles + 1, rate: Math.round(((prev.shooter.wins + 1) / (prev.shooter.battles + 1)) * 100) }
      }));
    } else {
      setMyStats(prev => ({
        ...prev,
        shooter: { ...prev.shooter, battles: prev.shooter.battles + 1, rate: Math.round((prev.shooter.wins / (prev.shooter.battles + 1)) * 100) }
      }));
    }

    setResultWin(isWin);
    setResultPrizeSkr(prizeSkr);
    setResultModalVisible(true);
  };

  const onResultModalClose = () => {
    setResultModalVisible(false);
    finishBattleCalledRef.current = false;
  };

  const onResultRetry = () => {
    setResultModalVisible(false);
    finishBattleCalledRef.current = false;
    setMyVotes(0);
    setOppVotes(0);
    setInMatch(true);
  };

  // --- UI Components ---
  // (ここは変更がないため省略せずにそのまま残します)
  
  const renderStatsCard = () => (
    <View style={styles.statsContainer}>
      <View style={styles.statBlock}>
        <Text style={styles.statLabel}>{t('home.shooterRank')}</Text>
        <Text style={[styles.statRank, {color: COLORS.primary}]}>{myStats.shooter.rank}</Text>
        <Text style={styles.statRate}>{t('home.winRate')}: {myStats.shooter.rate}%</Text>
        <View style={styles.statBarBg}><View style={[styles.statBarFill, {width: `${myStats.shooter.rate}%`, backgroundColor: COLORS.primary}]}/></View>
      </View>
      <View style={styles.divider}/>
      <View style={styles.statBlock}>
        <Text style={styles.statLabel}>{t('home.judgeRank')}</Text>
        <Text style={[styles.statRank, {color: COLORS.success}]}>{myStats.judge.rank}</Text>
        <Text style={styles.statRate}>{t('home.accuracy')}: {myStats.judge.rate}%</Text>
        <View style={styles.statBarBg}><View style={[styles.statBarFill, {width: `${myStats.judge.rate}%`, backgroundColor: COLORS.success}]}/></View>
      </View>
    </View>
  );

  const renderHome = () => (
    <ScrollView style={styles.scroll}>
      <View style={styles.hero}>
        <View style={styles.heroLogoRing}>
          <Image source={SplashIcon} style={styles.heroLogo} resizeMode="contain" />
        </View>
        <Text style={styles.heroTitle}>{t('home.heroTitle')}</Text>
        <Text style={styles.heroTagline}>{t('home.heroTagline')}</Text>
        <View style={styles.heroEventPill}>
          <Text style={styles.heroEvent}>{t('home.heroEvent')}</Text>
        </View>
      </View>
      {themeLoadError && (
        <ErrorRetryBanner
          message={t('common.networkError')}
          retryLabel={t('common.retry')}
          onRetry={fetchMonthlyTheme}
        />
      )}
      {walletConnectedToast && (
        <View style={styles.toastBanner}>
          <Text style={styles.toastBannerText}>✓ {t('home.walletConnected')}</Text>
        </View>
      )}
      {!walletAddress ? (
        <View style={styles.connectSection}>
          <Text style={styles.quickStartTitle}>{t('home.tryFirst')}</Text>
          <PressableScale
            style={styles.practiceFirstBtn}
            onPress={() => handleEntry('STREET', true)}
            accessibilityRole="button"
            accessibilityLabel={t('home.practiceMode')}
          >
            <Text style={styles.practiceFirstBtnText}>{t('home.practiceMode')}</Text>
            <Text style={styles.practiceFirstBtnSub}>{t('home.practiceModeSub')}</Text>
          </PressableScale>
          <View style={styles.connectDivider}>
            <View style={styles.connectDividerLine} />
            <Text style={styles.connectDividerText}>{t('common.or')}</Text>
            <View style={styles.connectDividerLine} />
          </View>
          <Text style={styles.connectHint}>{t('home.connectHint')}</Text>
          <PressableScale
            style={styles.connectBtn}
            onPress={connectWallet}
            accessibilityRole="button"
            accessibilityLabel={t('common.connectWallet')}
          >
            <Text style={styles.btnText}>{t('common.connectWallet')}</Text>
          </PressableScale>
        </View>
      ) : (
        <>
      <View style={styles.headerRow}>
        <Text style={styles.greeting}>{t('home.welcomeBack')}</Text>
        <View>
          <Text style={{color: COLORS.textDim, fontSize: 10}}>Devnet SOL: {solBalance.toFixed(4)}</Text>
          <View style={styles.balanceTag}>
            <Text style={{color:'#000', fontWeight:'bold'}}>Seeker Coin (wallet SKR): {skrBalance}</Text>
          </View>
        </View>
      </View>

      {monthlyThemeTitle && (
        <View style={styles.themeBox}>
          <Text style={styles.themeLabel}>{t('home.monthlyTheme')}</Text>
          <Text style={styles.themeTitle}>{monthlyThemeTitle}</Text>
          {monthlyThemeDesc ? (
            <Text style={styles.themeDesc} numberOfLines={2}>{monthlyThemeDesc}</Text>
          ) : null}
        </View>
      )}
          
          {renderStatsCard()}

          {inMatch ? (
             <View style={styles.activeBattleCard}>
               <View style={styles.matchHeader}>
                 <Text style={styles.matchTitle}>{t('home.battleInProgress')}</Text>
                 <Text style={{color: COLORS.secondary, fontSize: 10}}>{t('home.rivalRate')}: {rivalStats?.shooter.rate}%</Text>
               </View>
               {selectedMode && (
                 <Text style={styles.formationText}>
                   {t(TIER_KEYS[selectedMode] ?? 'home.tierStreet')} · {t('home.you')} vs {t('home.rival')}
                 </Text>
               )}
               <View style={styles.scoreBoard}>
                 <View style={styles.scoreBox}>
                   <Image source={{uri: myPhotoUri!}} style={styles.scoreThumb} />
                   <Text style={styles.scoreNum}>{myVotes}</Text>
                   <Text style={styles.scoreLabel}>{t('home.you')}</Text>
                 </View>
                 <Text style={styles.vsText}>VS</Text>
                 <View style={styles.scoreBox}>
                   <View style={[styles.scoreThumb, {backgroundColor:'#333'}]}><Text style={{fontSize:20}}>?</Text></View>
                   <Text style={styles.scoreNum}>{oppVotes}</Text>
                   <Text style={styles.scoreLabel}>{t('home.rival')}</Text>
                 </View>
               </View>
               <View style={styles.progressBar}>
                 <View style={{width: `${(myVotes/15)*100}%`, backgroundColor: COLORS.primary, height:'100%'}}/>
               </View>
               <Text style={styles.limitText}>{t('home.firstTo15')}</Text>
             </View>
          ) : isSearching ? (
             <View style={styles.searchingBox}>
               <View style={styles.searchingLogoContainer}>
                 <View style={styles.searchingLogoRing}>
                   <Image source={SplashIcon} style={styles.searchingLogo} resizeMode="contain" />
                 </View>
                 <Text style={styles.searchingBrand}>WorldShot</Text>
               </View>
               <ActivityIndicator size="large" color={COLORS.primary} />
               <Text style={styles.searchingText}>{t('home.sendingTx')}</Text>
               <Text style={styles.searchingSub}>{t('home.confirmInWallet')}</Text>
             </View>
          ) : (
            <View style={{marginVertical: 20}}>
               <Text style={styles.sectionTitle}>{t('home.readyToBattle')}</Text>
               {Object.keys(RATES).map(k => (
               <React.Fragment key={k}>
                 <PressableScale
                   style={styles.modeCard}
                   onPress={() => handleEntry(k)}
                 >
                   <Text style={styles.modeTitle}>{t(TIER_KEYS[k] ?? 'home.tierStreet')}</Text>
                   <Text style={styles.modePrice}>{t('home.entry')}: {RATES[k].sol} SOL</Text>
                 </PressableScale>
               </React.Fragment>
               ))}
               <PressableScale
                 style={[styles.modeCard, { borderStyle: 'dashed', borderColor: COLORS.primary }]}
                 onPress={() => handleEntry('STREET', true)}
               >
                 <Text style={styles.modeTitle}>{t('home.practiceMode')}</Text>
                 <Text style={styles.modePrice}>{t('home.practiceTrial')}</Text>
               </PressableScale>
            </View>
          )}
        </>
      )}
    </ScrollView>
  );

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" />
        
        {renderHome()}

        <PracticeResultModal
          visible={resultModalVisible}
          result={resultWin ? 'win' : 'lose'}
          prizeSkr={resultPrizeSkr}
          variant={practiceMode ? 'practice' : 'real'}
          onRetry={onResultRetry}
          onClose={onResultModalClose}
          onCheckProfile={() => {
            onResultModalClose();
            router.push('/(tabs)/profile');
          }}
        />

        <Modal transparent visible={modalVisible} animationType="slide">
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>ENTRY BATTLE</Text>
              <Text style={styles.modalSubtitle}>{selectedMode ? RATES[selectedMode].name : ''}</Text>
              <View style={styles.previewBox}>
                {myPhotoUri ? (
                  <Image source={{ uri: myPhotoUri }} style={styles.previewImage} resizeMode="cover" />
                ) : (
                  <Text style={styles.previewPlaceholder}>写真を選択</Text>
                )}
              </View>
              <View style={styles.camRow}>
                <TouchableOpacity style={styles.camBtn} onPress={handleCamera}>
                  <Text style={styles.camBtnText}>📸 Camera</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.camBtn} onPress={handleGallery}>
                  <Text style={styles.camBtnText}>🖼️ Gallery</Text>
                </TouchableOpacity>
              </View>
              {practiceMode ? (
                <PressableScale
                  style={[styles.payBtn, styles.payBtnFull, !myPhotoUri && styles.payBtnDisabled]}
                  onPress={() => payEntry('SOL')}
                  disabled={!myPhotoUri}
                >
                  <Text style={styles.payBtnText}>START PRACTICE</Text>
                  <Text style={styles.payBtnSub}>送金なし・スコアは保存されません</Text>
                </PressableScale>
              ) : (
                <>
                  <Text style={styles.paySectionLabel}>{t('common.paymentMethod')}</Text>
                  <View style={styles.payRow}>
                    <PressableScale
                      style={[styles.payBtn, !myPhotoUri && styles.payBtnDisabled]}
                      onPress={() => payEntry('SOL')}
                      disabled={!myPhotoUri}
                    >
                      <Text style={styles.payBtnText}>
                        {selectedMode ? RATES[selectedMode].sol : 0} SOL
                      </Text>
                    </PressableScale>
                    <PressableScale
                      style={[styles.payBtn, !myPhotoUri && styles.payBtnDisabled]}
                      onPress={() => payEntry('SKR')}
                      disabled={!myPhotoUri}
                    >
                      <Text style={styles.payBtnText}>
                        {selectedMode ? RATES[selectedMode].skr : 0} SKR
                      </Text>
                    </PressableScale>
                  </View>
                </>
              )}
              <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setModalVisible(false)}>
                <Text style={styles.modalCancelText}>{t('common.cancel')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { flex: 1, padding: 20 },
  hero: {
    marginBottom: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroLogoRing: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 2,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 14,
  },
  heroLogo: {
    width: 88,
    height: 88,
  },
  heroTitle: {
    color: COLORS.primary,
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 2,
    textShadowColor: COLORS.primary,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  heroTagline: { color: COLORS.textDim, fontSize: 13, marginTop: 4, letterSpacing: 0.5 },
  heroEventPill: {
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  heroEvent: { color: COLORS.border, fontSize: 10, letterSpacing: 2, textTransform: 'uppercase' },
  toastBanner: {
    backgroundColor: COLORS.success,
    paddingVertical: 12,
    paddingHorizontal: 20,
    marginHorizontal: 20,
    marginBottom: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  toastBannerText: { color: '#000', fontWeight: '800', fontSize: 14 },
  connectSection: { alignItems: 'center', marginTop: 8 },
  quickStartTitle: { color: COLORS.textDim, fontSize: 12, fontWeight: 'bold', marginBottom: 12 },
  practiceFirstBtn: {
    width: '100%',
    minHeight: 44,
    backgroundColor: COLORS.cardBg,
    paddingVertical: 20,
    paddingHorizontal: 20,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: COLORS.primary,
    marginBottom: 20,
    justifyContent: 'center',
  },
  practiceFirstBtnText: { color: COLORS.primary, fontWeight: '900', fontSize: 18, letterSpacing: 1 },
  practiceFirstBtnSub: { color: COLORS.textDim, fontSize: 12, marginTop: 6 },
  connectDivider: { flexDirection: 'row', alignItems: 'center', marginBottom: 16, width: '100%' },
  connectDividerLine: { flex: 1, height: 1, backgroundColor: COLORS.border },
  connectDividerText: { color: COLORS.textDim, fontSize: 12, marginHorizontal: 12 },
  connectHint: { color: COLORS.textDim, fontSize: 14, marginBottom: 16 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  greeting: { color: COLORS.text, fontSize: 18, fontWeight: '900' },
  balanceTag: { backgroundColor: COLORS.gold, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  themeBox: {
    marginBottom: 16,
    backgroundColor: COLORS.cardBg,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  themeLabel: { color: COLORS.textDim, fontSize: 11, marginBottom: 4 },
  themeTitle: { color: COLORS.primary, fontSize: 16, fontWeight: 'bold' },
  themeDesc: { color: COLORS.textDim, fontSize: 12, marginTop: 2 },
  connectBtn: { backgroundColor: COLORS.primary, padding: 15, borderRadius: 10, alignItems: 'center', marginTop: 50, minHeight: 44, justifyContent: 'center' },
  btnText: { color: '#000', fontWeight: 'bold' },
  statsContainer: { flexDirection: 'row', backgroundColor: COLORS.cardBg, borderRadius: 15, padding: 20, borderWidth: 1, borderColor: COLORS.border },
  statBlock: { flex: 1, alignItems: 'center' },
  divider: { width: 1, backgroundColor: COLORS.border, marginHorizontal: 10 },
  statLabel: { color: COLORS.textDim, fontSize: 10, fontWeight: 'bold', marginBottom: 5 },
  statRank: { fontSize: 32, fontWeight: '900', fontStyle: 'italic' },
  statRate: { color: COLORS.text, fontSize: 12, marginTop: 5 },
  statBarBg: { width: '80%', height: 4, backgroundColor: '#333', marginTop: 5, borderRadius: 2 },
  statBarFill: { height: '100%', borderRadius: 2 },
  activeBattleCard: { backgroundColor: '#1a1a20', padding: 20, borderRadius: 15, marginTop: 20, borderWidth: 1, borderColor: COLORS.primary },
  matchHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  matchTitle: { color: COLORS.primary, fontWeight: 'bold', fontSize: 12, letterSpacing: 1 },
  formationText: { color: COLORS.textDim, fontSize: 11, marginBottom: 10, textAlign: 'center' },
  scoreBoard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  scoreBox: { alignItems: 'center', width: 80 },
  scoreThumb: { width: 60, height: 60, borderRadius: 30, marginBottom: 5, borderWidth: 2, borderColor: '#fff' },
  scoreNum: { color: '#fff', fontSize: 24, fontWeight: '900' },
  scoreLabel: { color: COLORS.textDim, fontSize: 10 },
  vsText: { color: '#555', fontSize: 20, fontWeight: '900', fontStyle: 'italic' },
  progressBar: { width: '100%', height: 6, backgroundColor: '#333', borderRadius: 3, overflow: 'hidden' },
  limitText: { color: COLORS.textDim, fontSize: 10, textAlign: 'center', marginTop: 10 },
  searchingBox: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  searchingLogoContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  searchingLogoRing: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 1,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  searchingLogo: {
    width: 52,
    height: 52,
  },
  searchingBrand: {
    color: COLORS.primary,
    fontWeight: '800',
    letterSpacing: 2,
    fontSize: 13,
    textTransform: 'uppercase',
  },
  searchingText: { color: '#fff', marginTop: 20, fontWeight: 'bold' },
  searchingSub: { color: COLORS.textDim, fontSize: 12, marginTop: 5 },
  sectionTitle: { color: COLORS.textDim, fontSize: 12, fontWeight: 'bold', marginBottom: 10 },
  modeCard: { backgroundColor: COLORS.cardBg, padding: 20, borderRadius: 12, marginBottom: 10, borderWidth: 1, borderColor: COLORS.border },
  modeTitle: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  modePrice: { color: COLORS.primary, fontSize: 12, marginTop: 5 },
  judgeContainer: { flex: 1, position: 'relative' },
  judgeHeader: { position: 'absolute', top: 10, width: '100%', alignItems: 'center', zIndex: 10 },
  judgeTitle: { color: '#fff', fontWeight: '900', textShadowColor: 'rgba(0,0,0,0.8)', textShadowRadius: 5 },
  judgeSub: { color: COLORS.success, fontSize: 10, fontWeight: 'bold', textShadowColor: '#000', textShadowRadius: 2 },
  photoHalf: { flex: 1, position: 'relative' },
  photoImg: { width: '100%', height: '100%' },
  photoLabelBox: { position: 'absolute', top: 20, left: 20, backgroundColor: COLORS.primary, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 5 },
  photoLabel: { color: '#000', fontWeight: 'bold' },
  vsDivider: { height: 40, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center', borderTopWidth: 2, borderBottomWidth: 2, borderColor: COLORS.border },
  vsDividerText: { color: '#fff', fontWeight: '900', fontStyle: 'italic', fontSize: 20 },
  resultOverlay: { position: 'absolute', width:'100%', height:'100%', backgroundColor:'rgba(0,0,0,0.3)', alignItems:'center', justifyContent:'center' },
  resultText: { fontSize: 80 },
  toast: { position: 'absolute', bottom: 100, alignSelf: 'center', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20 },
  toastText: { color: '#000', fontWeight: 'bold' },
  tabBar: { flexDirection: 'row', height: 60, backgroundColor: '#000', borderTopWidth: 1, borderColor: COLORS.border },
  tabItem: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  tabText: { color: COLORS.textDim, fontSize: 12, fontWeight: 'bold' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { width: '88%', maxWidth: 360, backgroundColor: COLORS.cardBg, borderRadius: 20, padding: 24, alignItems: 'center', borderWidth: 1, borderColor: COLORS.border },
  modalTitle: { color: COLORS.text, fontSize: 22, fontWeight: '900', marginBottom: 4, letterSpacing: 1 },
  modalSubtitle: { color: COLORS.primary, fontSize: 14, marginBottom: 16, fontWeight: '600' },
  previewBox: { width: 160, height: 160, backgroundColor: COLORS.bg, marginBottom: 16, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: COLORS.border },
  previewImage: { width: '100%', height: '100%' },
  previewPlaceholder: { color: COLORS.textDim, fontSize: 14, textAlign: 'center', marginTop: 64 },
  camRow: { flexDirection: 'row', gap: 12, marginBottom: 20 },
  camBtn: { backgroundColor: COLORS.border, paddingVertical: 12, paddingHorizontal: 20, borderRadius: 12, borderWidth: 1, borderColor: COLORS.primary },
  camBtnText: { color: COLORS.text, fontWeight: '600', fontSize: 14 },
  paySectionLabel: { color: COLORS.textDim, fontSize: 12, marginBottom: 10, alignSelf: 'stretch' },
  payRow: { flexDirection: 'row', gap: 12, width: '100%', marginBottom: 8 },
  payBtn: { flex: 1, backgroundColor: COLORS.success, paddingVertical: 14, borderRadius: 14, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(0,255,157,0.4)' },
  payBtnFull: { flex: 0, width: '100%', paddingVertical: 16 },
  payBtnSub: { color: '#000', fontSize: 11, marginTop: 4, opacity: 0.8 },
  payBtnDisabled: { opacity: 0.5 },
  payBtnText: { color: '#000', fontWeight: '900', fontSize: 15 },
  modalCancelBtn: { marginTop: 20, paddingVertical: 12, paddingHorizontal: 24 },
  modalCancelText: { color: COLORS.textDim, fontSize: 14, fontWeight: '600' },
});