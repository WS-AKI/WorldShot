'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';

const BGM_MAIN = require('@/assets/sounds/bgm-main.wav');
const BGM_VICTORY = require('@/assets/sounds/bgm-victory.wav');
const BGM_DEFEAT = require('@/assets/sounds/bgm-defeat.wav');

/** 勝敗ジングル: 5秒〜10秒の区間を再生（開始 5秒、長さ 6秒 = 5s〜11s の盛り上がり区間）。seekTo はミリ秒。 */
const JINGLE_START_MS = 5000;
const JINGLE_DURATION_MS = 6000;

type BgmContextValue = {
  playVictoryJingle: () => void;
  playDefeatJingle: () => void;
};

const BgmContext = createContext<BgmContextValue | null>(null);

export function BgmProvider({ children }: { children: React.ReactNode }) {
  const mainPlayerRef = useRef<ReturnType<typeof createAudioPlayer> | null>(null);
  const jinglePlayerRef = useRef<ReturnType<typeof createAudioPlayer> | null>(null);
  const jingleStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [audioReady, setAudioReady] = useState(false);

  const stopJingleAndResumeBgm = useCallback(() => {
    if (jingleStopTimerRef.current) {
      clearTimeout(jingleStopTimerRef.current);
      jingleStopTimerRef.current = null;
    }
    try {
      if (jinglePlayerRef.current) {
        jinglePlayerRef.current.pause();
        jinglePlayerRef.current.remove();
        jinglePlayerRef.current = null;
      }
      if (mainPlayerRef.current) {
        mainPlayerRef.current.play();
      }
    } catch {
      // noop
    }
  }, []);

  const playJingle = useCallback(
    (source: number) => {
      try {
        if (mainPlayerRef.current) mainPlayerRef.current.pause();
        if (jinglePlayerRef.current) {
          jinglePlayerRef.current.pause();
          jinglePlayerRef.current.remove();
          jinglePlayerRef.current = null;
        }
        if (jingleStopTimerRef.current) {
          clearTimeout(jingleStopTimerRef.current);
          jingleStopTimerRef.current = null;
        }
        const player = createAudioPlayer(source);
        player.loop = false;
        player.volume = 0.9;
        jinglePlayerRef.current = player;
        player.seekTo(JINGLE_START_MS);
        player.play();
        jingleStopTimerRef.current = setTimeout(stopJingleAndResumeBgm, JINGLE_DURATION_MS);
      } catch {
        stopJingleAndResumeBgm();
      }
    },
    [stopJingleAndResumeBgm]
  );

  const playVictoryJingle = useCallback(() => playJingle(BGM_VICTORY), [playJingle]);
  const playDefeatJingle = useCallback(() => playJingle(BGM_DEFEAT), [playJingle]);

  useEffect(() => {
    let cancelled = false;
    setAudioModeAsync({ playsInSilentModeIOS: false, staysActiveInBackground: false }).then(() => {
      if (cancelled) return;
      try {
        const main = createAudioPlayer(BGM_MAIN);
        main.loop = true;
        main.volume = 0.5;
        mainPlayerRef.current = main;
        main.play();
        setAudioReady(true);
      } catch {
        setAudioReady(true);
      }
    });
    return () => {
      cancelled = true;
      if (jingleStopTimerRef.current) clearTimeout(jingleStopTimerRef.current);
      try {
        jinglePlayerRef.current?.pause();
        jinglePlayerRef.current?.remove();
        mainPlayerRef.current?.pause();
        mainPlayerRef.current?.remove();
      } catch {
        // noop
      }
    };
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'active' && mainPlayerRef.current && !jinglePlayerRef.current) {
        try {
          mainPlayerRef.current.play();
        } catch {
          // noop
        }
      }
    });
    return () => sub.remove();
  }, []);

  return (
    <BgmContext.Provider value={{ playVictoryJingle, playDefeatJingle }}>
      {children}
    </BgmContext.Provider>
  );
}

export function useBgm() {
  const ctx = useContext(BgmContext);
  return ctx;
}
