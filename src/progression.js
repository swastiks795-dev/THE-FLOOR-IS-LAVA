export const STORAGE_KEYS = {
  playerName: "floor-is-lava-player-name",
  sound: "floor-is-lava-sound",
  progression: "floor-is-lava-progression-v1",
  leaderboard: "floor-is-lava-leaderboard-v1",
  legacyHighScore: "floor-is-lava-high-score",
  legacyBestCoins: "floor-is-lava-best-coins",
  legacyCharacter: "floor-is-lava-character",
};

export const CHARACTERS = [
  {
    id: "boy",
    name: "Classic Boy",
    shortLabel: "BOY",
    subtitle: "Purple Dasher",
    price: 0,
    tunic: "#7440bd",
    highlight: "#a86af2",
    hair: "#4b2852",
    shoe: "#ffcf46",
    accent: "#a86af2",
  },
  {
    id: "girl",
    name: "Blaze Girl",
    shortLabel: "GIRL",
    subtitle: "Rose Jumper",
    price: 0,
    tunic: "#d63b7a",
    highlight: "#ff79b0",
    hair: "#562447",
    shoe: "#ffd85a",
    accent: "#ff79b0",
  },
  {
    id: "ninja",
    name: "Ninja",
    shortLabel: "NINJA",
    subtitle: "Shadow Shinobi",
    price: 150,
    tunic: "#21263a",
    highlight: "#e63946",
    hair: "#121521",
    shoe: "#3b425e",
    accent: "#ff4d5a",
  },
  {
    id: "astronaut",
    name: "Astronaut",
    shortLabel: "ASTRO",
    subtitle: "Orbit Explorer",
    price: 300,
    tunic: "#eef3ff",
    highlight: "#38bdf8",
    hair: "#7dd3fc",
    shoe: "#f59e0b",
    accent: "#38bdf8",
  },
  {
    id: "fire_hero",
    name: "Fire Hero",
    shortLabel: "FIRE",
    subtitle: "Inferno Guardian",
    price: 500,
    tunic: "#dc2626",
    highlight: "#fb923c",
    hair: "#fde047",
    shoe: "#facc15",
    accent: "#fb923c",
  },
  {
    id: "skeleton",
    name: "Skeleton",
    shortLabel: "SKULL",
    subtitle: "Bone Climber",
    price: 750,
    tunic: "#27233a",
    highlight: "#f1f5f9",
    hair: "#e2e8f0",
    shoe: "#cbd5e1",
    accent: "#e2e8f0",
  },
  {
    id: "lava_king",
    name: "Lava King",
    shortLabel: "KING",
    subtitle: "Day 7 Streak / Royal",
    price: 1200,
    streakSpecial: true,
    tunic: "#2b121b",
    highlight: "#ff6b1a",
    hair: "#ffd447",
    shoe: "#ff922b",
    accent: "#ff8826",
  },
];

export const CHARACTER_MAP = Object.fromEntries(CHARACTERS.map((c) => [c.id, c]));

export const ACHIEVEMENTS = [
  {
    id: "first_jump",
    title: "First Jump",
    description: "Jump 10 times across your runs.",
    badge: "Spring Boots",
    rewardCoins: 50,
    rewardXp: 60,
    target: 10,
    statKey: "totalJumps",
    unit: "jumps",
  },
  {
    id: "lava_survivor",
    title: "Lava Survivor",
    description: "Survive for 2 minutes in a single run.",
    badge: "Heat Shield",
    rewardCoins: 150,
    rewardXp: 140,
    target: 120,
    statKey: "bestTime",
    unit: "s",
  },
  {
    id: "coin_collector",
    title: "Coin Collector",
    description: "Collect 100 coins in total.",
    badge: "Gold Magnet",
    rewardCoins: 120,
    rewardXp: 120,
    target: 100,
    statKey: "totalCoinsCollected",
    unit: "coins",
  },
  {
    id: "sky_high",
    title: "Sky High",
    description: "Reach 500 metres in a single climb.",
    badge: "Cloud Climber",
    rewardCoins: 200,
    rewardXp: 180,
    target: 500,
    statKey: "bestHeight",
    unit: "m",
  },
  {
    id: "untouchable",
    title: "Untouchable",
    description: "Survive 5 minutes in a single run.",
    badge: "Fireproof",
    rewardCoins: 350,
    rewardXp: 300,
    target: 300,
    statKey: "bestTime",
    unit: "s",
  },
  {
    id: "secret_explorer",
    title: "Secret Explorer",
    description: "Discover a hidden glowing platform.",
    badge: "Secret Finder",
    rewardCoins: 200,
    rewardXp: 160,
    target: 1,
    statKey: "secretsDiscovered",
    unit: "found",
  },
];

export const STREAK_REWARDS = [
  { day: 1, coins: 50, xp: 40, label: "50 Coins" },
  { day: 2, coins: 75, xp: 55, label: "75 Coins" },
  { day: 3, coins: 100, xp: 75, label: "100 Coins" },
  { day: 4, coins: 150, xp: 100, label: "150 Coins" },
  { day: 5, coins: 200, xp: 130, label: "200 Coins" },
  { day: 6, coins: 300, xp: 170, label: "300 Coins" },
  { day: 7, coins: 500, xp: 300, specialSkin: "lava_king", label: "500 Coins + Lava King" },
];

export const POWER_UPS = {
  shield: { id: "shield", label: "Lava Shield", short: "SHIELD", color: "#38e8ff", duration: 0 },
  magnet: { id: "magnet", label: "Coin Magnet", short: "MAGNET", color: "#ff4fd8", duration: 10 },
  speed: { id: "speed", label: "Speed Boost", short: "SPEED", color: "#a3e635", duration: 8 },
  double_jump: { id: "double_jump", label: "Double Jump", short: "2X JUMP", color: "#60a5fa", duration: 12 },
  extra_life: { id: "extra_life", label: "Extra Life", short: "+1 LIFE", color: "#fb7185", duration: 0 },
};

const MISSION_TEMPLATES = {
  jump: [
    { title: "Sky Hopper", description: "Jump 25 times today", target: 25, rewardCoins: 45, rewardXp: 50 },
    { title: "Bouncy Feet", description: "Jump 50 times today", target: 50, rewardCoins: 80, rewardXp: 85 },
  ],
  coins: [
    { title: "Gold Rush", description: "Collect 15 coins today", target: 15, rewardCoins: 55, rewardXp: 60 },
    { title: "Treasure Hunter", description: "Collect 35 coins today", target: 35, rewardCoins: 100, rewardXp: 100 },
  ],
  rounds: [
    { title: "Arcade Regular", description: "Play 2 rounds today", target: 2, rewardCoins: 50, rewardXp: 55 },
    { title: "Lava Challenger", description: "Play 4 rounds today", target: 4, rewardCoins: 90, rewardXp: 90 },
  ],
  survive: [
    { title: "Heat Resistant", description: "Survive 60s total today", target: 60, rewardCoins: 60, rewardXp: 65 },
    { title: "Endurance Climb", description: "Survive 120s total today", target: 120, rewardCoins: 110, rewardXp: 115 },
  ],
};

export function getDayStamp(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dayDiff(fromStamp, toStamp) {
  if (!fromStamp) return null;
  const from = new Date(`${fromStamp}T00:00:00`);
  const to = new Date(`${toStamp}T00:00:00`);
  return Math.round((to.getTime() - from.getTime()) / 86400000);
}

export function generateDailyMissions(now = Date.now()) {
  const date = new Date(now);
  const seed = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
  const categories = ["jump", "coins", "rounds", "survive"];
  const picked = [
    categories[seed % categories.length],
    categories[(seed + 1) % categories.length],
    categories[(seed + 2 + (seed % 2)) % categories.length],
  ];
  const uniqueCategories = Array.from(new Set(picked));
  while (uniqueCategories.length < 3) {
    const next = categories.find((c) => !uniqueCategories.includes(c));
    uniqueCategories.push(next);
  }

  return {
    generatedAt: now,
    dayStamp: getDayStamp(date),
    items: uniqueCategories.map((type, index) => {
      const variants = MISSION_TEMPLATES[type];
      const chosen = variants[(seed + index) % variants.length];
      return {
        id: `${getDayStamp(date)}-${type}`,
        type,
        title: chosen.title,
        description: chosen.description,
        target: chosen.target,
        progress: 0,
        rewardCoins: chosen.rewardCoins,
        rewardXp: chosen.rewardXp,
        claimed: false,
      };
    }),
  };
}

export function getLevelInfo(xp = 0) {
  let level = 1;
  let remaining = Math.max(0, Math.floor(xp));
  let needed = 150;
  while (remaining >= needed) {
    remaining -= needed;
    level += 1;
    needed = 150 + (level - 1) * 50;
  }
  const titles = [
    "Lava Rookie",
    "Slab Hopper",
    "Ember Runner",
    "Magma Dasher",
    "Sky Climber",
    "Volcano Champion",
    "Inferno Legend",
  ];
  const rankTitle = titles[Math.min(titles.length - 1, Math.floor((level - 1) / 2))];
  return {
    level,
    currentXp: remaining,
    neededXp: needed,
    totalXp: Math.max(0, Math.floor(xp)),
    percent: Math.min(100, Math.round((remaining / needed) * 100)),
    rankTitle,
  };
}

function createDefaultProgression() {
  const legacyScore = Number(localStorage.getItem(STORAGE_KEYS.legacyHighScore)) || 0;
  const legacyCoins = Number(localStorage.getItem(STORAGE_KEYS.legacyBestCoins)) || 0;
  const legacyChar = localStorage.getItem(STORAGE_KEYS.legacyCharacter) === "girl" ? "girl" : "boy";
  const now = Date.now();
  return {
    walletCoins: legacyCoins,
    xp: 0,
    selectedCharacter: legacyChar,
    unlockedCharacters: ["boy", "girl"],
    unlockedAchievements: [],
    stats: {
      bestScore: legacyScore,
      bestCoins: legacyCoins,
      bestTime: 0,
      bestHeight: 0,
      totalGames: 0,
      totalJumps: 0,
      totalCoinsCollected: legacyCoins,
      totalTimeSurvived: 0,
      secretsDiscovered: 0,
    },
    missions: generateDailyMissions(now),
    streak: {
      currentDay: 1,
      lastCheckDate: null,
      lastClaimDate: null,
      claimedDays: [],
    },
  };
}

export function syncDailyState(progression, now = Date.now()) {
  let next = progression;
  const todayStamp = getDayStamp(new Date(now));

  // Reset daily missions every 24 hours or on a new day
  const elapsedMs = now - (progression.missions?.generatedAt || 0);
  if (!progression.missions || elapsedMs >= 86400000 || progression.missions.dayStamp !== todayStamp) {
    next = {
      ...next,
      missions: generateDailyMissions(now),
    };
  }

  // Update consecutive login streak state
  const streak = progression.streak || { currentDay: 1, lastCheckDate: null, lastClaimDate: null, claimedDays: [] };
  if (streak.lastCheckDate !== todayStamp) {
    const gap = dayDiff(streak.lastClaimDate, todayStamp);
    let nextDay = 1;
    let nextClaimed = [];
    if (gap === 1) {
      if (streak.claimedDays.includes(7)) {
        nextDay = 1;
        nextClaimed = [];
      } else {
        nextDay = Math.min(7, streak.currentDay + 1);
        nextClaimed = [...streak.claimedDays];
      }
    } else if (gap === 0) {
      nextDay = streak.currentDay;
      nextClaimed = [...streak.claimedDays];
    }
    next = {
      ...next,
      streak: {
        ...streak,
        currentDay: nextDay,
        lastCheckDate: todayStamp,
        claimedDays: nextClaimed,
      },
    };
  }

  return next;
}

export function loadProgression() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.progression);
    if (!raw) {
      const fresh = syncDailyState(createDefaultProgression());
      saveProgression(fresh);
      return fresh;
    }
    const parsed = JSON.parse(raw);
    const merged = {
      ...createDefaultProgression(),
      ...parsed,
      stats: {
        ...createDefaultProgression().stats,
        ...(parsed.stats || {}),
      },
      streak: {
        ...createDefaultProgression().streak,
        ...(parsed.streak || {}),
      },
    };
    if (!merged.unlockedCharacters.includes("boy")) merged.unlockedCharacters.push("boy");
    if (!merged.unlockedCharacters.includes("girl")) merged.unlockedCharacters.push("girl");
    const synced = syncDailyState(merged);
    saveProgression(synced);
    return synced;
  } catch {
    const fallback = syncDailyState(createDefaultProgression());
    saveProgression(fallback);
    return fallback;
  }
}

export function saveProgression(progression) {
  localStorage.setItem(STORAGE_KEYS.progression, JSON.stringify(progression));
  localStorage.setItem(STORAGE_KEYS.legacyHighScore, String(progression.stats.bestScore || 0));
  localStorage.setItem(STORAGE_KEYS.legacyBestCoins, String(progression.stats.bestCoins || 0));
  localStorage.setItem(STORAGE_KEYS.legacyCharacter, progression.selectedCharacter || "boy");
}

export function evaluateAchievements(progression) {
  const unlockedSet = new Set(progression.unlockedAchievements || []);
  const newlyUnlocked = [];
  let bonusCoins = 0;
  let bonusXp = 0;

  ACHIEVEMENTS.forEach((ach) => {
    if (unlockedSet.has(ach.id)) return;
    const val = progression.stats[ach.statKey] || 0;
    if (val >= ach.target) {
      unlockedSet.add(ach.id);
      newlyUnlocked.push(ach);
      bonusCoins += ach.rewardCoins;
      bonusXp += ach.rewardXp;
    }
  });

  if (newlyUnlocked.length === 0) {
    return { progression, newlyUnlocked };
  }

  return {
    newlyUnlocked,
    progression: {
      ...progression,
      walletCoins: progression.walletCoins + bonusCoins,
      xp: progression.xp + bonusXp,
      unlockedAchievements: Array.from(unlockedSet),
    },
  };
}

export function applyLiveMetrics(progression, delta) {
  const synced = syncDailyState(progression);
  const stats = {
    ...synced.stats,
    totalJumps: synced.stats.totalJumps + (delta.jumps || 0),
    totalCoinsCollected: synced.stats.totalCoinsCollected + (delta.coins || 0),
    secretsDiscovered: synced.stats.secretsDiscovered + (delta.secrets || 0),
    bestTime: Math.max(synced.stats.bestTime, delta.time || 0),
    bestHeight: Math.max(synced.stats.bestHeight, delta.height || 0),
  };

  const missions = {
    ...synced.missions,
    items: synced.missions.items.map((m) => {
      let inc = 0;
      if (m.type === "jump") inc = delta.jumps || 0;
      else if (m.type === "coins") inc = delta.coins || 0;
      else if (m.type === "survive") inc = delta.elapsedStep || 0;
      if (!inc) return m;
      return { ...m, progress: Math.min(m.target, m.progress + inc) };
    }),
  };

  const updated = {
    ...synced,
    walletCoins: synced.walletCoins + (delta.coins || 0),
    stats,
    missions,
  };

  return evaluateAchievements(updated);
}

export function applyRunFinished(progression, runResult) {
  const synced = syncDailyState(progression);
  const runXp = Math.max(15, Math.floor(runResult.score / 18 + runResult.coins * 5 + runResult.time * 0.8));

  const stats = {
    ...synced.stats,
    bestScore: Math.max(synced.stats.bestScore, runResult.score),
    bestCoins: Math.max(synced.stats.bestCoins, runResult.coins),
    bestTime: Math.max(synced.stats.bestTime, runResult.time),
    bestHeight: Math.max(synced.stats.bestHeight, runResult.height || 0),
    totalGames: synced.stats.totalGames + 1,
    totalTimeSurvived: synced.stats.totalTimeSurvived + runResult.time,
  };

  const missions = {
    ...synced.missions,
    items: synced.missions.items.map((m) => {
      if (m.type !== "rounds") return m;
      return { ...m, progress: Math.min(m.target, m.progress + 1) };
    }),
  };

  const evaluated = evaluateAchievements({
    ...synced,
    xp: synced.xp + runXp,
    stats,
    missions,
  });

  return {
    ...evaluated,
    runXp,
  };
}

export function claimMissionReward(progression, missionId) {
  const target = progression.missions.items.find((m) => m.id === missionId);
  if (!target || target.claimed || target.progress < target.target) {
    return { progression, claimed: null };
  }
  const next = {
    ...progression,
    walletCoins: progression.walletCoins + target.rewardCoins,
    xp: progression.xp + target.rewardXp,
    missions: {
      ...progression.missions,
      items: progression.missions.items.map((m) => (m.id === missionId ? { ...m, claimed: true } : m)),
    },
  };
  return { progression: next, claimed: target };
}

export function canClaimTodayStreak(progression, now = Date.now()) {
  const synced = syncDailyState(progression, now);
  const todayStamp = getDayStamp(new Date(now));
  const { currentDay, lastClaimDate, claimedDays } = synced.streak;
  return lastClaimDate !== todayStamp && !claimedDays.includes(currentDay);
}

export function claimStreakReward(progression, now = Date.now()) {
  const synced = syncDailyState(progression, now);
  const todayStamp = getDayStamp(new Date(now));
  const { currentDay, lastClaimDate, claimedDays } = synced.streak;
  if (lastClaimDate === todayStamp || claimedDays.includes(currentDay)) {
    return { progression: synced, reward: null };
  }
  const reward = STREAK_REWARDS.find((r) => r.day === currentDay);
  if (!reward) return { progression: synced, reward: null };

  const unlockedSet = new Set(synced.unlockedCharacters);
  if (reward.specialSkin) unlockedSet.add(reward.specialSkin);

  const next = {
    ...synced,
    walletCoins: synced.walletCoins + reward.coins,
    xp: synced.xp + reward.xp,
    unlockedCharacters: Array.from(unlockedSet),
    streak: {
      ...synced.streak,
      lastCheckDate: todayStamp,
      lastClaimDate: todayStamp,
      claimedDays: [...claimedDays, currentDay],
    },
  };
  return { progression: next, reward };
}

export function purchaseCharacter(progression, characterId) {
  const char = CHARACTER_MAP[characterId];
  if (!char) return { progression, purchased: false, reason: "Unknown character" };
  if (progression.unlockedCharacters.includes(characterId)) {
    return {
      progression: { ...progression, selectedCharacter: characterId },
      purchased: false,
      selected: true,
    };
  }
  if (progression.walletCoins < char.price) {
    return { progression, purchased: false, reason: "Not enough coins" };
  }
  return {
    purchased: true,
    selected: true,
    progression: {
      ...progression,
      walletCoins: progression.walletCoins - char.price,
      unlockedCharacters: [...progression.unlockedCharacters, characterId],
      selectedCharacter: characterId,
    },
  };
}

export function recordLeaderboardRun(entry) {
  const existing = loadLeaderboardRuns();
  const next = [
    {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      playerName: entry.playerName,
      character: entry.character,
      score: entry.score,
      coins: entry.coins,
      height: entry.height || 0,
      time: entry.time,
      timestamp: Date.now(),
    },
    ...existing,
  ].slice(0, 120);
  localStorage.setItem(STORAGE_KEYS.leaderboard, JSON.stringify(next));
  return next;
}

export function loadLeaderboardRuns() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.leaderboard);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function getRankedLeaderboard(runs, category = "all_time") {
  const now = Date.now();
  const weekCutoff = now - 7 * 86400000;
  const filtered = category === "weekly" ? runs.filter((r) => r.timestamp >= weekCutoff) : runs;

  // Best run per player name (case-insensitive)
  const byPlayer = new Map();
  filtered.forEach((run) => {
    const key = run.playerName.trim().toLowerCase();
    const prev = byPlayer.get(key);
    if (!prev || run.score > prev.score) {
      byPlayer.set(key, run);
    }
  });

  return Array.from(byPlayer.values())
    .sort((a, b) => b.score - a.score || b.height - a.height || b.time - a.time)
    .slice(0, 20);
}
