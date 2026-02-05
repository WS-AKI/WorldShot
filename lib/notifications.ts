/**
 * 簡易ローカル通知ユーティリティ
 * Expo Go での互換性を優先し、現状は Alert だけを使う実装にしています。
 * （expo-notifications は読み込まないので、SDK 53 のエラーは出ません）
 */
import { Alert } from 'react-native';

/**
 * 通知権限をリクエスト（現在はダミー実装）
 * 将来 dev build / 本番ビルドで expo-notifications を使うときに拡張予定。
 */
export async function requestNotificationPermissions(): Promise<boolean> {
  // Alert ベースなので権限は不要。常に true を返しておく。
  return true;
}

/**
 * アプリ内でローカル通知を即時表示（投票完了時など）
 * → 現状はシンプルに Alert.alert で代用
 */
export async function showLocalNotification(title: string, body: string): Promise<void> {
  Alert.alert(title, body);
}
