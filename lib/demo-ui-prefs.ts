import AsyncStorage from '@react-native-async-storage/async-storage';

const SHOW_DEMO_BUTTON_LABELS_KEY = 'worldshot.showDemoButtonLabels';

export async function getShowDemoButtonLabels(): Promise<boolean> {
  try {
    const raw = await AsyncStorage.getItem(SHOW_DEMO_BUTTON_LABELS_KEY);
    if (raw == null) return true;
    return raw === '1';
  } catch {
    return true;
  }
}

export async function setShowDemoButtonLabels(visible: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(SHOW_DEMO_BUTTON_LABELS_KEY, visible ? '1' : '0');
  } catch {
    // Ignore storage failures and keep default behavior.
  }
}
