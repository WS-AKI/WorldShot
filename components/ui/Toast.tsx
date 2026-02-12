import React, { useEffect, useCallback } from 'react';
import { StyleSheet, Text, View, Animated } from 'react-native';

import { NeonColors } from '@/constants/theme';
import { Radius, Spacing } from '@/constants/design';

export type ToastOptions = {
  title?: string;
  duration?: number;
};

type ToastItem = {
  id: number;
  message: string;
  title?: string;
};

type ToastContextValue = {
  show: (message: string, options?: ToastOptions) => void;
};

const ToastContext = React.createContext<ToastContextValue | null>(null);

let nextId = 0;
const DEFAULT_DURATION = 3500;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = React.useState<ToastItem[]>([]);
  const show = useCallback((message: string, options?: ToastOptions) => {
    const id = nextId++;
    const { title, duration = DEFAULT_DURATION } = options ?? {};
    setItems((prev) => [...prev, { id, message, title }]);
    setTimeout(() => {
      setItems((prev) => prev.filter((t) => t.id !== id));
    }, duration);
  }, []);

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      <View style={styles.container} pointerEvents="none">
        {items.map((item) => (
          <ToastItem key={item.id} message={item.message} title={item.title} />
        ))}
      </View>
    </ToastContext.Provider>
  );
}

function ToastItem({ message, title }: { message: string; title?: string }) {
  const opacity = React.useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.timing(opacity, { toValue: 1, useNativeDriver: true, duration: 200 }),
      Animated.delay(DEFAULT_DURATION - 400),
      Animated.timing(opacity, { toValue: 0, useNativeDriver: true, duration: 200 }),
    ]).start();
  }, [opacity]);

  return (
    <Animated.View style={[styles.toast, { opacity }]}>
      {title ? <Text style={styles.title}>{title}</Text> : null}
      <Text style={styles.message} numberOfLines={3}>{message}</Text>
    </Animated.View>
  );
}

export function useToast() {
  const ctx = React.useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingTop: Spacing.xxl,
    zIndex: 9999,
  },
  toast: {
    maxWidth: '90%',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.sm,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    backgroundColor: 'rgba(5,5,8,0.95)',
    shadowColor: NeonColors.primary,
    shadowOpacity: 0.3,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
  },
  title: {
    color: NeonColors.primary,
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 4,
  },
  message: {
    color: '#fff',
    fontSize: 14,
    lineHeight: 20,
  },
});
