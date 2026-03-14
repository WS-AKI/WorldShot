# Solana dApp Store 提出用アセット

このフォルダは Solana dApp Store Publishing CLI 用のメタデータとメディアを格納します。

## 必要なアセット

- **icon**: 512×512 px（`media/icon.png`）
- **banner**: 1200×600 px（`media/banner.png`）
- **screenshots**: 4枚以上、1080px 以上、同一アスペクト・向き（`media/screenshot_1.png` など）
- **APK**: リリース署名済み（`files/app-release.apk`）

## ビルド

```bash
eas build --platform android --profile dapp-store
```

ビルド後にダウンロードした APK を `files/app-release.apk` に配置してください。

## config.yaml

`config.yaml` の `<< >>` で囲まれた値や `address` は CLI 実行時に設定されます。  
`catalog` の説明文・`media` のパス・`testing_instructions` を編集してから提出してください。
