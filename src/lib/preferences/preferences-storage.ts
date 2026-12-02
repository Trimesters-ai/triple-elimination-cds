"use client";

import { removeLocalStorageValue, setLocalStorageValue } from "../local-storage.client";
import {
  getPreferencePersistence,
  PREFERENCE_KEYS,
  type PreferenceKey,
  type PreferencePersistence,
  type PreferenceValueMap,
} from "./preferences-config";

const LEGACY_COOKIE_KEYS = [...PREFERENCE_KEYS, "sidebar_state"] as const;

async function persistByMode(mode: PreferencePersistence, key: string, value: string): Promise<void> {
  switch (mode) {
    case "none":
      return;
    case "localStorage":
      setLocalStorageValue(key, value);
      return;
  }
}

export function persistPreference<K extends PreferenceKey>(key: K, value: PreferenceValueMap[K]): Promise<void> {
  return persistByMode(getPreferencePersistence(key), key, value);
}

export function clearStoredPreferences(): void {
  for (const key of PREFERENCE_KEYS) {
    removeLocalStorageValue(key);
  }
  expireLegacyPreferenceCookies();
}

function expireLegacyPreferenceCookies() {
  if (typeof document === "undefined") return;
  for (const key of LEGACY_COOKIE_KEYS) {
    // biome-ignore lint/suspicious/noDocumentCookie: expires leftover preference cookies so this browser stores none
    document.cookie = `${key}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; max-age=0`;
  }
}
