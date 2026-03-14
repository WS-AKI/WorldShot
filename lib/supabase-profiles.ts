/**
 * Supabase: プロフィール・チーム
 */
import { supabase } from './supabase';

export type ProfileRank = 'OBSERVER' | 'STREET' | 'STUDIO' | 'GALLERY' | 'ICON';

export type ProfileRow = {
  id: string;
  created_at: string;
  wallet_address: string;
  team_id: string | null;
  battles_count: number;
  wins: number;
  rank: ProfileRank;
  skr: number;
  stamina?: number;
  team_contribution?: number;
  /** ログインボーナス最終受け取り日 (YYYY-MM-DD) */
  last_daily_bonus_claimed_at?: string | null;
};

export type TeamRow = {
  id: string;
  created_at: string;
  name: string;
  leader_address: string;
};

/**
 * ウォレットアドレスでプロフィール取得（なければ null）
 */
export async function getProfile(wallet_address: string): Promise<ProfileRow | null> {
  if (!wallet_address?.trim()) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('wallet_address', wallet_address.trim())
    .maybeSingle();

  if (error) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.error('getProfile error:', error);
    return null;
  }
  return data as ProfileRow | null;
}

/**
 * プロフィール作成 or 更新（upsert）
 */
export async function upsertProfile(params: {
  wallet_address: string;
  battles_count?: number;
  wins?: number;
  rank?: ProfileRank;
  team_id?: string | null;
}): Promise<boolean> {
  const addr = params.wallet_address?.trim();
  if (!addr) return false;
  const { error } = await supabase.from('profiles').upsert(
    {
      wallet_address: addr,
      battles_count: params.battles_count ?? 0,
      wins: params.wins ?? 0,
      rank: params.rank ?? 'OBSERVER',
      team_id: params.team_id ?? null,
    },
    { onConflict: 'wallet_address' }
  );
  if (error) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.error('upsertProfile error:', error);
    return false;
  }
  return true;
}

/**
 * チームIDでチーム取得
 * team_id が null/undefined/空文字の場合は API を呼ばず null を返す（クラッシュ防止）
 */
export async function getTeam(team_id: string | null | undefined): Promise<TeamRow | null> {
  if (team_id == null || typeof team_id !== 'string') return null;
  const tid = team_id.trim();
  if (!tid) return null;
  const { data, error } = await supabase
    .from('teams')
    .select('*')
    .eq('id', tid)
    .maybeSingle();
  if (error) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.error('getTeam error:', error);
    return null;
  }
  return data as TeamRow | null;
}

/**
 * チームのメンバー数（profiles で team_id が一致する件数）
 * team_id が null/undefined/空文字の場合は API を呼ばず 0 を返す（クラッシュ防止）
 */
export async function getTeamMemberCount(team_id: string | null | undefined): Promise<number> {
  if (team_id == null || typeof team_id !== 'string') return 0;
  const tid = team_id.trim();
  if (!tid) return 0;
  const { count, error } = await supabase
    .from('profiles')
    .select('*', { count: 'exact', head: true })
    .eq('team_id', tid);
  if (error) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.error('getTeamMemberCount error:', error);
    return 0;
  }
  return count ?? 0;
}

/**
 * チーム作成（team_name のバリデーション強化）
 */
export async function createTeam(name: string, leader_address: string): Promise<{ id: string } | null> {
  const trimmedName = name?.trim();
  const trimmedAddress = leader_address?.trim();
  
  if (!trimmedName) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.error('createTeam: team name is empty');
    return null;
  }
  if (!trimmedAddress) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.error('createTeam: leader_address is empty');
    return null;
  }
  
  const { data, error } = await supabase
    .from('teams')
    .insert({ name: trimmedName, leader_address: trimmedAddress })
    .select('id')
    .single();
  if (error) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.error('createTeam error:', error);
    return null;
  }
  return data ? { id: data.id } : null;
}

/**
 * チーム作成＋作成者をリーダーとして即加入（INSERT → UPDATE profiles.team_id）
 * 両方成功時のみ { id } を返す。失敗時は null。
 */
export async function createTeamAndJoinLeader(name: string, leader_address: string): Promise<{ id: string } | null> {
  const res = await createTeam(name, leader_address);
  if (!res?.id) return null;
  const joined = await joinTeam(leader_address, res.id);
  if (!joined) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.error('createTeamAndJoinLeader: team created but leader join failed', res.id);
    return null;
  }
  return res;
}

/**
 * チームから脱退（profiles.team_id を NULL に更新）
 */
export async function leaveTeam(wallet_address: string): Promise<boolean> {
  const addr = wallet_address?.trim();
  if (!addr) return false;
  const { error } = await supabase
    .from('profiles')
    .update({ team_id: null })
    .eq('wallet_address', addr);
  if (error) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.error('leaveTeam error:', error);
    return false;
  }
  return true;
}

/**
 * 既存チーム一覧（参加用。id, name, created_at を返す）
 */
export async function getTeamsList(): Promise<{ id: string; name: string; created_at: string }[]> {
  const { data, error } = await supabase
    .from('teams')
    .select('id, name, created_at')
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.error('getTeamsList error:', error);
    return [];
  }
  return (data ?? []) as { id: string; name: string; created_at: string }[];
}

/**
 * チームの total_score を加算する（活動量ベース。勝敗に関係なくプレイ回数で加算）
 * ジャッジ投票: +1、バトル作成: +10 など。amount 省略時は 1。
 * teams テーブルに total_score カラムがない場合はスキップして true を返す。
 */
export async function incrementTeamScore(
  team_id: string | null | undefined,
  amount: number = 1
): Promise<boolean> {
  if (team_id == null || typeof team_id !== 'string' || !team_id.trim()) return true;
  if (amount <= 0) return true;
  const tid = team_id.trim();
  const { data: row, error: fetchError } = await supabase
    .from('teams')
    .select('total_score')
    .eq('id', tid)
    .maybeSingle();
  if (fetchError) {
    if (fetchError.code === '42703') return true;
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.error('incrementTeamScore fetch error:', fetchError);
    return false;
  }
  if (!row) return true;
  const current = typeof (row as { total_score?: number }).total_score === 'number' ? (row as { total_score: number }).total_score : 0;
  const { error: updateError } = await supabase
    .from('teams')
    .update({ total_score: current + amount })
    .eq('id', tid);
  if (updateError) {
    if (updateError.code === '42703') return true;
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.error('incrementTeamScore update error:', updateError);
    return false;
  }
  return true;
}

/**
 * チームに参加（プロフィールの team_id を更新。プロフィールが無ければ作成）
 */
export async function joinTeam(wallet_address: string, team_id: string): Promise<boolean> {
  const addr = wallet_address?.trim();
  const tid = typeof team_id === 'string' ? team_id.trim() : team_id;
  
  if (!addr || !tid) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.error('joinTeam: invalid wallet_address or team_id');
    return false;
  }
  
  const existing = await getProfile(addr);
  if (existing) {
    const { error } = await supabase
      .from('profiles')
      .update({ team_id: tid })
      .eq('wallet_address', addr);
    if (error) {
      if (typeof __DEV__ !== 'undefined' && __DEV__) console.error('joinTeam update error:', error);
      return false;
    }
    return true;
  }
  return upsertProfile({ wallet_address: addr, team_id: tid });
}

/**
 * 指定ウォレットのプロフィールの skr を加算（運営ウォレット用）
 * 運営のプロフィールが存在しない場合はスキップして true を返す。
 */
export async function incrementProfileSkr(wallet_address: string, amount: number): Promise<boolean> {
  const addr = wallet_address?.trim();
  if (!addr || amount <= 0) return false;

  const { data: row, error: fetchError } = await supabase
    .from('profiles')
    .select('skr')
    .eq('wallet_address', addr)
    .maybeSingle();

  if (fetchError) {
    if (fetchError.code === '42703') {
      return true;
    }
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.error('incrementProfileSkr fetch error:', fetchError);
    return false;
  }
  if (!row) return true;

  const currentSkr = typeof (row as ProfileRow).skr === 'number' ? (row as ProfileRow).skr : 0;
  const newSkr = currentSkr + amount;

  const { error: updateError } = await supabase
    .from('profiles')
    .update({ skr: newSkr })
    .eq('wallet_address', addr);

  if (updateError) {
    if (updateError.code === '42703') {
      return true;
    }
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.error('incrementProfileSkr update error:', updateError);
    return false;
  }
  return true;
}

/**
 * 指定ウォレットのプロフィールの skr を減算（ガチャ等の消費用）
 * 残高不足の場合は false。プロフィールが無い場合はスキップして true。
 */
export async function decrementProfileSkr(wallet_address: string, amount: number): Promise<boolean> {
  const addr = wallet_address?.trim();
  if (!addr || amount <= 0) return false;

  const { data: row, error: fetchError } = await supabase
    .from('profiles')
    .select('skr')
    .eq('wallet_address', addr)
    .maybeSingle();

  if (fetchError) {
    if (fetchError.code === '42703') return true;
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.error('decrementProfileSkr fetch error:', fetchError);
    return false;
  }
  if (!row) return true;

  const currentSkr = typeof (row as ProfileRow).skr === 'number' ? (row as ProfileRow).skr : 0;
  if (currentSkr < amount) return false;

  const newSkr = currentSkr - amount;
  const { error: updateError } = await supabase
    .from('profiles')
    .update({ skr: newSkr })
    .eq('wallet_address', addr);

  if (updateError) {
    if (updateError.code === '42703') return true;
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.error('decrementProfileSkr update error:', updateError);
    return false;
  }
  return true;
}

/**
 * デバッグ用：指定ウォレットの profiles.skr を指定額だけ加算する。
 * 有料ガチャのテスト用。
 */
export async function debugAddSkr(wallet_address: string, amount: number): Promise<boolean> {
  return incrementProfileSkr(wallet_address, amount);
}

/**
 * 指定ウォレットのプロフィールの team_contribution を加算（バトル作成時の貢献ポイント）
 * カラムが無い場合はスキップして true を返す。
 */
export async function incrementProfileTeamContribution(
  wallet_address: string,
  amount: number
): Promise<boolean> {
  const addr = wallet_address?.trim();
  if (!addr || amount <= 0) return false;

  const { data: row, error: fetchError } = await supabase
    .from('profiles')
    .select('team_contribution')
    .eq('wallet_address', addr)
    .maybeSingle();

  if (fetchError) {
    if (fetchError.code === '42703') return true;
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.error('incrementProfileTeamContribution fetch error:', fetchError);
    return false;
  }
  if (!row) return true;

  const current =
    typeof (row as { team_contribution?: number }).team_contribution === 'number'
      ? (row as { team_contribution: number }).team_contribution
      : 0;
  const next = current + amount;

  const { error: updateError } = await supabase
    .from('profiles')
    .update({ team_contribution: next })
    .eq('wallet_address', addr);

  if (updateError) {
    if (updateError.code === '42703') return true;
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.error('incrementProfileTeamContribution update error:', updateError);
    return false;
  }
  return true;
}

const STAMINA_MAX = 25;
const STAMINA_RECOVERY_INTERVAL_MS = 10 * 60 * 1000; // 10分で1回復

/**
 * DB 上のスタミナ値と stamina_updated_at を読み取り、
 * 経過時間に応じた自動回復分を加算して返す。
 * 回復があった場合は DB も更新する。
 */
export async function getRecoveredStamina(wallet_address: string): Promise<number> {
  const addr = wallet_address?.trim();
  if (!addr) return STAMINA_MAX;

  const { data: row, error } = await supabase
    .from('profiles')
    .select('stamina, stamina_updated_at')
    .eq('wallet_address', addr)
    .maybeSingle();

  if (error || !row) return STAMINA_MAX;

  const raw = row as { stamina?: number; stamina_updated_at?: string | null };
  const dbStamina = typeof raw.stamina === 'number' ? raw.stamina : STAMINA_MAX;
  if (dbStamina >= STAMINA_MAX) return STAMINA_MAX;

  const updatedAt = raw.stamina_updated_at ? new Date(raw.stamina_updated_at).getTime() : Date.now();
  const elapsedMs = Math.max(0, Date.now() - updatedAt);
  const recovered = Math.floor(elapsedMs / STAMINA_RECOVERY_INTERVAL_MS);

  if (recovered <= 0) return dbStamina;

  const newStamina = Math.min(STAMINA_MAX, dbStamina + recovered);
  if (newStamina !== dbStamina) {
    await supabase
      .from('profiles')
      .update({ stamina: newStamina, stamina_updated_at: new Date().toISOString() })
      .eq('wallet_address', addr);
  }
  return newStamina;
}

/** ジャッジ用: スタミナを1消費（時間経過回復を先に適用）。0の場合は消費せず false */
export async function consumeStamina(wallet_address: string): Promise<{ ok: boolean; remaining: number }> {
  const addr = wallet_address?.trim();
  if (!addr) return { ok: false, remaining: 0 };

  const current = await getRecoveredStamina(addr);
  if (current <= 0) return { ok: false, remaining: 0 };

  const remaining = current - 1;
  const { error: updateError } = await supabase
    .from('profiles')
    .update({ stamina: remaining, stamina_updated_at: new Date().toISOString() })
    .eq('wallet_address', addr);

  if (updateError) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.error('consumeStamina update error:', updateError);
    return { ok: false, remaining: current };
  }
  return { ok: true, remaining };
}

const DAILY_BONUS_STAMINA = 25;
const DAILY_BONUS_EVOLUTION_REDUCTION_MINUTES = 30;

/**
 * ログインボーナス: 1日1回まで。スタミナ全回復＋BABYモンスターの進化時間を短縮。
 * @returns { claimed: true, stamina: 25 } 受け取った場合。すでに受け取り済みなら { claimed: false }
 */
export async function claimDailyBonus(wallet_address: string): Promise<{
  claimed: boolean;
  stamina?: number;
}> {
  const addr = wallet_address?.trim();
  if (!addr) return { claimed: false };

  const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD UTC

  const { data: row, error: fetchError } = await supabase
    .from('profiles')
    .select('stamina, last_daily_bonus_claimed_at')
    .eq('wallet_address', addr)
    .maybeSingle();

  if (fetchError || !row) return { claimed: false };
  const lastClaimed = (row as { last_daily_bonus_claimed_at?: string | null }).last_daily_bonus_claimed_at;
  if (lastClaimed === today) return { claimed: false };

  const { error: updateError } = await supabase
    .from('profiles')
    .update({
      stamina: DAILY_BONUS_STAMINA,
      stamina_updated_at: new Date().toISOString(),
      last_daily_bonus_claimed_at: today,
    })
    .eq('wallet_address', addr);

  if (updateError) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.warn('claimDailyBonus profile update error:', updateError);
    return { claimed: false };
  }

  // BABY モンスターの進化時間を短縮（卵の孵化時間＝進化待ち時間の短縮）
  const { data: babies } = await supabase
    .from('monsters')
    .select('id, time_reduction_minutes')
    .eq('owner_wallet', addr)
    .eq('status', 'BABY');

  const list = (babies ?? []) as { id: string; time_reduction_minutes?: number | null }[];
  for (const b of list) {
    const next = (b.time_reduction_minutes ?? 0) + DAILY_BONUS_EVOLUTION_REDUCTION_MINUTES;
    await supabase.from('monsters').update({ time_reduction_minutes: next }).eq('id', b.id);
  }

  return { claimed: true, stamina: DAILY_BONUS_STAMINA };
}
