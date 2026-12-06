import type { UserRole } from "../../lib/types.ts";

export type ThemePreference = "auto" | "light" | "dark";

const USER_ROLE_KEY = "waganiwa.userRole";
const THEME_KEY = "waganiwa.theme";
const CACHE_PREFIX = "waganiwa.cache.";

export function getLocalUserRole(): UserRole {
  try {
    const v = localStorage.getItem(USER_ROLE_KEY);
    return v === "wife" ? "wife" : "husband";
  } catch {
    return "husband";
  }
}

export function setLocalUserRole(role: UserRole): void {
  try {
    localStorage.setItem(USER_ROLE_KEY, role);
  } catch {
    // ignore storage quota errors
  }
}

export function getThemePreference(): ThemePreference {
  try {
    const v = localStorage.getItem(THEME_KEY);
    if (v === "light" || v === "dark") return v;
    return "auto";
  } catch {
    return "auto";
  }
}

export function applyThemePreference(pref: ThemePreference): void {
  try {
    localStorage.setItem(THEME_KEY, pref);
  } catch {
    // ignore
  }
  const root = document.documentElement;
  if (pref === "auto") {
    root.removeAttribute("data-theme");
  } else {
    root.setAttribute("data-theme", pref);
  }
}

export function writeCache<T>(key: string, value: T): void {
  try {
    localStorage.setItem(`${CACHE_PREFIX}${key}`, JSON.stringify(value));
  } catch {
    // ignore
  }
}

export function readCache<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${key}`);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function clearAllClientCaches(): Promise<void> {
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(CACHE_PREFIX)) keys.push(k);
    }
    keys.forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore
  }
  if ("caches" in window) {
    const names = await caches.keys();
    await Promise.all(names.map((n) => caches.delete(n)));
  }
}
