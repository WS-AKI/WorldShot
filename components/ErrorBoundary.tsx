import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';

import { NeonButton } from '@/components/ui/NeonButton';
import { NeonColors } from '@/constants/theme';
import { Spacing } from '@/constants/design';

type Props = {
  children: ReactNode;
  /** フォールバックで表示する画面名（デバッグ用） */
  fallbackLabel?: string;
  /** エラー発生時のコールバック（ログ送信など） */
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
};

type State = {
  hasError: boolean;
  error: Error | null;
};

/**
 * 予期せぬエラーを捕捉し、アプリ全体のクラッシュを防ぐ Error Boundary。
 * フォールバック UI と「再試行」で子ツリーを再マウント可能。
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    this.props.onError?.(error, errorInfo);
    if (__DEV__) {
      console.error('[ErrorBoundary]', error, errorInfo.componentStack);
    }
  }

  handleRetry = (): void => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {
      // ハプティック非対応時は無視
    }
    this.setState({ hasError: false, error: null });
  };

  render(): ReactNode {
    if (this.state.hasError && this.state.error) {
      return (
        <View style={styles.container}>
          <View style={styles.card}>
            <Text style={styles.emoji}>⚠️</Text>
            <Text style={styles.title}>Something went wrong</Text>
            <Text style={styles.message}>
              An unexpected error occurred. The app is still running and waiting on this screen.
            </Text>
            {__DEV__ && this.state.error && (
              <Text style={styles.debug} numberOfLines={3}>
                {this.state.error.message}
              </Text>
            )}
            {this.props.fallbackLabel && (
              <Text style={styles.label}>{this.props.fallbackLabel}</Text>
            )}
            <NeonButton onPress={this.handleRetry} style={styles.button}>
              Retry
            </NeonButton>
          </View>
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: NeonColors.bg,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  card: {
    backgroundColor: 'rgba(18,18,26,0.95)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    padding: Spacing.xl,
    maxWidth: 340,
    alignItems: 'center',
  },
  emoji: {
    fontSize: 48,
    marginBottom: Spacing.md,
  },
  title: {
    color: NeonColors.text,
    fontSize: 20,
    fontWeight: '800',
    marginBottom: Spacing.sm,
  },
  message: {
    color: NeonColors.textDim,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: Spacing.lg,
  },
  debug: {
    color: NeonColors.textDim,
    fontSize: 11,
    fontFamily: 'monospace',
    marginBottom: Spacing.md,
    alignSelf: 'stretch',
  },
  label: {
    color: NeonColors.textDim,
    fontSize: 11,
    marginBottom: Spacing.lg,
  },
  button: {
    minWidth: 160,
  },
});
