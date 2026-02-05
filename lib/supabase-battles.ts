/**
 * Supabase: バトルデータの挿入・更新
 */
import { supabase } from './supabase';

export type BattleMode = 'STREET' | 'GALLERY' | 'WORLD';

/** バトル作成時のグレード（貢献ポイント: street +10, gallery +100, premium +300） */
export type BattleTier = 'street' | 'gallery' | 'premium';

export const CONTRIBUTION_BY_TIER: Record<BattleTier, number> = {
  street: 10,
  gallery: 100,
  premium: 300,
};

export type BattleStatus = 'searching' | 'active' | 'completed' | 'expired';

export type BattleRow = {
  id: string;
  created_at: string;
  creator_address: string;
  player2_address?: string | null;
  mode: BattleMode;
  amount_sol?: number;
  photo_url: string;
  tx_signature?: string | null;
  result?: 'WIN' | 'LOSE' | null;
  my_votes?: number;
  opp_votes?: number;
  status: BattleStatus;
};

/**
 * バトル開始時に 1 件挿入
 * tier: 貢献度（street +10, gallery +100, premium +300）。DB に保存し将来の価格差にも利用可能。
 */
export async function insertBattle(params: {
  creator_address: string;
  mode: BattleMode;
  amount_sol: number;
  photo_url: string;
  tx_signature: string | null;
  tier?: BattleTier;
}): Promise<{ id: string } | null> {
  const modeForDb = params.mode === 'WORLD' ? 'MUSEUM' : params.mode;
  const tier = params.tier ?? 'street';
  const { data, error } = await supabase
    .from('battles')
    .insert({
      creator_address: params.creator_address,
      mode: modeForDb,
      amount_sol: params.amount_sol,
      photo_url: params.photo_url,
      tx_signature: params.tx_signature ?? null,
      status: 'searching',
      tier,
    })
    .select('id')
    .single();

  if (error) {
    console.error('insertBattle error:', error);
    return null;
  }
  return data ? { id: data.id } : null;
}

/**
 * バトル終了時に結果を更新
 */
export async function updateBattleResult(params: {
  battle_id: string;
  result: 'WIN' | 'LOSE';
  my_votes: number;
  opp_votes: number;
}): Promise<boolean> {
  const statusCompleted: BattleStatus = 'completed';
  const { error } = await supabase
    .from('battles')
    .update({
      result: params.result,
      my_votes: params.my_votes,
      opp_votes: params.opp_votes,
      status: statusCompleted,
    })
    .eq('id', params.battle_id);

  if (error) {
    if (error.code === '23514') {
      console.error(
        'updateBattleResult: battles_status_check violated. Ensure DB allows status=completed. Run migration 013_fix_battles_status_check.sql'
      );
    } else {
      console.error('updateBattleResult error:', error);
    }
    return false;
  }
  return true;
}

export type JudgePairItem = { id: string; photo_url: string };

/** 投票一覧用: 他人の進行中バトル1件 */
export type BattleForVotingRow = {
  id: string;
  created_at: string;
  creator_address: string;
  mode: string;
  photo_url: string;
  status: string;
  player2_address?: string | null;
};

/**
 * 投票可能なバトル一覧を取得
 * - status が 'active' または 'searching'（match_making 相当）
 * - creator_address が自分ではない（自分のバトルには投票しない）
 * - 未投票フィルタは一旦なし（全件取得）
 */
export async function getActiveBattlesForVoting(
  current_user_address: string
): Promise<BattleForVotingRow[]> {
  if (!current_user_address?.trim()) return [];
  const addr = current_user_address.trim();

  const { data, error } = await supabase
    .from('battles')
    .select('id, created_at, creator_address, mode, photo_url, status, player2_address')
    .in('status', ['active', 'searching'])
    .eq('is_banned', false)
    .neq('creator_address', addr)
    .not('photo_url', 'is', null)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) {
    if (error.code === '42703') {
      const { data: minData, error: minError } = await supabase
        .from('battles')
        .select('id, created_at, creator_address, mode, photo_url, status')
        .in('status', ['active', 'searching'])
        .neq('creator_address', addr)
        .order('created_at', { ascending: false })
        .limit(50);
      if (minError) {
        console.error('getActiveBattlesForVoting error:', minError);
        return [];
      }
      return (minData ?? []) as BattleForVotingRow[];
    }
    console.error('getActiveBattlesForVoting error:', error);
    return [];
  }
  return (data ?? []) as BattleForVotingRow[];
}

/**
 * 指定ユーザーが既に投票した battle_id 一覧を取得（重複投票防止用）
 */
export async function getVotedBattleIds(voter_address: string): Promise<string[]> {
  if (!voter_address.trim()) return [];
  const { data, error } = await supabase
    .from('votes')
    .select('battle_id')
    .eq('voter_address', voter_address);
  if (error) {
    console.error('getVotedBattleIds error:', error);
    return [];
  }
  return (data ?? []).map((r: { battle_id: string }) => r.battle_id);
}

/**
 * ジャッジ用: status が active のバトルから「自分が未投票」のものを2件ランダムに取得
 * voter_address で votes に記録済みのバトルは除外。自分のバトル (creator_address) も除外。
 */
export async function getBattlesForJudge(voter_address: string): Promise<{ a: JudgePairItem; b: JudgePairItem } | null> {
  if (!voter_address?.trim()) return null;
  const votedIds = await getVotedBattleIds(voter_address);
  const addr = voter_address.trim();

  let data: { id: string; photo_url: string }[] | null = null;
  let error: { code?: string } | null = null;

  const res = await supabase
    .from('battles')
    .select('id, photo_url')
    .eq('status', 'active')
    .eq('is_banned', false)
    .neq('creator_address', addr)
    .not('photo_url', 'is', null)
    .limit(50);
  data = res.data;
  error = res.error;

  if (error?.code === '42703') {
    const fallback = await supabase
      .from('battles')
      .select('id, photo_url')
      .eq('status', 'active')
      .neq('creator_address', addr)
      .not('photo_url', 'is', null)
      .limit(50);
    data = fallback.data;
    error = fallback.error;
  }

  if (error) {
    console.error('getBattlesForJudge error:', error);
    return null;
  }

  const votedSet = new Set(votedIds);
  const rows = ((data ?? []) as { id: string; photo_url: string }[]).filter((r) => !votedSet.has(r.id));

  if (rows.length < 2) return null;

  const shuffled = [...rows].sort(() => Math.random() - 0.5);
  const a = shuffled[0];
  let b = shuffled[1];
  if (a.id === b.id && rows.length > 2) {
    b = shuffled[2];
  }
  return { a: { id: a.id, photo_url: a.photo_url }, b: { id: b.id, photo_url: b.photo_url } };
}

/**
 * 指定バトルを含むジャッジペアを取得（カードタップで投票画面に入ったとき用）
 * A = 指定バトル、B = 別の未投票バトル。自分のバトルには投票させない。
 */
export async function getJudgePairIncluding(
  battle_id: string,
  voter_address: string
): Promise<{ a: JudgePairItem; b: JudgePairItem } | null> {
  if (!battle_id?.trim() || !voter_address?.trim()) return null;
  const addr = voter_address.trim();
  const votedIds = await getVotedBattleIds(voter_address);
  if (votedIds.includes(battle_id)) return null;

  let battleData: { id: string; photo_url: string; creator_address?: string } | null = null;
  let battleError: { code?: string } | null = null;
  const battleRes = await supabase
    .from('battles')
    .select('id, photo_url, creator_address')
    .eq('id', battle_id)
    .eq('status', 'active')
    .eq('is_banned', false)
    .not('photo_url', 'is', null)
    .maybeSingle();
  battleData = battleRes.data;
  battleError = battleRes.error;

  if (battleError?.code === '42703') {
    const fallback = await supabase
      .from('battles')
      .select('id, photo_url, creator_address')
      .eq('id', battle_id)
      .eq('status', 'active')
      .not('photo_url', 'is', null)
      .maybeSingle();
    battleData = fallback.data;
    battleError = fallback.error;
  }

  if (battleError || !battleData) return null;
  if ((battleData as { creator_address?: string }).creator_address === addr) return null;
  const selected = { id: battleData.id, photo_url: battleData.photo_url };

  let others: { id: string; photo_url: string }[] | null = null;
  let othersError: { code?: string } | null = null;
  const othersRes = await supabase
    .from('battles')
    .select('id, photo_url')
    .eq('status', 'active')
    .eq('is_banned', false)
    .neq('id', battle_id)
    .neq('creator_address', addr)
    .not('photo_url', 'is', null)
    .limit(30);
  others = othersRes.data;
  othersError = othersRes.error;

  if (othersError?.code === '42703') {
    const fallback = await supabase
      .from('battles')
      .select('id, photo_url')
      .eq('status', 'active')
      .neq('id', battle_id)
      .neq('creator_address', addr)
      .not('photo_url', 'is', null)
      .limit(30);
    others = fallback.data;
    othersError = fallback.error;
  }

  if (othersError) return { a: selected, b: selected };

  const votedSet = new Set(votedIds);
  const otherRows = ((others ?? []) as { id: string; photo_url: string }[]).filter((r) => !votedSet.has(r.id));
  const other = otherRows.length > 0 ? otherRows[Math.floor(Math.random() * otherRows.length)] : null;

  if (!other) return { a: selected, b: selected };
  return { a: selected, b: { id: other.id, photo_url: other.photo_url } };
}


/**
 * 投票を記録し、該当バトルの my_votes を +1（重複投票は votes の UNIQUE 制約で弾かれる）
 * @returns 成功時 true、重複投票などで失敗時 false
 */
export async function recordVote(
  battle_id: string,
  voter_address: string,
  choice: 'A' | 'B'
): Promise<boolean> {
  const { error: insertError } = await supabase
    .from('votes')
    .insert({ battle_id, voter_address, choice });

  if (insertError) {
    if (insertError.code === '23505') {
      console.warn('recordVote: duplicate vote ignored', battle_id, voter_address);
    } else {
      console.error('recordVote error:', insertError);
    }
    return false;
  }

  return incrementBattleVote(battle_id, 'my_votes');
}

const ONE_HOUR_MS = 60 * 60 * 1000;
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

/**
 * 24時間経過した searching バトルを expired に更新（Profile 画面ロード時などに呼ぶ）
 */
export async function markSearchingExpiredAfter24h(): Promise<number> {
  const cutoff = new Date(Date.now() - TWENTY_FOUR_HOURS_MS).toISOString();
  const { data, error } = await supabase
    .from('battles')
    .update({ status: 'expired' })
    .eq('status', 'searching')
    .lt('created_at', cutoff)
    .select('id');

  if (error) {
    console.error('markSearchingExpiredAfter24h error:', error);
    return 0;
  }
  return Array.isArray(data) ? data.length : 0;
}

/**
 * 自分の「マッチング待ち」バトル一覧（status = searching）
 */
export type SearchingBattleRow = {
  id: string;
  created_at: string;
  creator_address: string;
  mode: string;
  amount_sol: number;
  photo_url: string;
  status: string;
};

export async function getMySearchingBattles(creator_address: string): Promise<SearchingBattleRow[]> {
  if (!creator_address?.trim()) return [];
  const addr = creator_address.trim();
  const { data, error } = await supabase
    .from('battles')
    .select('id, created_at, creator_address, mode, amount_sol, photo_url, status')
    .eq('creator_address', addr)
    .eq('status', 'searching')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('getMySearchingBattles error:', error);
    return [];
  }
  return (data ?? []) as SearchingBattleRow[];
}

/**
 * バトルをキャンセル（status → expired）。返金は別途サーバー/Edge Function で処理想定。
 */
export async function cancelBattle(battle_id: string): Promise<boolean> {
  if (!battle_id?.trim()) return false;
  const { error } = await supabase
    .from('battles')
    .update({ status: 'expired' })
    .eq('id', battle_id);

  if (error) {
    console.error('cancelBattle error:', error);
    return false;
  }
  return true;
}

/** Bot 用の固定アドレス・写真（Fill with Bot 用） */
export const BOT_OPPONENT_ADDRESS = 'WorldShot_Bot_Opponent_Address_000000000000';
const BOT_PHOTO_URL = 'https://picsum.photos/600/600?random=bot';

/**
 * 指定バトルに Bot を対戦相手として参加させ、status を active にする
 */
export async function fillBattleWithBot(battle_id: string): Promise<{ ok: boolean; message: string }> {
  if (!battle_id?.trim()) return { ok: false, message: 'Invalid battle id' };

  const payload: { player2_address: string; status: 'active'; player2_photo_url?: string } = {
    player2_address: BOT_OPPONENT_ADDRESS,
    status: 'active',
  };
  try {
    const { error } = await supabase
      .from('battles')
      .update({ ...payload, player2_photo_url: BOT_PHOTO_URL })
      .eq('id', battle_id)
      .eq('status', 'searching');

    if (error) {
      if (error.code === '42703') {
        const { error: err2 } = await supabase
          .from('battles')
          .update({ player2_address: BOT_OPPONENT_ADDRESS, status: 'active' })
          .eq('id', battle_id)
          .eq('status', 'searching');
        if (err2) {
          console.error('fillBattleWithBot error:', err2);
          return { ok: false, message: err2.message };
        }
        return { ok: true, message: 'Bot joined. Battle is now active.' };
      }
      console.error('fillBattleWithBot error:', error);
      return { ok: false, message: error.message };
    }
    return { ok: true, message: 'Bot joined. Battle is now active.' };
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Unknown error';
    return { ok: false, message: msg };
  }
}

/**
 * 1時間経過した searching/active バトルを終了扱いにする（投票数で勝敗、同点はランダム）
 * アプリ起動時や Battle/Judge 画面ロード時に呼ぶ
 */
export async function checkExpiredBattles(): Promise<number> {
  const oneHourAgo = new Date(Date.now() - ONE_HOUR_MS).toISOString();

  const { data: expired, error: fetchError } = await supabase
    .from('battles')
    .select('id, my_votes, opp_votes')
    .in('status', ['searching', 'active'])
    .lt('created_at', oneHourAgo);

  if (fetchError) {
    console.error('checkExpiredBattles fetch error:', fetchError);
    return 0;
  }

  const rows = (expired ?? []) as { id: string; my_votes: number; opp_votes: number }[];
  let updated = 0;

  for (const row of rows) {
    const my = row.my_votes ?? 0;
    const opp = row.opp_votes ?? 0;
    const result: 'WIN' | 'LOSE' =
      my > opp ? 'WIN' : opp > my ? 'LOSE' : Math.random() > 0.5 ? 'WIN' : 'LOSE';

    const ok = await updateBattleResult({
      battle_id: row.id,
      result,
      my_votes: my,
      opp_votes: opp,
    });
    if (ok) updated++;
  }

  return updated;
}

/**
 * 自分が参加している進行中バトル一覧（creator_address が自分）
 * Note: player2_address カラムがない場合は creator_address のみで検索
 */
export async function getMyActiveBattles(creator_address: string): Promise<BattleRow[]> {
  if (!creator_address?.trim()) return [];
  const addr = creator_address.trim();
  
  // まず必須カラムのみで検索（player2_addressがない可能性を考慮）
  const { data, error } = await supabase
    .from('battles')
    .select('id, created_at, creator_address, mode, photo_url, status')
    .eq('creator_address', addr)
    .in('status', ['searching', 'active'])
    .order('created_at', { ascending: false });

  if (error) {
    // カラムが存在しないエラーの場合、さらに単純化
    if (error.code === '42703') {
      console.warn('getMyActiveBattles: column not found, trying minimal query');
      const { data: minData, error: minError } = await supabase
        .from('battles')
        .select('id, created_at, mode, photo_url, status')
        .order('created_at', { ascending: false })
        .limit(10);
      
      if (minError) {
        console.error('getMyActiveBattles minimal query error:', minError);
        return [];
      }
      return (minData ?? []) as BattleRow[];
    }
    console.error('getMyActiveBattles error:', error);
    return [];
  }
  return (data ?? []) as BattleRow[];
}

/**
 * デモ用: バトルを即時終了しランダムで勝敗を設定（status → completed, result → WIN/LOSE）
 */
export async function forceEndBattleDemo(battle_id: string): Promise<boolean> {
  const result: 'WIN' | 'LOSE' = Math.random() > 0.5 ? 'WIN' : 'LOSE';
  const myVotes = result === 'WIN' ? 15 : 10;
  const oppVotes = result === 'WIN' ? 10 : 15;
  const { error } = await supabase
    .from('battles')
    .update({
      status: 'completed',
      result,
      my_votes: myVotes,
      opp_votes: oppVotes,
    })
    .eq('id', battle_id);

  if (error) {
    console.error('forceEndBattleDemo error:', error);
    return false;
  }
  return true;
}

/**
 * 指定バトルの my_votes または opp_votes を +1 する（ジャッジ投票用）
 */
export async function incrementBattleVote(
  battle_id: string,
  field: 'my_votes' | 'opp_votes'
): Promise<boolean> {
  const { data: row, error: fetchError } = await supabase
    .from('battles')
    .select('my_votes, opp_votes')
    .eq('id', battle_id)
    .single();

  if (fetchError || !row) {
    console.error('incrementBattleVote fetch error:', fetchError);
    return false;
  }

  const current = field === 'my_votes' ? (row.my_votes ?? 0) : (row.opp_votes ?? 0);
  const next = current + 1;

  const { error: updateError } = await supabase
    .from('battles')
    .update(field === 'my_votes' ? { my_votes: next } : { opp_votes: next })
    .eq('id', battle_id);

  if (updateError) {
    console.error('incrementBattleVote update error:', updateError);
    return false;
  }
  return true;
}

const REPORT_BAN_THRESHOLD = 3;

/**
 * 不適切コンテンツを通報する。重複通報は拒否。report_count が REPORT_BAN_THRESHOLD 以上で is_banned = true。
 * @returns { ok, alreadyReported? } 成功時 ok: true。重複通報時 ok: false, alreadyReported: true。
 */
export async function recordReport(
  battle_id: string,
  reporter_address: string
): Promise<{ ok: boolean; alreadyReported?: boolean }> {
  const bid = battle_id?.trim();
  const addr = reporter_address?.trim();
  if (!bid || !addr) return { ok: false };

  const { error: insertError } = await supabase
    .from('reports')
    .insert({ battle_id: bid, reporter_address: addr });

  if (insertError) {
    if (insertError.code === '23505') return { ok: false, alreadyReported: true };
    if (insertError.code === '42703') return { ok: false };
    console.error('recordReport insert error:', insertError);
    return { ok: false };
  }

  const { data: row, error: fetchError } = await supabase
    .from('battles')
    .select('report_count')
    .eq('id', bid)
    .single();

  if (fetchError || !row) return { ok: true };
  const current = typeof (row as { report_count?: number }).report_count === 'number' ? (row as { report_count: number }).report_count : 0;
  const next = current + 1;

  const updatePayload: { report_count: number; is_banned?: boolean } = { report_count: next };
  if (next >= REPORT_BAN_THRESHOLD) updatePayload.is_banned = true;

  const { error: updateError } = await supabase
    .from('battles')
    .update(updatePayload)
    .eq('id', bid);

  if (updateError) {
    if (updateError.code === '42703') return { ok: true };
    console.error('recordReport update error:', updateError);
    return { ok: false };
  }
  return { ok: true };
}

/** 管理者用: Active なバトル一覧（Inject Dummy Votes 用） */
export type AdminBattleRow = { id: string; status: string; mode?: string; created_at: string; my_votes?: number; opp_votes?: number };

export async function getActiveBattlesForAdmin(): Promise<AdminBattleRow[]> {
  const { data, error } = await supabase
    .from('battles')
    .select('id, status, mode, created_at, my_votes, opp_votes')
    .in('status', ['active', 'searching'])
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) {
    console.error('getActiveBattlesForAdmin error:', error);
    return [];
  }
  return (data ?? []) as AdminBattleRow[];
}

const DUMMY_VOTER_PREFIX = 'dummy_admin_7_7_';

/**
 * 管理者用: 指定バトル＋別の1件に合計14票（7-7）を注入し、15票目で勝敗が付く状態にする
 */
export async function injectDummyVotesToPair(battle_id_a: string): Promise<{ ok: boolean; message: string }> {
  if (!battle_id_a?.trim()) return { ok: false, message: 'Invalid battle id' };

  const list = await getActiveBattlesForAdmin();
  const other = list.find((b) => b.id !== battle_id_a);
  if (!other) return { ok: false, message: 'Need at least 2 active battles' };

  const battle_id_b = other.id;

  const votesToInsert: { battle_id: string; voter_address: string; choice: 'A' | 'B' }[] = [];
  for (let i = 0; i < 7; i++) {
    votesToInsert.push({ battle_id: battle_id_a, voter_address: `${DUMMY_VOTER_PREFIX}a_${battle_id_a.slice(0, 8)}_${i}`, choice: 'A' });
  }
  for (let i = 0; i < 7; i++) {
    votesToInsert.push({ battle_id: battle_id_b, voter_address: `${DUMMY_VOTER_PREFIX}b_${battle_id_b.slice(0, 8)}_${i}`, choice: 'B' });
  }

  const { error: insertError } = await supabase.from('votes').insert(votesToInsert);
  if (insertError) {
    if (insertError.code === '23505') return { ok: false, message: 'Already injected (duplicate)' };
    console.error('injectDummyVotesToPair insert error:', insertError);
    return { ok: false, message: insertError.message };
  }

  const { error: updateA } = await supabase.from('battles').update({ my_votes: 7 }).eq('id', battle_id_a);
  const { error: updateB } = await supabase.from('battles').update({ my_votes: 7 }).eq('id', battle_id_b);
  if (updateA || updateB) {
    console.error('injectDummyVotesToPair update error:', updateA || updateB);
    return { ok: false, message: 'Votes inserted but battle update failed' };
  }
  return { ok: true, message: '14 votes (7-7) injected. Cast 15th vote on Judge to resolve.' };
}

/** Picsum / Unsplash ベースのダミー画像URL（管理者用 Generate Dummy Battles） */
const DEFAULT_DUMMY_PHOTO_URLS = [
  'https://images.unsplash.com/photo-1514525253440-b393452e8d26?w=800&q=80', // street snap
  'https://images.unsplash.com/photo-1542051841857-5f90071e7989?w=800&q=80', // neon city
  'https://images.unsplash.com/photo-1534447677768-be436bb09401?w=800&q=80', // city lights
  'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?w=800&q=80', // cafe
  'https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?w=800&q=80', // sweets
  'https://images.unsplash.com/photo-1496307042754-b4aa456c4a2d?w=800&q=80', // coffee
];

/**
 * 月間テーマごとのダミー画像セット（monthly_themes.year_month と揃える）
 * - Supabase 上のテーマテキストとゆるく対応する雰囲気の画像を選定
 */
const THEME_DUMMY_PHOTO_URLS: Record<string, string[]> = {
  '2026-01': [
    'https://images.unsplash.com/photo-1512496015851-a90fb38ba796?w=800&q=80', // essentials / bag
    'https://images.unsplash.com/photo-1517964105599-df7cba0e09d9?w=800&q=80',
  ],
  '2026-02': [
    'https://images.unsplash.com/photo-1514996937319-344454492b37?w=800&q=80', // sweets
    'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=800&q=80',
  ],
  '2026-03': [
    'https://images.unsplash.com/photo-1491884662610-dfcd28f30cf8?w=800&q=80', // street
    'https://images.unsplash.com/photo-1494783367193-149034c05e8f?w=800&q=80',
  ],
  '2026-04': [
    'https://images.unsplash.com/photo-1525253086316-d0c936c814f8?w=800&q=80', // cute
    'https://images.unsplash.com/photo-1543857778-c4a1a3e0b2eb?w=800&q=80',
  ],
  '2026-05': [
    'https://images.unsplash.com/photo-1465145498025-928c7a71cab8?w=800&q=80', // green
    'https://images.unsplash.com/photo-1463107971871-fbac9ddb920f?w=800&q=80',
  ],
  '2026-06': [
    'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=800&q=80', // coffee
    'https://images.unsplash.com/photo-1477764227684-8c4e5bca6f0d?w=800&q=80',
  ],
  '2026-07': [
    'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=800&q=80', // sky
    'https://images.unsplash.com/photo-1496307042754-b4aa456c4a2d?w=800&q=80',
  ],
  '2026-08': [
    'https://images.unsplash.com/photo-1513553404607-988bf2703777?w=800&q=80', // refreshing drinks
    'https://images.unsplash.com/photo-1497534446932-c925b458314e?w=800&q=80',
  ],
  '2026-09': [
    'https://images.unsplash.com/photo-1505414059837-923c83968ba3?w=800&q=80', // monochrome
    'https://images.unsplash.com/photo-1499673610122-01c7122c5dcb?w=800&q=80',
  ],
  '2026-10': [
    'https://images.unsplash.com/photo-1469474968028-56623f02e42e?w=800&q=80', // lights / neon
    'https://images.unsplash.com/photo-1500534314211-0a24cd03f2c0?w=800&q=80',
  ],
  '2026-11': [
    'https://images.unsplash.com/photo-1483721310020-03333e577078?w=800&q=80', // shoes / steps
    'https://images.unsplash.com/photo-1514996937319-344454492b37?w=800&q=80',
  ],
  '2026-12': [
    'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=800&q=80', // delicious
    'https://images.unsplash.com/photo-1490645935967-10de6ba17061?w=800&q=80',
  ],
};

function getDummyPhotoUrlsForCurrentMonth(yearMonth: string | null): string[] {
  if (yearMonth && THEME_DUMMY_PHOTO_URLS[yearMonth]) {
    return THEME_DUMMY_PHOTO_URLS[yearMonth];
  }
  return DEFAULT_DUMMY_PHOTO_URLS;
}

const DUMMY_CREATOR = 'dummy_admin_generator';

/** ダミー用の固定 UUID（creator_id 必須対策） */
const DUMMY_CREATOR_ID = '00000000-0000-4000-8000-000000000001';

/**
 * 管理者用: ダミー画像で active なバトルを複数件 INSERT（Judge で投票対象を用意）
 * - 月間テーマ（`monthly_themes.year_month`）に沿った画像セットを使用
 * - Judge 画面では通常のバトルと同様に投票され、1 ジャッジごとに SKR が +1 される
 */
export async function generateDummyBattles(count: number = 5): Promise<{ ok: boolean; message: string; inserted: number }> {
  // 今月の year_month を算出（例: 2026-02）
  const now = new Date();
  const yearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  // Supabase の monthly_themes から今月の行があれば取得（失敗しても問題なく続行）
  let activeYearMonth: string | null = null;
  try {
    const { data, error } = await supabase
      .from('monthly_themes')
      .select('year_month')
      .eq('year_month', yearMonth)
      .maybeSingle();
    if (!error && data?.year_month) {
      activeYearMonth = data.year_month;
    }
  } catch {
    activeYearMonth = null;
  }

  const candidateUrls = getDummyPhotoUrlsForCurrentMonth(activeYearMonth);
  const toInsert = Math.min(Math.max(1, count), candidateUrls.length);
  const baseUrl = candidateUrls[0];
  const rows = Array.from({ length: toInsert }, (_, i) => {
    const photoUrl = candidateUrls[i] ?? baseUrl;
    return {
      creator_address: DUMMY_CREATOR,
      status: 'active' as const,
      photo_url: photoUrl,
      mode: 'STREET',
      amount_sol: 0,
      tx_signature: null,
      tier: 'street',
      is_banned: false,
    };
  });

  const { data, error } = await supabase
    .from('battles')
    .insert(rows)
    .select('id');

  if (error) {
    console.error('generateDummyBattles error:', error);
    return { ok: false, message: error.message, inserted: 0 };
  }
  const inserted = Array.isArray(data) ? data.length : 0;
  return { ok: true, message: `${inserted} dummy battles created. Check Judge tab.`, inserted };
}
