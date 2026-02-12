-- ============================================================
-- WorldShot: Storage 設定の確認用
-- Supabase Dashboard > SQL Editor に貼り付けて Run で実行
-- 「battle-photos があるか」「アップロード用ポリシーがあるか」を表示します
-- ============================================================

-- 1. バケット一覧（battle-photos があれば 1 行出る）
SELECT
  id AS bucket_id,
  name,
  public,
  created_at
FROM storage.buckets
WHERE id = 'battle-photos';

-- 2. storage.objects のポリシー一覧（battle-photos 関連）
SELECT
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd
FROM pg_policies
WHERE schemaname = 'storage'
  AND tablename = 'objects'
  AND (
    policyname LIKE '%battle-photos%'
    OR policyname LIKE '%battle_photos%'
  )
ORDER BY policyname;
