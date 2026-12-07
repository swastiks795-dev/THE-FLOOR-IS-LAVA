import { getPlayerSessionId, getSupabaseClient, isSupabaseConfigured } from "./lib/supabase";

export { isSupabaseConfigured };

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

function flattenPresence(presenceState) {
  const list = [];
  Object.values(presenceState || {}).forEach((entries) => {
    if (Array.isArray(entries)) {
      entries.forEach((entry) => list.push(entry));
    }
  });
  return list.sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0));
}

function friendlyDbError(err, code, fallback) {
  const msg = String(err?.message || "");
  if (msg.includes("ROOM_FULL") || msg.includes("ROOM FULL") || msg.includes("no longer accepting")) {
    return "ROOM FULL";
  }
  if (msg.includes("ROOM_EXPIRED") || msg.includes("expired")) {
    return "This room has expired. Ask your friend to create a new room.";
  }
  if (msg.includes("INVALID_ROOM_CODE")) {
    return `Invalid room code "${code}". No active room found.`;
  }
  if (msg.includes("DUPLICATE_NAME")) {
    return "A player with this name is already in the room. Please use a different name.";
  }
  if (msg.includes("ALREADY_IN_ROOM")) {
    return "You are already connected to this room.";
  }
  if (msg.includes("23505")) {
    return "That room code is already active. Click NEW to generate a fresh code.";
  }
  if (msg.includes("Could not find the function") || (msg.includes("function") && msg.includes("does not exist"))) {
    return "Supabase SQL schema needs to be updated. Run the latest supabase/schema.sql in Supabase SQL Editor.";
  }
  if (msg.includes("relation") && msg.includes("does not exist")) {
    return "Multiplayer tables not found. Run supabase/schema.sql in Supabase SQL Editor.";
  }
  if (msg.includes("Invalid API key") || msg.includes("JWT")) {
    return "Invalid Supabase API key. Check VITE_SUPABASE_ANON_KEY in Vercel/env settings.";
  }
  if (msg.includes("Failed to fetch")) {
    return "Network/CORS error reaching Supabase. Verify VITE_SUPABASE_URL and redeploy.";
  }
  return msg ? `${fallback} (${msg})` : fallback;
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
    onError?.("Online multiplayer requires VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your .env file.");
    return null;
  }

  const normalized = normalizeRoomCode(roomCode);
  if (normalized.length !== 6) {
    onError?.("Please enter a valid 6-character room code (e.g. LAVA72).");
    return null;
  }

  const playerId = getPlayerSessionId();
  const cleanName = playerName.trim();
  let roomRecord = null;
  let matchRecordId = null;

  // 1. Validate & register room membership via CORS-safe SECURITY DEFINER RPCs
  try {
    if (mode === "create") {
      const seed = Math.floor(100000 + Math.random() * 900000);
      const { data, error: createErr } = await client.rpc("create_lava_room", {
        p_room_code: normalized,
        p_player_id: playerId,
        p_player_name: cleanName,
        p_character_id: character,
        p_difficulty: difficulty,
        p_seed: seed,
      });

      if (createErr || !data?.room) {
        onError?.(friendlyDbError(createErr, normalized, "Could not create room."));
        return null;
      }
      roomRecord = data.room;
    } else {
      const { data, error: joinErr } = await client.rpc("join_lava_room", {
        p_room_code: normalized,
        p_player_id: playerId,
        p_player_name: cleanName,
        p_character_id: character,
      });

      if (joinErr || !data?.room) {
        onError?.(friendlyDbError(joinErr, normalized, "Could not join room."));
        return null;
      }
      roomRecord = data.room;
    }
  } catch (err) {
    onError?.(friendlyDbError(err, normalized, "Network error connecting to Supabase."));
    return null;
  }

  // 2. Connect to Supabase Realtime Channel for instant 3D state sync & presence
  const channelName = `the-floor-is-lava-room-${normalized}`;
  const channel = client.channel(channelName, {
    config: {
      broadcast: { self: false },
      presence: { key: playerId },
    },
  });

  let closed = false;
  let matchStarted = false;
  let joinedRealtime = false;
  let lastBroadcastAt = 0;
  let lastDbSyncAt = 0;

  const upsertGameState = async (snapshot, force = false, eliminated = false) => {
    if (closed || !roomRecord) return;
    const now = performance.now();
    if (!force && now - lastDbSyncAt < 1200) return;
    lastDbSyncAt = now;
    try {
      await client.rpc("upsert_lava_state", {
        p_room_id: roomRecord.id,
        p_match_id: matchRecordId,
        p_player_id: playerId,
        p_player_name: cleanName,
        p_pos_x: Number(snapshot.x ?? 0),
        p_pos_y: Number(snapshot.y ?? 0),
        p_vel_x: Number(snapshot.vx ?? 0),
        p_vel_y: Number(snapshot.vy ?? 0),
        p_facing: Number(snapshot.facing ?? 1),
        p_grounded: Boolean(snapshot.grounded ?? true),
        p_lava_y: Number(snapshot.lavaY ?? -2.2),
        p_score: Math.floor(snapshot.score ?? 0),
        p_coins: Math.floor(snapshot.coins ?? 0),
        p_height_metres: Math.floor(snapshot.height ?? 0),
        p_survival_time: Number(snapshot.time ?? 0),
        p_has_shield: Boolean(snapshot.hasShield),
        p_extra_lives: Math.floor(snapshot.extraLives ?? 0),
        p_is_eliminated: Boolean(eliminated),
      });
    } catch {
      // keep gameplay non-blocking on background telemetry write
    }
  };

  const cleanup = async () => {
    if (closed) return;
    closed = true;
    if (typeof window !== "undefined") {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    }
    try {
      if (roomRecord) {
        await client.rpc("disconnect_lava_player", {
          p_room_id: roomRecord.id,
          p_player_id: playerId,
          p_expire_if_waiting: mode === "create" && !matchStarted,
        });
      }
      await channel.untrack();
    } catch {
      // ignore teardown errors
    }
    await client.removeChannel(channel);
  };

  function handleBeforeUnload() {
    cleanup();
  }
  if (typeof window !== "undefined") {
    window.addEventListener("beforeunload", handleBeforeUnload);
  }

  const sessionObj = {
    clientId: playerId,
    roomId: roomRecord.id,
    roomCode: normalized,
    _arenaHandlers: null,
    _handedOff: false,
    sendState(snapshot) {
      const now = performance.now();
      if (closed) return;
      if (now - lastBroadcastAt >= 48) {
        lastBroadcastAt = now;
        channel.send({
          type: "broadcast",
          event: "player_state",
          payload: { clientId: playerId, ...snapshot },
        });
      }
      upsertGameState(snapshot, false, false);
    },
    sendEliminated(summary) {
      if (closed) return;
      channel.send({
        type: "broadcast",
        event: "player_eliminated",
        payload: { clientId: playerId, ...summary },
      });
      upsertGameState(summary, true, true);
    },
    async sendFinish(summary) {
      if (closed) return;
      channel.send({
        type: "broadcast",
        event: "match_finish",
        payload: { clientId: playerId, ...summary },
      });
      try {
        const isDraw = summary.outcome === "draw";
        await client.rpc("finish_lava_match", {
          p_room_id: roomRecord.id,
          p_match_id: matchRecordId,
          p_player_id: playerId,
          p_status: isDraw ? "draw" : "finished",
          p_winner_name: isDraw ? null : summary.winnerName,
          p_loser_name: isDraw ? null : summary.loserName,
          p_winner_score: Math.floor(summary.winnerSummary?.score ?? summary.hostSummary?.score ?? 0),
          p_winner_time: Number(summary.winnerSummary?.time ?? summary.hostSummary?.time ?? 0),
          p_loser_score: Math.floor(summary.loserSummary?.score ?? summary.guestSummary?.score ?? 0),
          p_loser_time: Number(summary.loserSummary?.time ?? summary.guestSummary?.time ?? 0),
        });
      } catch {
        // non-blocking finish persistence
      }
    },
    sendRematch() {
      if (closed) return;
      channel.send({
        type: "broadcast",
        event: "rematch_request",
        payload: { clientId: playerId, name: cleanName },
      });
    },
    async sendMatchStart(payload) {
      if (closed) return;
      try {
        const { data: newMatchId } = await client.rpc("start_lava_match", {
          p_room_id: roomRecord.id,
          p_player_id: playerId,
          p_seed: payload.seed,
          p_difficulty: payload.difficulty || difficulty,
        });
        if (newMatchId) matchRecordId = newMatchId;
      } catch {
        // continue broadcast even if rematch row creation fails
      }
      channel.send({ type: "broadcast", event: "match_start", payload: { ...payload, matchId: matchRecordId } });
    },
    leave: cleanup,
  };

  channel.on("broadcast", { event: "match_start" }, ({ payload }) => {
    if (closed) return;
    matchStarted = true;
    if (payload?.matchId) matchRecordId = payload.matchId;
    sessionObj._arenaHandlers?.onMatchStart?.(payload);
    onMatchStart?.(payload, sessionObj);
  });

  channel.on("broadcast", { event: "player_state" }, ({ payload }) => {
    if (closed || payload?.clientId === playerId) return;
    sessionObj._arenaHandlers?.onRemoteState?.(payload);
    onRemoteState?.(payload);
  });

  channel.on("broadcast", { event: "player_eliminated" }, ({ payload }) => {
    if (closed || payload?.clientId === playerId) return;
    sessionObj._arenaHandlers?.onRemoteEliminated?.(payload);
    onRemoteEliminated?.(payload);
  });

  channel.on("broadcast", { event: "match_finish" }, ({ payload }) => {
    if (closed || payload?.clientId === playerId) return;
    sessionObj._arenaHandlers?.onRemoteFinish?.(payload);
    onRemoteFinish?.(payload);
  });

  channel.on("broadcast", { event: "rematch_request" }, ({ payload }) => {
    if (closed || payload?.clientId === playerId) return;
    sessionObj._arenaHandlers?.onRemoteRematch?.(payload);
    onRemoteRematch?.(payload);
  });

  channel.on("presence", { event: "sync" }, async () => {
    if (closed || !joinedRealtime) return;
    const members = flattenPresence(channel.presenceState());
    onPlayersChange?.(members);

    if (mode === "create" && !matchStarted) {
      const host = members.find((m) => m.role === "host");
      const guest = members.find((m) => m.role === "guest");
      if (host && guest && host.clientId === playerId) {
        matchStarted = true;
        try {
          const { data: newMatchId } = await client.rpc("start_lava_match", {
            p_room_id: roomRecord.id,
            p_player_id: playerId,
            p_seed: roomRecord.seed,
            p_difficulty: roomRecord.difficulty || difficulty,
          });
          if (newMatchId) matchRecordId = newMatchId;
        } catch {
          // proceed with realtime match start
        }
        const payload = {
          roomId: roomRecord.id,
          matchId: matchRecordId,
          seed: roomRecord.seed,
          difficulty: roomRecord.difficulty || difficulty,
          host,
          guest,
        };
        channel.send({ type: "broadcast", event: "match_start", payload });
        onMatchStart?.(payload, sessionObj);
      }
    }
  });

  channel.on("presence", { event: "leave" }, ({ leftPresences }) => {
    if (closed || !joinedRealtime) return;
    const otherLeft = (leftPresences || []).some((p) => p.clientId !== playerId);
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
        onError?.("Timed out connecting to Supabase Realtime. Please try again.");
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
          onError?.("Could not connect to Supabase Realtime. Verify Realtime is enabled and your keys are correct.");
          resolve(null);
        }
        return;
      }

      if (status === "SUBSCRIBED") {
        joinedRealtime = true;
        await channel.track({
          clientId: playerId,
          role: mode === "create" ? "host" : "guest",
          name: cleanName,
          character,
          difficulty: roomRecord.difficulty || difficulty,
          joinedAt: Date.now(),
        });
        clearTimeout(timeoutId);
        settled = true;
        resolve(sessionObj);
      }
    });
  });
}
