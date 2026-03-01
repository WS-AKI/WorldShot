# モンスター画像フォルダ

このフォルダに置いた画像が、アプリ内のモンスターの絵として使われます。

---

## 自分で画像を変えたいとき（コードは触りません）

**既存のモンスターの絵だけ差し替えたい場合**

1. このフォルダ（`assets/images/monsters/`）を開く  
2. 差し替えたい画像と **同じファイル名** で、新しい画像で上書きする  

例: `ur_fire_01_baby.webp` を別の絵にしたい  
→ 新しい画像を **ファイル名 `ur_fire_01_baby.webp` のまま** で保存して、このフォルダに上書き保存するだけです。  
**コードや設定ファイルの変更は不要です。**

- 推奨形式: **`.webp`**
- ファイル名を変えるとアプリで参照されないので、**必ず同じ名前**で置き換えてください。

---

## 新しくモンスターを1体追加したいとき

1. **画像を2枚用意する**  
   - 幼体用: `{ID}_baby.webp`  
   - 成体用: `{ID}_adult.webp`  
   例: `n_fire_01_baby.webp` と `n_fire_01_adult.webp`  
   → このフォルダに保存する  

2. **設定を1か所だけ編集する**  
   - プロジェクト内の **`src/config/monsterRegistry.ts`** を開く  
   - 中にある **`MONSTER_REGISTRY`** というリストに、既存のどれか1つをコピーしてブロックを1つ追加する  
   - 次の項目だけ書き換える:  
     - `id`（例: `n_fire_01`）  
     - `name`（表示名）  
     - `rank`（`'ur'` / `'sr'` / `'r'` / `'n'` のどれか）  
     - `element`（`'fire'` / `'water'` / `'thunder'` / `'dark'` など）  
     - `weight`（だいたい 100 のままでOK）  
     - `evolutionVideo`（ふつうは `'default'` のままでOK）  
     - `images.baby` と `images.adult` の `require('...')` の中のファイル名を、用意した2枚のファイル名に合わせる  

詳しくは `monsterRegistry.ts` の先頭にあるコメントも参照してください。

---

## 複数体まとめて追加する場合

1. **追加したいモンスターごとに、画像2枚をこのフォルダに入れる**  
   - 幼体: `{ID}_baby.webp`、成体: `{ID}_adult.webp`  
   - 例: 3体追加するなら、計6枚の画像をこのフォルダに保存する  

2. **設定は `src/config/monsterRegistry.ts` の `MONSTER_REGISTRY` に、1体につき1ブロック追加する**  
   - 複数体のときは、フォルダに画像を全部入れたうえで、  
     **「フォルダに入れた画像に対応するモンスターを Registry に追加して」** と Cursor などに依頼すると、対応するブロックをまとめて追加してもらえる。

---

## ファイル名のきまり

| 種類 | ファイル名例 |
|------|----------------|
| 卵 | `egg_n.webp`, `egg_r.webp`, `egg_sr.webp`, `egg_ur.webp`, `egg_mystery.webp` |
| モンスター幼体 | `ur_fire_01_baby.webp`, `sr_dark_01_baby.webp` など |
| モンスター成体 | `ur_fire_01_adult.webp`, `sr_dark_01_adult.webp` など |

モンスターは **「ID_baby」「ID_adult」** の形（例: `ur_fire_01_baby.webp`）にすると、設定と対応させやすくなります。
