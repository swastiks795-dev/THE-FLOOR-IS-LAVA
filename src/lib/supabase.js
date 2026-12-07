import { createClient } from "@supabase/supabase-js";

const PLAYER_ID_KEY = "floor-is-lava-player-id";

export const SUPABASE_URL = import.meta.env?.VITE_SUPABASE_URL || "";
export const SUPABASE_ANON_KEY = import.meta.env?.VITE_SUPABASE_ANON_KEY || "";

export function isSupabaseConfigured() {
  return Boolean(
    SUPABASE_URL &&
      SUPABASE_ANON_KEY &&
      !String(SUPABASE_URL).includes("your-project-ref") &&
      !String(SUPABASE_ANON_KEY).includes("your-public-anon-key"),
  );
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
    const playerId = getPlayerSessionId();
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
      global: {
        headers: {
          "x-player-id": playerId,
        },
      },
    });
  }
  return cachedClient;
}
