import React, { useCallback, useRef, useState } from 'react';
import { WalletErrorModal, type WalletErrorKind } from '@/components/WalletErrorModal';

export type ShowWalletErrorOptions = {
  message?: string | null;
  kind?: WalletErrorKind;
  /** 再接続ボタン押下時に呼ぶ処理（例: 画面の connectWallet） */
  onRetry: () => void | Promise<void>;
};

type Copy = {
  title: string;
  hint: string;
  retry: string;
  close: string;
};

/**
 * ウォレット接続失敗時にモーダルを表示するためのフック。
 * showWalletError({ message, kind, onRetry }) で表示。onRetry に各画面の connectWallet を渡す。
 */
export function useWalletErrorModal(getCopy: () => Copy) {
  const [visible, setVisible] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [kind, setKind] = useState<WalletErrorKind>('generic');
  const onRetryRef = useRef<() => void | Promise<void>>(() => {});

  const showWalletError = useCallback((opts: ShowWalletErrorOptions) => {
    setMessage(opts.message ?? null);
    setKind(opts.kind ?? 'generic');
    onRetryRef.current = opts.onRetry;
    setVisible(true);
  }, []);

  const handleClose = useCallback(() => {
    setVisible(false);
  }, []);

  const handleRetry = useCallback(() => {
    setVisible(false);
    void Promise.resolve(onRetryRef.current());
  }, []);

  const walletErrorModal = (
    <WalletErrorModal
      visible={visible}
      message={message}
      kind={kind}
      copy={getCopy()}
      onRetry={handleRetry}
      onClose={handleClose}
    />
  );

  return { showWalletError, walletErrorModal };
}
