# GitHub Pages で WorldShot サイトを公開する

このフォルダにはアプリ紹介と法的ページ（利用規約・プライバシーポリシー）用の静的 HTML が含まれています。

## 公開方法

### 方法 A: リポジトリのルートから公開（branch: main, path: /）

- サイト URL: `https://[USERNAME].github.io/WorldShot/`
- 各ページ:
  - トップ: `https://[USERNAME].github.io/WorldShot/docs/index.html`
  - 利用規約: `https://[USERNAME].github.io/WorldShot/docs/terms.html`
  - プライバシー: `https://[USERNAME].github.io/WorldShot/docs/privacy.html`

### 方法 B: この `docs/` フォルダをソースにして公開（推奨）

1. GitHub リポジトリの **Settings → Pages**
2. **Source**: Deploy from a branch
3. **Branch**: main（または default） / **Folder**: `/docs`
4. Save 後、サイトのルートは `docs/` の内容になります。

- サイト URL: `https://[USERNAME].github.io/WorldShot/`
- 各ページ（`docs/` は URL に含まれません）:
  - トップ: `https://[USERNAME].github.io/WorldShot/`
  - 利用規約: `https://[USERNAME].github.io/WorldShot/terms.html`
  - プライバシー: `https://[USERNAME].github.io/WorldShot/privacy.html`

## アプリの .env 設定

公開した URL に合わせて、プロジェクトルートの `.env` で以下を設定してください。

**方法 B の場合の例:**

```
EXPO_PUBLIC_APP_URI=https://YourUsername.github.io/WorldShot
EXPO_PUBLIC_PRIVACY_POLICY_URL=https://YourUsername.github.io/WorldShot/privacy.html
EXPO_PUBLIC_TERMS_URL=https://YourUsername.github.io/WorldShot/terms.html
```

**方法 A の場合の例:**

```
EXPO_PUBLIC_APP_URI=https://YourUsername.github.io/WorldShot
EXPO_PUBLIC_PRIVACY_POLICY_URL=https://YourUsername.github.io/WorldShot/docs/privacy.html
EXPO_PUBLIC_TERMS_URL=https://YourUsername.github.io/WorldShot/docs/terms.html
```

`YourUsername` とリポジトリ名（`WorldShot` など）は実際の GitHub のユーザー名・リポジトリ名に置き換えてください。
