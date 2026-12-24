import * as SecureStore from 'expo-secure-store';

/** Encrypted storage of the phone (Keystore on Android, Keychain on iOS). */
export const storage = {
  get: (key: string) => SecureStore.getItemAsync(key),
  set: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  remove: (key: string) => SecureStore.deleteItemAsync(key),
};
