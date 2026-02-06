import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

/**
 * Devnet 接続中に画面上部に重ねて表示する「DEV MODE」バッジ。
 * position: absolute で最前面に固定し、本番と誤認しないようにする。
 */
export function DevnetBanner() {
  return (
    <View style={styles.wrapper} pointerEvents="none">
      <View style={styles.badge}>
        <Text style={styles.text}>DEV MODE</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 9999,
    alignItems: 'center',
    paddingTop: 8,
  },
  badge: {
    backgroundColor: '#c0392b',
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 4,
    elevation: 6,
  },
  text: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
  },
});
