/**
 * 画像ロード失敗時にプレースホルダーを表示する安全な Image ラッパー
 * バトル勝利時・卵排出・進化時・進化エフェクトなど、画像が空白・クラッシュしないようフォールバックする。
 */
import React, { useState, useEffect, useCallback } from 'react';
import { Image, type ImageProps, type ImageSourcePropType } from 'react-native';
import { PLACEHOLDER_IMAGE_SOURCE, isValidImageSource } from '@/src/utils/imageFallback';

export type SafeImageProps = Omit<ImageProps, 'source'> & {
  /** 画像ソース。null/undefined/空の場合はプレースホルダーを表示 */
  source: ImageSourcePropType | null | undefined;
};

/**
 * source が無効または onError 時にプレースホルダーを表示する Image。
 * 崩れ・空白・クラッシュを防ぐため、すべてのモンスター・卵・結果画像に利用すること。
 */
export function SafeImage({ source, onError, ...rest }: SafeImageProps) {
  const [useFallback, setUseFallback] = useState(false);

  const effectiveSource: ImageSourcePropType =
    useFallback || !isValidImageSource(source) ? PLACEHOLDER_IMAGE_SOURCE : source;

  useEffect(() => {
    setUseFallback(false);
  }, [source]);

  const handleError = useCallback(
    (e: any) => {
      setUseFallback(true);
      onError?.(e);
    },
    [onError]
  );

  return (
    <Image
      {...rest}
      source={effectiveSource}
      onError={handleError}
    />
  );
}
