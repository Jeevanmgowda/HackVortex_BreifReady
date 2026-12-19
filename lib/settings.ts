import { z } from "zod";

// Preferences kept in this browser only; nothing here is sent to the server.
export const SETTINGS_KEY = "briefready-settings";

const schema = z.object({
  theme: z.enum(["dark", "light", "system"]).catch("dark"),
  tone: z.enum(["friendly", "formal", "whatsapp"]).catch("friendly"),
  keepDraft: z.boolean().catch(true),
});

export type Settings = z.infer<typeof schema>;
export type Theme = Settings["theme"];
export const DEFAULT_SETTINGS: Settings = { theme: "dark", tone: "friendly", keepDraft: true };

/** Reads saved settings; anything missing or broken falls back to the default. */
export function parseSettings(raw: string | null): Settings {
  if (!raw) return { ...DEFAULT_SETTINGS };
  try {
    const parsed = schema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : { ...DEFAULT_SETTINGS };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function readSettings(): Settings {
  try {
    return parseSettings(localStorage.getItem(SETTINGS_KEY));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s: Settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    // Private mode or storage full: the setting still applies until the page closes.
  }
  applyTheme(s.theme);
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
}

/**
 * Runs in <head> before the page paints, so a light-theme user never sees a dark flash.
 * Kept as a string because it runs before React loads.
 */
export const THEME_SCRIPT = `try{var t=JSON.parse(localStorage.getItem(${JSON.stringify(SETTINGS_KEY)})||"{}").theme;document.documentElement.dataset.theme=t==="light"||t==="system"?t:"dark"}catch(e){document.documentElement.dataset.theme="dark"}`;
