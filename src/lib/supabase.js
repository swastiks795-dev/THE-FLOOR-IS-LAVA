import { createClient } from "@supabase/supabase-js";

const PLAYER_ID_KEY = "floor-is-lava-player-id";

export const SUPABASE_URL = String(import.meta.env?.VITE_SUPABASE_URL || "")
  .trim()
  .replace(/\/+$/, "");
export const SUPABASE_ANON_KEY = String(
  import.meta.env?.VITE_SUPABASE_ANON_KEY ||
    import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY ||
    import.meta.env?.VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY ||
    "",
).trim();

export function getSupabaseConfigStatus() {
  const missingUrl = !SUPABASE_URL || SUPABASE_URL.includes("your-project-ref");
  const missingKey = !SUPABASE_ANON_KEY || SUPABASE_ANON_KEY.includes("your-public-anon-key");
  return {
    configured: !missingUrl && !missingKey,
    missingUrl,
    missingKey,
  };
}

export function isSupabaseConfigured() {
  return getSupabaseConfigStatus().configured;
}

export function getPlayerSessionId() {
  if (typeof window === "undefined" || !window.localStorage) {
    return "ssr-player-session";
  }
  let id = window.localStorage.getItem(PLAYER_ID_KEY);
  if (!id || id.length < 8) {
    const randomPart =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    id = `plr_${randomPart}`;
    window.localStorage.setItem(PLAYER_ID_KEY, id);
  }
  return id;
}

let cachedClient = null;

export function getSupabaseClient() {
  if (!isSupabaseConfigured()) return null;
  if (!cachedClient) {
    cachedClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
      realtime: {
        params: {
          eventsPerSecond: 30,
        },
      },
    });
  }
  return cachedClient;
}
