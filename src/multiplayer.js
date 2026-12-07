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

function friendlyDbError(err, fallback) {
  const msg = String(err?.message || "");
  if (msg.includes("ROOM FULL")) return "ROOM FULL";
  if (msg.includes("expired")) return "This room code has expired. Please create a new room.";
  if (msg.includes("no longer accepting")) return "ROOM FULL";
  if (msg.includes("row-level security")) {
    return "Database permission denied. Please run the complete SQL script from SUPABASE_SETUP.md.";
  }
  if (msg.includes("relation") && msg.includes("does not exist")) {
    return "Multiplayer tables not found. Please run the SQL script from SUPABASE_SETUP.md in Supabase SQL Editor.";
  }
  return fallback || msg || "Multiplayer connection error.";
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

  // 1. Validate & register room membership in Supabase Postgres tables
  try {
    if (mode === "create") {
      const seed = Math.floor(100000 + Math.random() * 900000);
      const { data: roomData, error: roomErr } = await client
        .from("multiplayer_rooms")
        .insert({
          room_code: normalized,
          host_player_id: playerId,
          host_name: cleanName,
          difficulty,
          seed,
          status: "waiting",
          max_players: 2,
        })
        .select()
        .single();

      if (roomErr) {
        if (roomErr.code === "23505") {
          onError?.("That room code is already active. Click NEW to generate a fresh code.");
        } else {
          onError?.(friendlyDbError(roomErr, "Could not create room."));
        }
        return null;
      }
      roomRecord = roomData;

      const { error: playerErr } = await client.from("multiplayer_players").insert({
        room_id: roomRecord.id,
        player_id: playerId,
        player_name: cleanName,
        character_id: character,
        role: "host",
        connection_status: "connected",
        is_ready: true,
      });

      if (playerErr) {
        onError?.(friendlyDbError(playerErr, "Could not register host in room."));
        return null;
      }
    } else {
      const { data: foundRoom, error: findErr } = await client
        .from("multiplayer_rooms")
        .select("*")
        .eq("room_code", normalized)
        .maybeSingle();

      if (findErr) {
        onError?.(friendlyDbError(findErr, "Failed to look up room code."));
        return null;
      }
      if (!foundRoom) {
        onError?.(`Invalid room code "${normalized}". No active room found.`);
        return null;
      }
      if (foundRoom.status === "expired" || new Date(foundRoom.expires_at).getTime() <= Date.now()) {
        onError?.("This room has expired. Ask your friend to create a new room.");
        return null;
      }

      const { data: existingPlayers, error: playersErr } = await client
        .from("multiplayer_players")
        .select("*")
        .eq("room_id", foundRoom.id)
        .order("joined_at", { ascending: true });

      if (playersErr) {
        onError?.(friendlyDbError(playersErr, "Failed to verify room occupancy."));
        return null;
      }

      if ((existingPlayers || []).length >= 2 || foundRoom.status !== "waiting") {
        onError?.("ROOM FULL");
        return null;
      }

      const alreadyInRoom = (existingPlayers || []).some((p) => p.player_id === playerId);
      if (alreadyInRoom) {
        onError?.("You are already connected to this room.");
        return null;
      }

      const duplicateName = (existingPlayers || []).some(
        (p) => p.player_name?.trim().toLowerCase() === cleanName.toLowerCase(),
      );
      if (duplicateName) {
        onError?.("A player with this name is already in the room. Please use a different name.");
        return null;
      }

      const { error: joinErr } = await client.from("multiplayer_players").insert({
        room_id: foundRoom.id,
        player_id: playerId,
        player_name: cleanName,
        character_id: character,
        role: "guest",
        connection_status: "connected",
        is_ready: true,
      });

      if (joinErr) {
        onError?.(friendlyDbError(joinErr, "Could not join room."));
        return null;
      }

      roomRecord = foundRoom;
    }
  } catch (err) {
    onError?.(friendlyDbError(err, "Network error connecting to Supabase."));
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
      await client.from("player_game_states").upsert(
        {
          room_id: roomRecord.id,
          match_id: matchRecordId,
          player_id: playerId,
          player_name: cleanName,
          pos_x: snapshot.x ?? 0,
          pos_y: snapshot.y ?? 0,
          vel_x: snapshot.vx ?? 0,
          vel_y: snapshot.vy ?? 0,
          facing: snapshot.facing ?? 1,
          grounded: snapshot.grounded ?? true,
          lava_y: snapshot.lavaY ?? -2.2,
          score: Math.floor(snapshot.score ?? 0),
          coins: Math.floor(snapshot.coins ?? 0),
          height_metres: Math.floor(snapshot.height ?? 0),
          survival_time: Number(snapshot.time ?? 0),
          has_shield: Boolean(snapshot.hasShield),
          extra_lives: Math.floor(snapshot.extraLives ?? 0),
          is_eliminated: eliminated,
          eliminated_at: eliminated ? new Date().toISOString() : null,
        },
        { onConflict: "room_id,player_id" },
      );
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
        await client
          .from("multiplayer_players")
          .update({ connection_status: "disconnected" })
          .eq("room_id", roomRecord.id)
          .eq("player_id", playerId);
        if (mode === "create" && !matchStarted) {
          await client
            .from("multiplayer_rooms")
            .update({ status: "expired" })
            .eq("id", roomRecord.id);
        }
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
        const winnerName = isDraw ? null : summary.winnerName;
        const loserName = isDraw ? null : summary.loserName;
        if (matchRecordId) {
          await client
            .from("game_matches")
            .update({
              status: isDraw ? "draw" : "finished",
              winner_name: winnerName,
              loser_name: loserName,
              winner_score: Math.floor(summary.winnerSummary?.score ?? summary.hostSummary?.score ?? 0),
              winner_time: Number(summary.winnerSummary?.time ?? summary.hostSummary?.time ?? 0),
              loser_score: Math.floor(summary.loserSummary?.score ?? summary.guestSummary?.score ?? 0),
              loser_time: Number(summary.loserSummary?.time ?? summary.guestSummary?.time ?? 0),
              ended_at: new Date().toISOString(),
            })
            .eq("id", matchRecordId);
        }
        await client
          .from("multiplayer_rooms")
          .update({
            status: "finished",
            winner_name: winnerName,
            loser_name: loserName,
          })
          .eq("id", roomRecord.id);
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
        const { data: matchData } = await client
          .from("game_matches")
          .insert({
            room_id: roomRecord.id,
            room_code: normalized,
            difficulty: payload.difficulty || difficulty,
            seed: payload.seed,
            status: "playing",
          })
          .select()
          .single();
        if (matchData) matchRecordId = matchData.id;
        await client
          .from("multiplayer_rooms")
          .update({ status: "playing", seed: payload.seed, winner_player_id: null, winner_name: null, loser_name: null })
          .eq("id", roomRecord.id);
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
          const { data: matchData } = await client
            .from("game_matches")
            .insert({
              room_id: roomRecord.id,
              room_code: normalized,
              difficulty: roomRecord.difficulty || difficulty,
              seed: roomRecord.seed,
              status: "playing",
            })
            .select()
            .single();
          if (matchData) matchRecordId = matchData.id;
          await client
            .from("multiplayer_rooms")
            .update({ status: "playing" })
            .eq("id", roomRecord.id);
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
