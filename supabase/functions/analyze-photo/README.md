# Edge Function: analyze-photo

写真を送ると、Gemini で属性・スタイルを解析し、モンスター卵画像を生成して返します。

## リクエスト

- **Method:** `POST`
- **Body (JSON):** `{ "imageUrl": "https://..." }`

## レスポンス (JSON)

```json
{
  "element": "FIRE",
  "style": "COOL",
  "generatedImage": "<base64>"
}
```

- `element`: `FIRE` | `WATER` | `FOREST` | `LIGHT` | `SHADOW`
- `style`: `COOL` | `CUTE` | `MYSTICAL`
- `generatedImage`: 生成画像の Base64。画像生成に失敗した場合は `null`

## 環境変数（シークレット）

Supabase で次のシークレットを設定してください。

| 名前 | 説明 |
|------|------|
| `GEMINI_API_KEY` | Google AI Studio で発行した Gemini API キー |

設定例（Supabase CLI）:

```bash
supabase secrets set GEMINI_API_KEY=your_api_key_here
```

`GOOGLE_GEMINI_API_KEY` も参照するので、どちらか一方を設定すれば動作します。
