import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Loads a list and keeps a copy on the phone, used when there is no internet:
 * without categories and customers nobody could fill in a form offline.
 */
export const withSavedCopy = async (name, load) => {
  const key = `saved:${name}`;
  try {
    const list = await load();
    if (Array.isArray(list)) {
      AsyncStorage.setItem(key, JSON.stringify(list)).catch(() => {});
    }
    return list;
  } catch (error) {
    if (error?.message !== 'NO_INTERNET') throw error;
    const saved = await AsyncStorage.getItem(key);
    if (!saved) throw error;
    return JSON.parse(saved);
  }
};
