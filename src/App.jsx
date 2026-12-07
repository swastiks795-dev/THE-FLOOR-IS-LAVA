import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Calendar,
  ChevronUp,
  Clock3,
  Coins,
  Crown,
  Flame,
  Gamepad2,
  Heart,
  HelpCircle,
  Home,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Target,
  Trophy,
  User,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import Game3D from "./Game3D";
import MultiplayerArena from "./MultiplayerArena";
import { BotSetupModal, FriendsLobbyScreen, ModeSelectScreen } from "./ModeScreens";
import {
  AchievementsScreen,
  AchievementToast,
  CharacterAvatar,
  CharactersScreen,
  HowToPlay,
  IconButton,
  LeaderboardScreen,
  Logo,
  MenuShell,
  MissionsScreen,
  ProfileScreen,
  StreakModal,
} from "./MenuScreens";
import {
  ACHIEVEMENTS,
  CHARACTERS,
  CHARACTER_MAP,
  POWER_UPS,
  STORAGE_KEYS,
  applyLiveMetrics,
  applyRunFinished,
  canClaimTodayStreak,
  claimMissionReward,
  claimStreakReward,
  getLevelInfo,
  loadLeaderboardRuns,
  loadProgression,
  purchaseCharacter,
  recordLeaderboardRun,
  saveProgression,
} from "./progression";

function useSound(enabled) {
  const audioRef = useRef(null);

  const sound = useCallback(
    (type) => {
      if (!enabled) return;
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      const audio = audioRef.current || new AudioContext();
      audioRef.current = audio;
      if (audio.state === "suspended") audio.resume();
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      const now = audio.currentTime;
      const setup = {
        jump: [260, 480, 0.12, "square"],
        doubleJump: [360, 720, 0.14, "triangle"],
        coin: [720, 1080, 0.14, "sine"],
        powerup: [440, 880, 0.22, "triangle"],
        shieldBreak: [520, 180, 0.28, "sawtooth"],
        achievement: [523, 1046, 0.34, "triangle"],
        reward: [587, 1174, 0.28, "sine"],
        secret: [494, 988, 0.3, "sine"],
        lose: [240, 65, 0.5, "sawtooth"],
        click: [420, 520, 0.07, "sine"],
      }[type] || [300, 400, 0.1, "sine"];
      oscillator.type = setup[3];
      oscillator.frequency.setValueAtTime(setup[0], now);
      oscillator.frequency.exponentialRampToValueAtTime(setup[1], now + setup[2]);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + setup[2]);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start(now);
      oscillator.stop(now + setup[2]);
    },
    [enabled],
  );

  return sound;
}

function LoginScreen({ initialName, character, soundOn, onToggleSound, onSubmit }) {
  const [nameInput, setNameInput] = useState(initialName);
  const [error, setError] = useState("");

  const handleSubmit = (event) => {
    event.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) {
      setError("Please enter your name to continue.");
      return;
    }
    onSubmit(trimmed);
  };

  return (
    <MenuShell soundOn={soundOn} onToggleSound={onToggleSound}>
      <section className="menu__panel">
        <div className="menu__eyebrow"><User size={15} /> PLAYER LOGIN</div>
        <Logo character={character} />
        <p className="menu__tagline">Enter your name to begin the 3D climb.</p>
        <form className="login-form" onSubmit={handleSubmit}>
          <label className="login-form__label" htmlFor="player-name-input">
            WHO IS PLAYING?
          </label>
          <div className="login-form__input-wrap">
            <User size={18} className="login-form__icon" />
            <input
              id="player-name-input"
              type="text"
              maxLength={18}
              autoFocus
              placeholder="Enter player name..."
              value={nameInput}
              onChange={(event) => {
                setNameInput(event.target.value);
                if (error) setError("");
              }}
            />
          </div>
          {error && <p className="login-form__error" role="alert">{error}</p>}
          <button type="submit" className="primary-button login-form__submit">
            CONTINUE <ArrowRight size={20} />
          </button>
        </form>
      </section>
    </MenuShell>
  );
}

export function MainMenu({
  playerName,
  progression,
  onSelectQuickCharacter,
  onChangePlayer,
  onOpenModal,
  soundOn,
  onToggleSound,
  onPlay,
}) {
  const levelInfo = getLevelInfo(progression.xp);
  const claimableMissions = progression.missions.items.filter((m) => !m.claimed && m.progress >= m.target).length;
  const streakAvailable = canClaimTodayStreak(progression);
  const activeChar = CHARACTER_MAP[progression.selectedCharacter] || CHARACTER_MAP.boy;

  return (
    <MenuShell
      soundOn={soundOn}
      onToggleSound={onToggleSound}
      topLeft={
        <div className="menu__top-left">
          <button type="button" className="player-pill" onClick={onChangePlayer} title="Switch player">
            <User size={15} />
            <span>{playerName}</span>
            <em>LVL {levelInfo.level}</em>
          </button>
          <button type="button" className={`streak-pill ${streakAvailable ? "streak-pill--ready" : ""}`} onClick={() => onOpenModal("streak")}>
            <Calendar size={15} />
            <span>DAY {progression.streak.currentDay} STREAK</span>
            {streakAvailable && <i className="notif-dot" aria-label="Reward ready" />}
          </button>
        </div>
      }
      topRightExtra={
        <>
          <div className="menu__wallet" title="Your earned coins">
            <Coins size={16} />
            <strong>{progression.walletCoins.toLocaleString()}</strong>
          </div>
          <IconButton label="How to play" onClick={() => onOpenModal("how")}>
            <HelpCircle />
          </IconButton>
        </>
      }
    >
      <section className="menu__panel menu__panel--hub">
        <div className="menu__eyebrow"><Gamepad2 size={16} /> 3D ARCADE ESCAPE</div>
        <Logo character={progression.selectedCharacter} />
        <p className="menu__tagline">Climb fast. Grab gold. Don’t look down.</p>

        {/* Quick Boy / Girl picker + active skin status */}
        <div className="character-picker" role="radiogroup" aria-label="Quick character select">
          {["boy", "girl"].map((id) => {
            const option = CHARACTER_MAP[id];
            const active = progression.selectedCharacter === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={active}
                className={`char-card char-card--${id} ${active ? "char-card--active" : ""}`}
                onClick={() => onSelectQuickCharacter(id)}
              >
                <CharacterAvatar character={id} />
                <div className="char-card__info">
                  <strong>{option.shortLabel}</strong>
                  <span>{option.subtitle}</span>
                </div>
                {active && <span className="char-card__badge">READY</span>}
              </button>
            );
          })}
        </div>

        <button className="primary-button" onClick={onPlay}>
          <Play fill="currentColor" size={22} /> PLAY
        </button>

        <nav className="menu-nav" aria-label="Game menu navigation">
          <button type="button" className="nav-tile" onClick={() => onOpenModal("characters")}>
            <Users size={18} />
            <span>Characters</span>
            <small>{activeChar.name}</small>
          </button>
          <button type="button" className="nav-tile" onClick={() => onOpenModal("achievements")}>
            <Award size={18} />
            <span>Achievements</span>
            <small>{progression.unlockedAchievements.length}/{ACHIEVEMENTS.length}</small>
          </button>
          <button type="button" className={`nav-tile ${claimableMissions > 0 ? "nav-tile--alert" : ""}`} onClick={() => onOpenModal("missions")}>
            <Target size={18} />
            <span>Missions</span>
            <small>{claimableMissions > 0 ? `${claimableMissions} Ready!` : "Daily 3"}</small>
            {claimableMissions > 0 && <i className="notif-dot" />}
          </button>
          <button type="button" className="nav-tile" onClick={() => onOpenModal("leaderboard")}>
            <Trophy size={18} />
            <span>Leaderboard</span>
            <small>Rankings</small>
          </button>
          <button type="button" className="nav-tile" onClick={() => onOpenModal("profile")}>
            <User size={18} />
            <span>Profile</span>
            <small>Lvl {levelInfo.level}</small>
          </button>
        </nav>

        <div className="menu__stats">
          <div className="best-card">
            <div className="best-card__icon"><Trophy size={19} /></div>
            <div><span>HIGH SCORE</span><strong>{progression.stats.bestScore.toLocaleString()}</strong></div>
          </div>
          <div className="best-card">
            <div className="best-card__icon"><Flame size={19} /></div>
            <div><span>BEST HEIGHT</span><strong>{progression.stats.bestHeight}m</strong></div>
          </div>
        </div>
      </section>
    </MenuShell>
  );
}

export function Hud({ playerName, stats, bestScore, soundOn, banner, onPause, onToggleSound }) {
  const activeTimers = [
    stats.magnetTimer > 0 && { key: "magnet", label: POWER_UPS.magnet.short, time: stats.magnetTimer, color: POWER_UPS.magnet.color },
    stats.speedTimer > 0 && { key: "speed", label: POWER_UPS.speed.short, time: stats.speedTimer, color: POWER_UPS.speed.color },
    stats.doubleJumpTimer > 0 && { key: "double_jump", label: POWER_UPS.double_jump.short, time: stats.doubleJumpTimer, color: POWER_UPS.double_jump.color },
  ].filter(Boolean);

  return (
    <>
      <header className="hud">
        <div className="hud__group">
          <div className="hud-stat hud-stat--player" title={`Playing as ${playerName}`}>
            <User size={16} />
            <div><span>PLAYER</span><strong>{playerName}</strong></div>
          </div>
          <div className="hud-stat hud-stat--score"><span>SCORE</span><strong>{stats.score.toLocaleString()}</strong></div>
          <div className="hud-stat"><Coins size={18} /><span className="hide-mobile">COINS</span><strong>{stats.coins}</strong></div>
          <div className="hud-stat"><Flame size={18} /><span className="hide-mobile">HEIGHT</span><strong>{stats.height || 0}m</strong></div>
          <div className="hud-stat hide-tablet"><Clock3 size={18} /><span className="hide-mobile">TIME</span><strong>{stats.time.toFixed(1)}s</strong></div>
        </div>
        <div className="hud__group hud__group--right">
          <div className="hud-stat hud-stat--best"><Crown size={17} /><span className="hide-mobile">BEST</span><strong>{bestScore.toLocaleString()}</strong></div>
          <IconButton label="Toggle sound" onClick={onToggleSound}>{soundOn ? <Volume2 /> : <VolumeX />}</IconButton>
          <IconButton label="Pause game" onClick={onPause}><Pause fill="currentColor" /></IconButton>
        </div>
      </header>

      {(stats.hasShield || stats.extraLives > 0 || activeTimers.length > 0) && (
        <div className="powerup-hud" aria-label="Active power-ups">
          {stats.hasShield && (
            <span className="powerup-pill" style={{ borderColor: POWER_UPS.shield.color }}>
              <Shield size={13} color={POWER_UPS.shield.color} /> SHIELD
            </span>
          )}
          {stats.extraLives > 0 && (
            <span className="powerup-pill" style={{ borderColor: POWER_UPS.extra_life.color }}>
              <Heart size={13} color={POWER_UPS.extra_life.color} fill={POWER_UPS.extra_life.color} /> x{stats.extraLives}
            </span>
          )}
          {activeTimers.map((p) => (
            <span key={p.key} className="powerup-pill" style={{ borderColor: p.color }}>
              <Zap size={13} color={p.color} /> {p.label} {Math.ceil(p.time)}s
            </span>
          ))}
        </div>
      )}

      {banner && (
        <div className="event-banner" role="status">
          <Sparkles size={16} /> {banner}
        </div>
      )}
    </>
  );
}

export function PauseMenu({ onResume, onRestart, onMenu }) {
  return (
    <div className="overlay overlay--dark">
      <section className="modal pause-modal">
        <span className="modal__kicker">TAKE A BREATHER</span>
        <h2>PAUSED</h2>
        <div className="modal__buttons">
          <button className="primary-button primary-button--small" onClick={onResume}><Play fill="currentColor" /> RESUME</button>
          <button className="secondary-button" onClick={onRestart}><RotateCcw /> RESTART</button>
          <button className="text-button" onClick={onMenu}><Home /> MAIN MENU</button>
        </div>
      </section>
    </div>
  );
}

export function GameOver({ playerName, result, bestScore, isNewBest, progression, onRestart, onMenu }) {
  const levelInfo = getLevelInfo(progression.xp);
  return (
    <div className="overlay overlay--dark">
      <section className="modal gameover-modal">
        <span className="modal__kicker">{isNewBest ? `NEW HIGH SCORE • ${playerName}` : `THE LAVA GOT ${playerName.toUpperCase()}`}</span>
        <h2>GAME OVER</h2>
        <div className="result-score">
          <span>FINAL SCORE</span>
          <strong>{result.score.toLocaleString()}</strong>
        </div>
        <div className="result-row">
          <div><Coins /><span>COINS</span><strong>+{result.coins}</strong></div>
          <div><Flame /><span>HEIGHT</span><strong>{result.height || 0}m</strong></div>
          <div><Clock3 /><span>TIME</span><strong>{result.time.toFixed(1)}s</strong></div>
          <div><Trophy /><span>BEST</span><strong>{bestScore.toLocaleString()}</strong></div>
        </div>
        <div className="gameover-xp">
          <span>+{result.runXp || 0} XP EARNED • LEVEL {levelInfo.level} ({levelInfo.rankTitle})</span>
          <div className="progress-bar progress-bar--xp"><span style={{ width: `${levelInfo.percent}%` }} /></div>
        </div>
        <div className="modal__buttons">
          <button className="primary-button primary-button--small" onClick={onRestart}><RotateCcw /> PLAY AGAIN</button>
          <button className="text-button" onClick={onMenu}><Home /> MAIN MENU</button>
        </div>
      </section>
    </div>
  );
}

export function MobileControls({ controlsRef }) {
  const bind = (action) => ({
    onPointerDown: (event) => {
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      controlsRef.current?.press(action);
    },
    onPointerUp: () => controlsRef.current?.release(action),
    onPointerCancel: () => controlsRef.current?.release(action),
    onContextMenu: (event) => event.preventDefault(),
  });
  return (
    <div className="mobile-controls">
      <div className="mobile-controls__directions">
        <button aria-label="Move left" {...bind("left")}><ArrowLeft /></button>
        <button aria-label="Move right" {...bind("right")}><ArrowRight /></button>
      </div>
      <button className="mobile-controls__jump" aria-label="Jump" {...bind("jump")}><ChevronUp /><span>JUMP</span></button>
    </div>
  );
}

export default function App() {
  const [playerName, setPlayerName] = useState(() => localStorage.getItem(STORAGE_KEYS.playerName) || "");
  const [screen, setScreen] = useState("login");
  const [difficulty, setDifficulty] = useState("medium");
  const [matchConfig, setMatchConfig] = useState(null);
  const [showBotSetup, setShowBotSetup] = useState(false);
  const [activeModal, setActiveModal] = useState(null);
  const [progression, setProgression] = useState(() => loadProgression());
  const [leaderboardRuns, setLeaderboardRuns] = useState(() => loadLeaderboardRuns());
  const [soundOn, setSoundOn] = useState(() => localStorage.getItem(STORAGE_KEYS.sound) !== "off");
  const [stats, setStats] = useState({
    score: 0,
    coins: 0,
    time: 0,
    height: 0,
    hasShield: false,
    extraLives: 0,
    magnetTimer: 0,
    speedTimer: 0,
    doubleJumpTimer: 0,
  });
  const [banner, setBanner] = useState("");
  const [toastQueue, setToastQueue] = useState([]);
  const [result, setResult] = useState(null);
  const [runId, setRunId] = useState(0);
  const [newBest, setNewBest] = useState(false);
  const controlsRef = useRef(null);
  const bannerTimerRef = useRef(null);
  const sound = useSound(soundOn);

  const enqueueAchievements = useCallback((items) => {
    if (!items || items.length === 0) return;
    sound("achievement");
    setToastQueue((prev) => [...prev, ...items]);
  }, [sound]);

  useEffect(() => {
    if (toastQueue.length === 0) return undefined;
    const id = setTimeout(() => {
      setToastQueue((prev) => prev.slice(1));
    }, 3400);
    return () => clearTimeout(id);
  }, [toastQueue]);

  const showBanner = useCallback((text) => {
    setBanner(text);
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = setTimeout(() => setBanner(""), 2200);
  }, []);

  const updateProgression = useCallback((updater) => {
    setProgression((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      saveProgression(next);
      return next;
    });
  }, []);

  const handleLogin = useCallback((name) => {
    sound("click");
    setPlayerName(name);
    localStorage.setItem(STORAGE_KEYS.playerName, name);
    setScreen("menu");
    if (canClaimTodayStreak(progression)) {
      setActiveModal("streak");
    }
  }, [progression, sound]);

  const handleSelectOrBuyCharacter = useCallback((charId) => {
    setProgression((prev) => {
      const res = purchaseCharacter(prev, charId);
      if (res.purchased) {
        sound("reward");
        showBanner(`UNLOCKED ${CHARACTER_MAP[charId].name.toUpperCase()}!`);
      } else if (res.selected) {
        sound("click");
      }
      saveProgression(res.progression);
      return res.progression;
    });
  }, [showBanner, sound]);

  const handleClaimMission = useCallback((missionId) => {
    setProgression((prev) => {
      const { progression: next, claimed } = claimMissionReward(prev, missionId);
      if (claimed) {
        sound("reward");
        showBanner(`+${claimed.rewardCoins} COINS • +${claimed.rewardXp} XP`);
        saveProgression(next);
      }
      return next;
    });
  }, [showBanner, sound]);

  const handleClaimStreak = useCallback(() => {
    setProgression((prev) => {
      const { progression: next, reward } = claimStreakReward(prev);
      if (reward) {
        sound("reward");
        showBanner(reward.specialSkin ? "DAY 7: +500 COINS & LAVA KING!" : `DAY ${reward.day} CLAIMED: +${reward.coins} COINS!`);
        saveProgression(next);
      }
      return next;
    });
  }, [showBanner, sound]);

  const startGame = useCallback(() => {
    sound("click");
    setStats({
      score: 0,
      coins: 0,
      time: 0,
      height: 0,
      hasShield: false,
      extraLives: 0,
      magnetTimer: 0,
      speedTimer: 0,
      doubleJumpTimer: 0,
    });
    setBanner("");
    setResult(null);
    setNewBest(false);
    setActiveModal(null);
    setRunId((id) => id + 1);
    setScreen("playing");
  }, [sound]);

  const toggleSound = () => {
    setSoundOn((current) => {
      localStorage.setItem(STORAGE_KEYS.sound, current ? "off" : "on");
      return !current;
    });
  };

  const handleLiveMetrics = useCallback((delta) => {
    setProgression((prev) => {
      const { progression: next, newlyUnlocked } = applyLiveMetrics(prev, delta);
      saveProgression(next);
      if (newlyUnlocked.length > 0) enqueueAchievements(newlyUnlocked);
      return next;
    });
  }, [enqueueAchievements]);

  const finishGame = useCallback((finalResult) => {
    const prevBest = progression.stats.bestScore;
    setNewBest(finalResult.score > prevBest);
    const runXp = Math.max(15, Math.floor(finalResult.score / 18 + finalResult.coins * 5 + finalResult.time * 0.8));

    setProgression((prev) => {
      const { progression: next, newlyUnlocked } = applyRunFinished(prev, finalResult);
      saveProgression(next);
      if (newlyUnlocked.length > 0) enqueueAchievements(newlyUnlocked);
      return next;
    });

    const runs = recordLeaderboardRun({
      playerName,
      character: progression.selectedCharacter,
      score: finalResult.score,
      coins: finalResult.coins,
      height: finalResult.height,
      time: finalResult.time,
    });
    setLeaderboardRuns(runs);
    setResult({ ...finalResult, runXp });
    setScreen("gameover");
  }, [enqueueAchievements, playerName, progression.selectedCharacter, progression.stats.bestScore]);

  const startBotMatch = useCallback((confirmedName) => {
    sound("click");
    setPlayerName(confirmedName);
    localStorage.setItem(STORAGE_KEYS.playerName, confirmedName);
    setShowBotSetup(false);
    setMatchConfig({
      key: Date.now(),
      matchType: "bot",
      difficulty,
      seed: Math.floor(100000 + Math.random() * 900000),
      localPlayer: { name: confirmedName, character: progression.selectedCharacter },
      opponent: { name: `BOT (${difficulty.toUpperCase()})`, character: "bot" },
      session: null,
    });
    setScreen("arena");
  }, [difficulty, progression.selectedCharacter, sound]);

  const handleFriendsMatchReady = useCallback(({ session, role, localName, matchPayload }) => {
    sound("powerup");
    setPlayerName(localName);
    localStorage.setItem(STORAGE_KEYS.playerName, localName);
    const localInfo = role === "host" ? matchPayload.host : matchPayload.guest;
    const oppInfo = role === "host" ? matchPayload.guest : matchPayload.host;
    setMatchConfig({
      key: `${matchPayload.seed}-${Date.now()}`,
      matchType: "friends",
      role,
      difficulty: matchPayload.difficulty || difficulty,
      seed: matchPayload.seed,
      localPlayer: { name: localInfo?.name || localName, character: localInfo?.character || progression.selectedCharacter },
      opponent: { name: oppInfo?.name || "Friend", character: oppInfo?.character || "girl" },
      session,
      rawPayload: matchPayload,
    });
    setScreen("arena");
  }, [difficulty, progression.selectedCharacter, sound]);

  const handleMatchRecorded = useCallback((summary) => {
    setProgression((prev) => {
      const { progression: next, newlyUnlocked } = applyRunFinished(prev, summary);
      const withBonus = summary.bonusCoins
        ? { ...next, walletCoins: next.walletCoins + summary.bonusCoins }
        : next;
      saveProgression(withBonus);
      if (newlyUnlocked.length > 0) enqueueAchievements(newlyUnlocked);
      return withBonus;
    });
    const runs = recordLeaderboardRun({
      playerName,
      character: progression.selectedCharacter,
      score: summary.score,
      coins: summary.coins,
      height: summary.height,
      time: summary.time,
    });
    setLeaderboardRuns(runs);
  }, [enqueueAchievements, playerName, progression.selectedCharacter]);

  const exitArenaToMenu = useCallback(async () => {
    if (matchConfig?.session) {
      await matchConfig.session.leave();
    }
    setMatchConfig(null);
    setScreen("menu");
  }, [matchConfig]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.code !== "Escape") return;
      if (activeModal) {
        setActiveModal(null);
        return;
      }
      if (screen === "playing") setScreen("paused");
      else if (screen === "paused") setScreen("playing");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeModal, screen]);

  const switchToLogin = useCallback(() => {
    sound("click");
    setActiveModal(null);
    setScreen("login");
  }, [sound]);

  const modalNode = useMemo(() => {
    if (activeModal === "characters") {
      return <CharactersScreen progression={progression} onSelectOrBuy={handleSelectOrBuyCharacter} onClose={() => setActiveModal(null)} />;
    }
    if (activeModal === "achievements") {
      return <AchievementsScreen progression={progression} onClose={() => setActiveModal(null)} />;
    }
    if (activeModal === "missions") {
      return <MissionsScreen progression={progression} onClaimMission={handleClaimMission} onClose={() => setActiveModal(null)} />;
    }
    if (activeModal === "streak") {
      return <StreakModal progression={progression} onClaimStreak={handleClaimStreak} onClose={() => setActiveModal(null)} />;
    }
    if (activeModal === "leaderboard") {
      return <LeaderboardScreen runs={leaderboardRuns} currentPlayerName={playerName} onClose={() => setActiveModal(null)} />;
    }
    if (activeModal === "profile") {
      return <ProfileScreen playerName={playerName} progression={progression} onChangePlayer={switchToLogin} onClose={() => setActiveModal(null)} />;
    }
    if (activeModal === "how") {
      return <HowToPlay onClose={() => setActiveModal(null)} onPlay={startGame} />;
    }
    return null;
  }, [
    activeModal,
    handleClaimMission,
    handleClaimStreak,
    handleSelectOrBuyCharacter,
    leaderboardRuns,
    playerName,
    progression,
    startGame,
    switchToLogin,
  ]);

  if (screen === "login") {
    return (
      <>
        <LoginScreen
          initialName={playerName}
          character={progression.selectedCharacter}
          soundOn={soundOn}
          onToggleSound={toggleSound}
          onSubmit={handleLogin}
        />
        <AchievementToast items={toastQueue} />
      </>
    );
  }

  if (screen === "menu") {
    return (
      <>
        <MainMenu
          playerName={playerName}
          progression={progression}
          onSelectQuickCharacter={handleSelectOrBuyCharacter}
          onChangePlayer={switchToLogin}
          onOpenModal={(name) => {
            sound("click");
            updateProgression((p) => p);
            setActiveModal(name);
          }}
          soundOn={soundOn}
          onToggleSound={toggleSound}
          onPlay={() => {
            sound("click");
            setScreen("mode");
          }}
        />
        {modalNode}
        {banner && <div className="event-banner" role="status"><Sparkles size={16} /> {banner}</div>}
        <AchievementToast items={toastQueue} />
      </>
    );
  }

  if (screen === "mode") {
    return (
      <>
        <ModeSelectScreen
          playerName={playerName}
          character={progression.selectedCharacter}
          difficulty={difficulty}
          onSelectDifficulty={(nextDiff) => {
            sound("click");
            setDifficulty(nextDiff);
          }}
          onChooseBot={() => {
            sound("click");
            setShowBotSetup(true);
          }}
          onChooseFriends={() => {
            sound("click");
            setScreen("friends_lobby");
          }}
          onChooseSolo={startGame}
          onBack={() => {
            sound("click");
            setScreen("menu");
          }}
          soundOn={soundOn}
          onToggleSound={toggleSound}
        />
        {showBotSetup && (
          <BotSetupModal
            initialName={playerName}
            difficulty={difficulty}
            onStart={startBotMatch}
            onClose={() => setShowBotSetup(false)}
          />
        )}
        <AchievementToast items={toastQueue} />
      </>
    );
  }

  if (screen === "friends_lobby") {
    return (
      <>
        <FriendsLobbyScreen
          initialName={playerName}
          character={progression.selectedCharacter}
          difficulty={difficulty}
          onMatchReady={handleFriendsMatchReady}
          onBack={() => {
            sound("click");
            setScreen("mode");
          }}
          soundOn={soundOn}
          onToggleSound={toggleSound}
        />
        <AchievementToast items={toastQueue} />
      </>
    );
  }

  if (screen === "arena" && matchConfig) {
    return (
      <>
        <MultiplayerArena
          key={matchConfig.key}
          matchType={matchConfig.matchType}
          difficulty={matchConfig.difficulty}
          seed={matchConfig.seed}
          localPlayer={matchConfig.localPlayer}
          opponent={matchConfig.opponent}
          session={matchConfig.session}
          soundOn={soundOn}
          onToggleSound={toggleSound}
          sound={sound}
          onLiveMetrics={handleLiveMetrics}
          onMatchRecorded={handleMatchRecorded}
          onRematchStart={(payload) => {
            setMatchConfig((prev) => (prev ? { ...prev, key: `${payload.seed}-${Date.now()}`, seed: payload.seed } : prev));
          }}
          onPlayAgain={() => {
            if (matchConfig.matchType === "bot") {
              setMatchConfig((prev) => ({
                ...prev,
                key: Date.now(),
                seed: Math.floor(100000 + Math.random() * 900000),
              }));
            } else if (matchConfig.role === "host" && matchConfig.session) {
              const nextSeed = Math.floor(100000 + Math.random() * 900000);
              const payload = { ...matchConfig.rawPayload, seed: nextSeed };
              matchConfig.session.sendMatchStart(payload);
              setMatchConfig((prev) => ({ ...prev, key: `${nextSeed}-${Date.now()}`, seed: nextSeed }));
            }
          }}
          onMainMenu={exitArenaToMenu}
        />
        <AchievementToast items={toastQueue} />
      </>
    );
  }

  return (
    <main className="game screen">
      <Game3D
        key={runId}
        paused={screen !== "playing"}
        difficulty={difficulty}
        character={progression.selectedCharacter}
        sound={sound}
        onStats={setStats}
        onLiveMetrics={handleLiveMetrics}
        onBanner={showBanner}
        onGameOver={finishGame}
        controlsRef={controlsRef}
      />
      <Hud
        playerName={playerName}
        stats={stats}
        bestScore={progression.stats.bestScore}
        soundOn={soundOn}
        banner={banner}
        onPause={() => setScreen("paused")}
        onToggleSound={toggleSound}
      />
      <div className="game__brand"><Logo compact /></div>
      {screen === "playing" && <MobileControls controlsRef={controlsRef} />}
      {screen === "paused" && <PauseMenu onResume={() => setScreen("playing")} onRestart={startGame} onMenu={() => setScreen("menu")} />}
      {screen === "gameover" && result && (
        <GameOver
          playerName={playerName}
          result={result}
          bestScore={progression.stats.bestScore}
          isNewBest={newBest}
          progression={progression}
          onRestart={startGame}
          onMenu={() => setScreen("menu")}
        />
      )}
      <AchievementToast items={toastQueue} />
    </main>
  );
}
