-- ============================================================
-- WorldShot: Storage バケット battle-photos の RLS ポリシー
-- アプリから anon で写真アップロード・公開URL取得できるようにする
-- Supabase Dashboard > SQL Editor で実行してください。
-- 事前に Storage > New bucket で "battle-photos" を public で作成してください。
-- ============================================================

-- アップロード許可: anon / authenticated が battle-photos に INSERT 可能
CREATE POLICY "Allow anon upload battle-photos"
ON storage.objects
FOR INSERT
TO anon
WITH CHECK (bucket_id = 'battle-photos');

CREATE POLICY "Allow authenticated upload battle-photos"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'battle-photos');

-- 読み取り許可: 誰でも SELECT（公開URLで画像表示するため）
CREATE POLICY "Allow public read battle-photos"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'battle-photos');
