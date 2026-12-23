// Session persistence: the OS keychain/keystore on device, localStorage on web
// (expo-secure-store has no web implementation).
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

export async function readItem(key: string): Promise<string | null> {
  if (Platform.OS === "web") {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  return SecureStore.getItemAsync(key);
}

export async function writeItem(key: string, value: string | null): Promise<void> {
  if (Platform.OS === "web") {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch { /* private mode */ }
    return;
  }
  if (value === null) await SecureStore.deleteItemAsync(key);
  // The session token and the saved sign-in PIN must never leave this phone: "this device only" keeps them out of
  // iCloud Keychain sync and encrypted backups restored onto another device (iOS; Android ignores this option).
  else await SecureStore.setItemAsync(key, value, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
}
