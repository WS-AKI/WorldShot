export type FeedbackCategory = 'bug' | 'idea' | 'question';

export type FeedbackMessage = {
  id: string;
  category: FeedbackCategory;
  message: string;
  createdAt: string;
};

const FEEDBACK_STORAGE_KEY = '@worldshot_feedback_messages_v1';
const MAX_FEEDBACK_ITEMS = 80;

async function getAsyncStorage() {
  return (await import('@react-native-async-storage/async-storage')).default;
}

export async function getFeedbackMessages(): Promise<FeedbackMessage[]> {
  try {
    const AsyncStorage = await getAsyncStorage();
    const raw = await AsyncStorage.getItem(FEEDBACK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as FeedbackMessage[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.id === 'string' && typeof item.message === 'string')
      .sort((a, b) => (a.createdAt > b.createdAt ? -1 : 1));
  } catch {
    return [];
  }
}

export async function saveFeedbackMessage(input: Omit<FeedbackMessage, 'id' | 'createdAt'>): Promise<FeedbackMessage> {
  const item: FeedbackMessage = {
    id: `fb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    category: input.category,
    message: input.message.trim(),
    createdAt: new Date().toISOString(),
  };

  try {
    const AsyncStorage = await getAsyncStorage();
    const current = await getFeedbackMessages();
    const next = [item, ...current].slice(0, MAX_FEEDBACK_ITEMS);
    await AsyncStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Keep app flow resilient even if storage fails.
  }

  return item;
}
