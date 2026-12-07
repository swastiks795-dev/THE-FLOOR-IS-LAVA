import { createClient } from "@supabase/supabase-js";

export const DIFFICULTIES = {
  easy: {
    id: "easy",
    label: "EASY",
    description: "Slow lava, fewer obstacles, wider slabs, beginner BOT.",
    lavaBase: 0.9,
    lavaScale: 0.008,
    lavaCatchUpMax: 6.2,
    widthMin: 4.1,
    widthRange: 2.2,
    gapBase: 1.72,
    gapRange: 0.42,
    hazardChance: 0.16,
    movingChance: 0.12,
    botSpeedMult: 0.78,
    botThinkInterval: 0.22,
    botSmartness: 0.48,
  },
  medium: {
    id: "medium",
    label: "MEDIUM",
    description: "Balanced lava speed, moving & falling slabs, smart BOT.",
    lavaBase: 1.28,
    lavaScale: 0.014,
    lavaCatchUpMax: 10.2,
    widthMin: 3.4,
    widthRange: 2.1,
    gapBase: 1.92,
    gapRange: 0.58,
    hazardChance: 0.34,
    movingChance: 0.22,
    botSpeedMult: 0.96,
    botThinkInterval: 0.11,
    botSmartness: 0.78,
  },
  hard: {
    id: "hard",
    label: "HARD",
    description: "Fast rising lava, narrow slabs, intense hazards, pro BOT.",
    lavaBase: 1.72,
    lavaScale: 0.02,
    lavaCatchUpMax: 13.5,
    widthMin: 2.7,
    widthRange: 1.65,
    gapBase: 2.06,
    gapRange: 0.7,
    hazardChance: 0.54,
    movingChance: 0.32,
    botSpeedMult: 1.12,
    botThinkInterval: 0.05,
    botSmartness: 0.97,
  },
};

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateRoomCode() {
  let code = "";
  for (let i = 0; i < 6; i += 1) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

export function normalizeRoomCode(raw = "") {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
}

export function isSupabaseConfigured() {
  const url = import.meta.env?.VITE_SUPABASE_URL;
  const key = import.meta.env?.VITE_SUPABASE_ANON_KEY;
  return Boolean(url && key && !String(url).includes("your-project-ref") && !String(key).includes("your-public-anon-key"));
}

let cachedClient = null;
function getSupabaseClient() {
  if (!isSupabaseConfigured()) return null;
  if (!cachedClient) {
    cachedClient = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY, {
      realtime: { params: { eventsPerSecond: 30 } },
    });
  }
  return cachedClient;
}

function flattenPresence(presenceState) {
  const list = [];
  Object.values(presenceState || {}).forEach((entries) => {
    if (Array.isArray(entries)) {
      entries.forEach((entry) => list.push(entry));
    }
  });
  return list.sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0));
}

export async function connectMultiplayerRoom({
  mode, // "create" | "join"
  roomCode,
  playerName,
  character,
  difficulty = "medium",
  onPlayersChange,
  onMatchStart,
  onRemoteState,
  onRemoteEliminated,
  onRemoteFinish,
  onRemoteRematch,
  onOpponentLeft,
  onError,
}) {
  const client = getSupabaseClient();
  if (!client) {
    onError?.("Online multiplayer requires Supabase configuration (VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY in .env).");
    return null;
  }

  const normalized = normalizeRoomCode(roomCode);
  if (normalized.length !== 6) {
    onError?.("Please enter a valid 6-character room code (e.g. LAVA72).");
    return null;
  }

  const clientId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const channelName = `the-floor-is-lava-room-${normalized}`;
  const channel = client.channel(channelName, {
    config: {
      broadcast: { self: false },
      presence: { key: clientId },
    },
  });

  let closed = false;
  let matchStarted = false;
  let joinedSuccessfully = false;
  let lastStateSentAt = 0;

  const cleanup = async () => {
    if (closed) return;
    closed = true;
    try {
      await channel.untrack();
    } catch {
      // ignore untrack error on teardown
    }
    await client.removeChannel(channel);
  };

  const sessionObj = {
    clientId,
    roomCode: normalized,
    _arenaHandlers: null,
    _handedOff: false,
    sendState(snapshot) {
      const now = performance.now();
      if (closed || now - lastStateSentAt < 48) return;
      lastStateSentAt = now;
      channel.send({
        type: "broadcast",
        event: "player_state",
        payload: { clientId, ...snapshot },
      });
    },
    sendEliminated(summary) {
      if (closed) return;
      channel.send({
        type: "broadcast",
        event: "player_eliminated",
        payload: { clientId, ...summary },
      });
    },
    sendFinish(summary) {
      if (closed) return;
      channel.send({
        type: "broadcast",
        event: "match_finish",
        payload: { clientId, ...summary },
      });
    },
    sendRematch() {
      if (closed) return;
      channel.send({
        type: "broadcast",
        event: "rematch_request",
        payload: { clientId, name: playerName },
      });
    },
    sendMatchStart(payload) {
      if (closed) return;
      channel.send({ type: "broadcast", event: "match_start", payload });
    },
    leave: cleanup,
  };

  channel.on("broadcast", { event: "match_start" }, ({ payload }) => {
    if (closed) return;
    matchStarted = true;
    sessionObj._arenaHandlers?.onMatchStart?.(payload);
    onMatchStart?.(payload, sessionObj);
  });

  channel.on("broadcast", { event: "player_state" }, ({ payload }) => {
    if (closed || payload?.clientId === clientId) return;
    sessionObj._arenaHandlers?.onRemoteState?.(payload);
    onRemoteState?.(payload);
  });

  channel.on("broadcast", { event: "player_eliminated" }, ({ payload }) => {
    if (closed || payload?.clientId === clientId) return;
    sessionObj._arenaHandlers?.onRemoteEliminated?.(payload);
    onRemoteEliminated?.(payload);
  });

  channel.on("broadcast", { event: "match_finish" }, ({ payload }) => {
    if (closed || payload?.clientId === clientId) return;
    sessionObj._arenaHandlers?.onRemoteFinish?.(payload);
    onRemoteFinish?.(payload);
  });

  channel.on("broadcast", { event: "rematch_request" }, ({ payload }) => {
    if (closed || payload?.clientId === clientId) return;
    sessionObj._arenaHandlers?.onRemoteRematch?.(payload);
    onRemoteRematch?.(payload);
  });

  channel.on("presence", { event: "sync" }, () => {
    if (closed || !joinedSuccessfully) return;
    const members = flattenPresence(channel.presenceState());
    onPlayersChange?.(members);

    if (mode === "create" && !matchStarted) {
      const host = members.find((m) => m.role === "host");
      const guest = members.find((m) => m.role === "guest");
      if (host && guest && host.clientId === clientId) {
        matchStarted = true;
        const payload = {
          seed: Math.floor(100000 + Math.random() * 900000),
          difficulty,
          host,
          guest,
        };
        channel.send({ type: "broadcast", event: "match_start", payload });
        onMatchStart?.(payload, sessionObj);
      }
    }
  });

  channel.on("presence", { event: "leave" }, ({ leftPresences }) => {
    if (closed || !joinedSuccessfully) return;
    const otherLeft = (leftPresences || []).some((p) => p.clientId !== clientId);
    if (otherLeft) {
      sessionObj._arenaHandlers?.onOpponentLeft?.();
      onOpponentLeft?.();
    }
  });

  return new Promise((resolve) => {
    let settled = false;
    const timeoutId = setTimeout(async () => {
      if (!settled) {
        settled = true;
        await cleanup();
        onError?.("Connection timed out while checking the room. Please try again.");
        resolve(null);
      }
    }, 8000);

    channel.subscribe(async (status) => {
      if (closed) return;
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        clearTimeout(timeoutId);
        if (!settled) {
          settled = true;
          await cleanup();
          onError?.("Could not connect to multiplayer server. Check your Supabase configuration and network.");
          resolve(null);
        }
        return;
      }

      if (status === "SUBSCRIBED") {
        // Wait briefly for initial presence sync before validating create/join
        setTimeout(async () => {
          if (closed || settled) return;
          const existing = flattenPresence(channel.presenceState());

          if (mode === "join") {
            const hostPresent = existing.some((m) => m.role === "host");
            if (!hostPresent) {
              clearTimeout(timeoutId);
              settled = true;
              await cleanup();
              onError?.(`Invalid room code "${normalized}". No host found in this room.`);
              resolve(null);
              return;
            }
            if (existing.length >= 2) {
              clearTimeout(timeoutId);
              settled = true;
              await cleanup();
              onError?.("ROOM FULL");
              resolve(null);
              return;
            }
            const duplicateName = existing.some(
              (m) => m.name?.trim().toLowerCase() === playerName.trim().toLowerCase(),
            );
            if (duplicateName) {
              clearTimeout(timeoutId);
              settled = true;
              await cleanup();
              onError?.("A player with this name is already in the room. Please use a different name.");
              resolve(null);
              return;
            }
          } else if (mode === "create" && existing.length > 0) {
            clearTimeout(timeoutId);
            settled = true;
            await cleanup();
            onError?.("Room code collision occurred. Please generate a new room code.");
            resolve(null);
            return;
          }

          joinedSuccessfully = true;
          await channel.track({
            clientId,
            role: mode === "create" ? "host" : "guest",
            name: playerName,
            character,
            difficulty,
            joinedAt: Date.now(),
          });

          clearTimeout(timeoutId);
          settled = true;
          resolve(sessionObj);
        }, 450);
      }
    });
  });
}
