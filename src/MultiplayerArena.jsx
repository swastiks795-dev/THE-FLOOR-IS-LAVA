import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  ChevronUp,
  Clock3,
  Coins,
  Flame,
  Heart,
  Home,
  RotateCcw,
  Shield,
  Skull,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import Game3D from "./Game3D";
import { CharacterAvatar, IconButton } from "./MenuScreens";
import { DIFFICULTIES } from "./multiplayer";
import { POWER_UPS } from "./progression";

const WIN_BONUS_BY_DIFF = { easy: 40, medium: 70, hard: 110 };

export default function MultiplayerArena({
  matchType, // "bot" | "friends"
  difficulty = "medium",
  seed,
  localPlayer,
  opponent,
  session = null,
  soundOn,
  onToggleSound,
  sound,
  onLiveMetrics,
  onMatchRecorded,
  onRematchStart,
  onPlayAgain,
  onMainMenu,
}) {
  const diffCfg = DIFFICULTIES[difficulty] || DIFFICULTIES.medium;
  const [countdown, setCountdown] = useState(3);
  const [mobileView, setMobileView] = useState("split"); // "split" | "local" | "opponent"
  const [banner, setBanner] = useState("");
  const [localStats, setLocalStats] = useState({
    score: 0,
    coins: 0,
    time: 0,
    height: 0,
    lavaHeight: 0,
    hasShield: false,
    extraLives: 0,
    magnetTimer: 0,
    speedTimer: 0,
    doubleJumpTimer: 0,
  });
  const [oppStats, setOppStats] = useState({
    score: 0,
    coins: 0,
    time: 0,
    height: 0,
    lavaHeight: 0,
    hasShield: false,
    extraLives: 0,
  });
  const [localEliminated, setLocalEliminated] = useState(null);
  const [oppEliminated, setOppEliminated] = useState(null);
  const [matchResult, setMatchResult] = useState(null);
  const [rematchSent, setRematchSent] = useState(false);
  const [oppRematchReady, setOppRematchReady] = useState(false);

  const remoteStateRef = useRef(null);
  const controlsRef = useRef(null);
  const bannerTimerRef = useRef(null);
  const localElimRef = useRef(null);
  const oppElimRef = useRef(null);
  const matchResultRef = useRef(null);
  const localStatsRef = useRef(localStats);
  const oppStatsRef = useRef(oppStats);

  useEffect(() => {
    localStatsRef.current = localStats;
  }, [localStats]);

  useEffect(() => {
    oppStatsRef.current = oppStats;
  }, [oppStats]);

  const showBanner = useCallback((msg) => {
    setBanner(msg);
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = setTimeout(() => setBanner(""), 2600);
  }, []);

  // 3.. 2.. 1.. GO! countdown
  useEffect(() => {
    setCountdown(3);
    sound("click");
    const t1 = setTimeout(() => {
      setCountdown(2);
      sound("click");
    }, 850);
    const t2 = setTimeout(() => {
      setCountdown(1);
      sound("click");
    }, 1700);
    const t3 = setTimeout(() => {
      setCountdown("GO!");
      sound("powerup");
    }, 2550);
    const t4 = setTimeout(() => {
      setCountdown(null);
    }, 3150);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [seed, sound]);

  const finalizeMatch = useCallback(
    (outcome, winnerName, loserName, localSummary, oppSummary, reason = "") => {
      if (matchResultRef.current) return;
      const winBonus = outcome === "win" ? WIN_BONUS_BY_DIFF[difficulty] || 60 : outcome === "draw" ? 20 : 0;
      const coinsEarned = (localSummary?.coins || 0) + winBonus;
      const payload = {
        outcome,
        winnerName,
        loserName,
        localSummary,
        oppSummary,
        coinsEarned,
        winBonus,
        reason,
      };
      matchResultRef.current = payload;
      setMatchResult(payload);
      if (outcome === "win") sound("achievement");
      else if (outcome === "draw") sound("reward");
      onMatchRecorded?.({
        score: localSummary?.score || 0,
        coins: localSummary?.coins || 0,
        time: localSummary?.time || 0,
        height: localSummary?.height || 0,
        bonusCoins: winBonus,
      });
    },
    [difficulty, onMatchRecorded, sound],
  );

  // Bind real-time multiplayer session events in "friends" mode
  useEffect(() => {
    if (matchType !== "friends" || !session) return undefined;

    // Attach callbacks directly if session supports it or handle via custom wrapper:
    // Reconnect listeners via window custom bridge? Better: connectMultiplayerRoom callbacks can be updated cleanly if we pass a ref,
    // OR FriendsLobbyScreen handed off the session, so let's bind via a clean handler map on session!
    return undefined;
  }, [matchType, session]);

  const handleLocalEliminated = useCallback(
    (summary) => {
      if (localElimRef.current || matchResultRef.current) return;
      localElimRef.current = summary;
      setLocalEliminated(summary);

      if (matchType === "friends" && session) {
        session.sendEliminated(summary);
      }

      const opp = oppElimRef.current;
      if (opp) {
        // Both are now eliminated — check if simultaneous draw!
        if (Math.abs(summary.time - opp.time) <= 0.35) {
          finalizeMatch("draw", "DRAW", "", summary, opp);
          session?.sendFinish?.({ outcome: "draw", winnerName: "DRAW", loserName: "", hostSummary: summary, guestSummary: opp });
        } else if (summary.time > opp.time) {
          finalizeMatch("win", localPlayer.name, opponent.name, summary, opp);
          session?.sendFinish?.({ outcome: "win", winnerName: localPlayer.name, loserName: opponent.name, winnerSummary: summary, loserSummary: opp });
        } else {
          finalizeMatch("loss", opponent.name, localPlayer.name, summary, opp);
          session?.sendFinish?.({ outcome: "win", winnerName: opponent.name, loserName: localPlayer.name, winnerSummary: opp, loserSummary: summary });
        }
      } else if (matchType === "bot") {
        showBanner(`${localPlayer.name.toUpperCase()} ELIMINATED!`);
        setTimeout(() => {
          if (!matchResultRef.current && !oppElimRef.current) {
            finalizeMatch("loss", opponent.name, localPlayer.name, summary, {
              score: oppStats.score,
              coins: oppStats.coins,
              time: oppStats.time,
              height: oppStats.height,
            });
          }
        }, 1600);
      } else {
        showBanner(`ELIMINATED! Waiting for ${opponent.name} to finish...`);
      }
    },
    [finalizeMatch, localPlayer.name, matchType, oppStats.coins, oppStats.height, oppStats.score, oppStats.time, opponent.name, session, showBanner],
  );

  const handleOpponentEliminated = useCallback(
    (summary) => {
      if (oppElimRef.current || matchResultRef.current) return;
      oppElimRef.current = summary;
      setOppEliminated(summary);

      const loc = localElimRef.current;
      if (loc) {
        if (Math.abs(loc.time - summary.time) <= 0.35) {
          finalizeMatch("draw", "DRAW", "", loc, summary);
        } else if (loc.time > summary.time) {
          finalizeMatch("win", localPlayer.name, opponent.name, loc, summary);
        } else {
          finalizeMatch("loss", opponent.name, localPlayer.name, loc, summary);
        }
      } else {
        sound("reward");
        showBanner(`${opponent.name.toUpperCase()} ELIMINATED! KEEP CLIMBING OR CLAIM WIN!`);
      }
    },
    [finalizeMatch, localPlayer.name, opponent.name, showBanner, sound],
  );

  // Register live remote handlers onto the handed-off online session
  useEffect(() => {
    if (matchType !== "friends" || !session) return undefined;
    session._arenaHandlers = {
      onRemoteState(payload) {
        remoteStateRef.current = payload;
        setOppStats({
          score: payload.score || 0,
          coins: payload.coins || 0,
          time: payload.time || 0,
          height: payload.height || 0,
          lavaHeight: Math.max(0, Math.floor(((payload.lavaY ?? -2.2) + 2.2) * 5)),
          hasShield: Boolean(payload.hasShield),
          extraLives: payload.extraLives || 0,
        });
      },
      onRemoteEliminated(summary) {
        handleOpponentEliminated(summary);
      },
      onRemoteFinish(payload) {
        if (matchResultRef.current) return;
        if (payload.outcome === "draw") {
          finalizeMatch("draw", "DRAW", "", localElimRef.current || localStatsRef.current, oppElimRef.current || oppStatsRef.current);
        } else {
          const iWon = payload.winnerName === localPlayer.name;
          finalizeMatch(
            iWon ? "win" : "loss",
            payload.winnerName,
            payload.loserName,
            iWon ? payload.winnerSummary : payload.loserSummary,
            iWon ? payload.loserSummary : payload.winnerSummary,
          );
        }
      },
      onRemoteRematch() {
        setOppRematchReady(true);
      },
      onMatchStart(payload) {
        onRematchStart?.(payload);
      },
      onOpponentLeft() {
        if (!matchResultRef.current) {
          const curLocal = localStatsRef.current;
          finalizeMatch(
            "win",
            localPlayer.name,
            opponent.name,
            { score: curLocal.score, coins: curLocal.coins, time: curLocal.time, height: curLocal.height },
            oppElimRef.current || oppStatsRef.current,
            `${opponent.name} disconnected from the match.`,
          );
        }
      },
    };
    return () => {
      if (session) session._arenaHandlers = null;
    };
  }, [
    finalizeMatch,
    handleOpponentEliminated,
    localPlayer.name,
    matchType,
    onRematchStart,
    opponent.name,
    session,
  ]);

  const claimImmediateVictory = () => {
    if (!oppElimRef.current || localElimRef.current || matchResultRef.current) return;
    const summary = {
      score: localStats.score,
      coins: localStats.coins,
      time: localStats.time,
      height: localStats.height,
    };
    localElimRef.current = summary;
    setLocalEliminated(summary);
    finalizeMatch("win", localPlayer.name, opponent.name, summary, oppElimRef.current);
    session?.sendFinish?.({
      outcome: "win",
      winnerName: localPlayer.name,
      loserName: opponent.name,
      winnerSummary: summary,
      loserSummary: oppElimRef.current,
    });
  };

  const handleStateSync = useCallback(
    (snapshot) => {
      if (matchType === "friends" && session) {
        session.sendState(snapshot);
      }
    },
    [matchType, session],
  );

  const countdownLocked = countdown !== null && countdown !== "GO!";
  const matchStatus = matchResult
    ? "MATCH OVER"
    : countdownLocked
      ? "GET READY"
      : oppEliminated && !localEliminated
        ? `${opponent.name.toUpperCase()} ELIMINATED`
        : localEliminated && !oppEliminated
          ? `${localPlayer.name.toUpperCase()} ELIMINATED`
          : "LIVE MATCH";

  const bindMobile = (action) => ({
    onPointerDown: (e) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      controlsRef.current?.press(action);
    },
    onPointerUp: () => controlsRef.current?.release(action),
    onPointerCancel: () => controlsRef.current?.release(action),
    onContextMenu: (e) => e.preventDefault(),
  });

  const activeTimers = [
    localStats.magnetTimer > 0 && { key: "magnet", label: POWER_UPS.magnet.short, time: localStats.magnetTimer, color: POWER_UPS.magnet.color },
    localStats.speedTimer > 0 && { key: "speed", label: POWER_UPS.speed.short, time: localStats.speedTimer, color: POWER_UPS.speed.color },
    localStats.doubleJumpTimer > 0 && { key: "double_jump", label: POWER_UPS.double_jump.short, time: localStats.doubleJumpTimer, color: POWER_UPS.double_jump.color },
  ].filter(Boolean);

  return (
    <main className="arena screen">
      {/* Top Shared Match Status Bar */}
      <header className="arena-hud">
        <div className="arena-hud__left">
          <button type="button" className="icon-button" aria-label="Exit to menu" onClick={onMainMenu}>
            <Home size={18} />
          </button>
          <span className={`arena-badge arena-badge--${difficulty}`}>{diffCfg.label}</span>
          <span className="arena-status">{matchStatus}</span>
        </div>

        <div className="arena-view-toggle" role="tablist" aria-label="Mobile screen view">
          <button type="button" className={mobileView === "split" ? "active" : ""} onClick={() => setMobileView("split")}>SPLIT</button>
          <button type="button" className={mobileView === "local" ? "active" : ""} onClick={() => setMobileView("local")}>YOU</button>
          <button type="button" className={mobileView === "opponent" ? "active" : ""} onClick={() => setMobileView("opponent")}>OPP</button>
        </div>

        <div className="arena-hud__right">
          {oppEliminated && !localEliminated && !matchResult && (
            <button type="button" className="claim-win-btn" onClick={claimImmediateVictory}>
              <Trophy size={15} /> CLAIM WIN
            </button>
          )}
          <IconButton label="Toggle sound" onClick={onToggleSound}>
            {soundOn ? <Volume2 /> : <VolumeX />}
          </IconButton>
        </div>
      </header>

      {/* Side-by-Side Dual 3D Viewports */}
      <section className={`arena-split arena-split--${mobileView}`}>
        {/* LEFT SCREEN: HUMAN PLAYER 1 */}
        <div className={`arena-pane arena-pane--local ${localEliminated ? "arena-pane--eliminated" : ""}`}>
          <div className="pane-header">
            <div className="pane-player">
              <CharacterAvatar character={localPlayer.character} className="pane-player__avatar" />
              <div>
                <span className="pane-player__role">PLAYER 1 (YOU)</span>
                <strong>{localPlayer.name}</strong>
              </div>
            </div>
            <div className="pane-metrics">
              <div><span>SCORE</span><strong>{localStats.score.toLocaleString()}</strong></div>
              <div><span>TIME</span><strong>{localStats.time.toFixed(1)}s</strong></div>
              <div><span>LAVA</span><strong>{localStats.lavaHeight}m</strong></div>
              <div><span>CLIMB</span><strong>{localStats.height}m</strong></div>
            </div>
          </div>

          {(localStats.hasShield || localStats.extraLives > 0 || activeTimers.length > 0) && (
            <div className="pane-powerups">
              {localStats.hasShield && (
                <span className="powerup-pill" style={{ borderColor: POWER_UPS.shield.color }}>
                  <Shield size={12} color={POWER_UPS.shield.color} /> SHIELD
                </span>
              )}
              {localStats.extraLives > 0 && (
                <span className="powerup-pill" style={{ borderColor: POWER_UPS.extra_life.color }}>
                  <Heart size={12} color={POWER_UPS.extra_life.color} fill={POWER_UPS.extra_life.color} /> x{localStats.extraLives}
                </span>
              )}
              {activeTimers.map((p) => (
                <span key={p.key} className="powerup-pill" style={{ borderColor: p.color }}>
                  <Zap size={12} color={p.color} /> {p.label} {Math.ceil(p.time)}s
                </span>
              ))}
            </div>
          )}

          <div className="pane-canvas">
            <Game3D
              key={`local-${seed}`}
              mode="local"
              difficulty={difficulty}
              seed={seed}
              character={localPlayer.character}
              freezeInput={countdownLocked || Boolean(localEliminated)}
              eliminated={Boolean(localEliminated)}
              sound={sound}
              onStats={setLocalStats}
              onLiveMetrics={onLiveMetrics}
              onStateSync={handleStateSync}
              onBanner={showBanner}
              onEliminated={handleLocalEliminated}
              controlsRef={controlsRef}
            />
            {localEliminated && (
              <div className="eliminated-overlay">
                <Skull size={38} />
                <h3>PLAYER ELIMINATED</h3>
                <p>{localPlayer.name} fell at {localEliminated.time.toFixed(1)}s • {localEliminated.score.toLocaleString()} pts</p>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT SCREEN: BOT OR FRIEND */}
        <div className={`arena-pane arena-pane--opponent ${oppEliminated ? "arena-pane--eliminated" : ""}`}>
          <div className="pane-header">
            <div className="pane-player">
              <CharacterAvatar character={opponent.character} className="pane-player__avatar" />
              <div>
                <span className="pane-player__role">{matchType === "bot" ? `BOT • ${diffCfg.label}` : "PLAYER 2 (ONLINE)"}</span>
                <strong>{opponent.name}</strong>
              </div>
            </div>
            <div className="pane-metrics">
              <div><span>SCORE</span><strong>{oppStats.score.toLocaleString()}</strong></div>
              <div><span>TIME</span><strong>{oppStats.time.toFixed(1)}s</strong></div>
              <div><span>LAVA</span><strong>{oppStats.lavaHeight}m</strong></div>
              <div><span>CLIMB</span><strong>{oppStats.height}m</strong></div>
            </div>
          </div>

          <div className="pane-canvas">
            <Game3D
              key={`opp-${seed}`}
              mode={matchType === "bot" ? "bot" : "remote"}
              difficulty={difficulty}
              seed={seed}
              character={opponent.character}
              remoteStateRef={remoteStateRef}
              freezeInput={countdownLocked || Boolean(oppEliminated)}
              eliminated={Boolean(oppEliminated)}
              sound={sound}
              onStats={setOppStats}
              onEliminated={handleOpponentEliminated}
            />
            {oppEliminated && (
              <div className="eliminated-overlay">
                <Skull size={38} />
                <h3>PLAYER ELIMINATED</h3>
                <p>{opponent.name} fell at {oppEliminated.time.toFixed(1)}s • {oppEliminated.score.toLocaleString()} pts</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Mobile Touch Controls for Player 1 */}
      {!localEliminated && !countdownLocked && !matchResult && (
        <div className="mobile-controls">
          <div className="mobile-controls__directions">
            <button aria-label="Move left" {...bindMobile("left")}><ArrowLeft /></button>
            <button aria-label="Move right" {...bindMobile("right")}><ArrowRight /></button>
          </div>
          <button className="mobile-controls__jump" aria-label="Jump" {...bindMobile("jump")}><ChevronUp /><span>JUMP</span></button>
        </div>
      )}

      {/* 3.. 2.. 1.. GO! Countdown */}
      {countdown !== null && (
        <div className="countdown-overlay" role="status" aria-live="assertive">
          <div className={`countdown-number ${countdown === "GO!" ? "countdown-number--go" : ""}`}>{countdown}</div>
          <p>{localPlayer.name} vs {opponent.name} • {diffCfg.label}</p>
        </div>
      )}

      {banner && (
        <div className="event-banner" role="status">
          <Sparkles size={16} /> {banner}
        </div>
      )}

      {/* Victory / Defeat / Draw Result Screen */}
      {matchResult && (
        <div className="overlay overlay--dark">
          <section className={`modal gameover-modal ${matchResult.outcome === "win" ? "victory-modal" : ""}`}>
            <span className="modal__kicker">
              {matchResult.outcome === "win" ? "VICTORY" : matchResult.outcome === "draw" ? "TIE MATCH" : "MATCH RESULT"}
            </span>
            <h2>
              {matchResult.outcome === "win"
                ? "🏆 YOU WON!"
                : matchResult.outcome === "draw"
                  ? "🤝 DRAW!"
                  : "GAME OVER!"}
            </h2>
            <p className="victory-subtitle">
              {matchResult.outcome === "win" ? (
                <>
                  Congratulations, <strong>{matchResult.winnerName}</strong>!<br />
                  You defeated <strong>{matchResult.loserName}</strong>.
                </>
              ) : matchResult.outcome === "draw" ? (
                "Both players fell at the exact same moment!"
              ) : (
                <>
                  <strong>{matchResult.winnerName}</strong> won this match.
                </>
              )}
            </p>
            {matchResult.reason && <p className="victory-reason">{matchResult.reason}</p>}

            <div className="result-row">
              <div><Trophy /><span>WINNER</span><strong>{matchResult.winnerName}</strong></div>
              <div><Skull /><span>RUNNER-UP</span><strong>{matchResult.outcome === "draw" ? "TIE" : matchResult.loserName}</strong></div>
              <div><Clock3 /><span>TIME</span><strong>{(matchResult.localSummary?.time || 0).toFixed(1)}s</strong></div>
              <div><Award /><span>SCORE</span><strong>{(matchResult.localSummary?.score || 0).toLocaleString()}</strong></div>
            </div>

            <div className="wallet-pill">
              <Coins size={18} /> <strong>+{matchResult.coinsEarned}</strong> COINS EARNED
              {matchResult.winBonus > 0 && <span> (+{matchResult.winBonus} Win Bonus)</span>}
            </div>

            {oppRematchReady && !rematchSent && (
              <p className="rematch-note">{opponent.name} wants a rematch!</p>
            )}

            <div className="modal__buttons">
              <button
                type="button"
                className="primary-button primary-button--small"
                onClick={() => {
                  if (matchType === "friends" && session) {
                    setRematchSent(true);
                    session.sendRematch();
                  }
                  onPlayAgain();
                }}
              >
                <RotateCcw /> {rematchSent ? "WAITING / PLAY AGAIN" : "PLAY AGAIN"}
              </button>
              <button type="button" className="text-button" onClick={onMainMenu}>
                <Home /> RETURN TO MAIN MENU
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
