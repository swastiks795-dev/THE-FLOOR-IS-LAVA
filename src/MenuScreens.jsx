import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Award,
  Calendar,
  Check,
  ChevronUp,
  Clock3,
  Coins,
  Crown,
  Flame,
  Lock,
  Play,
  Sparkles,
  Target,
  Trophy,
  User,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import {
  ACHIEVEMENTS,
  CHARACTERS,
  CHARACTER_MAP,
  STREAK_REWARDS,
  canClaimTodayStreak,
  getLevelInfo,
  getRankedLeaderboard,
} from "./progression";

const MENU_BUBBLES = [
  { left: "6%", size: 22, delay: "0s", duration: "2.1s" },
  { left: "16%", size: 30, delay: "-0.7s", duration: "2.5s" },
  { left: "27%", size: 18, delay: "-1.3s", duration: "1.9s" },
  { left: "39%", size: 28, delay: "-0.4s", duration: "2.4s" },
  { left: "51%", size: 24, delay: "-1.8s", duration: "2.2s" },
  { left: "63%", size: 32, delay: "-1.0s", duration: "2.7s" },
  { left: "74%", size: 20, delay: "-0.2s", duration: "2.0s" },
  { left: "85%", size: 26, delay: "-1.5s", duration: "2.3s" },
  { left: "94%", size: 19, delay: "-0.9s", duration: "2.1s" },
];

const MENU_POPS = [
  { left: "10%", size: 11, delay: "0s", duration: "1.8s", drift: "-18px", height: "-78px" },
  { left: "21%", size: 14, delay: "-0.9s", duration: "2.2s", drift: "16px", height: "-98px" },
  { left: "32%", size: 9, delay: "-0.3s", duration: "1.6s", drift: "-12px", height: "-64px" },
  { left: "44%", size: 13, delay: "-1.4s", duration: "2.1s", drift: "20px", height: "-92px" },
  { left: "56%", size: 10, delay: "-0.6s", duration: "1.7s", drift: "-16px", height: "-72px" },
  { left: "68%", size: 15, delay: "-1.7s", duration: "2.3s", drift: "14px", height: "-105px" },
  { left: "79%", size: 11, delay: "-0.4s", duration: "1.9s", drift: "-14px", height: "-82px" },
  { left: "90%", size: 12, delay: "-1.1s", duration: "2.0s", drift: "18px", height: "-88px" },
];

export function IconButton({ label, children, className = "", ...props }) {
  return (
    <button className={`icon-button ${className}`} aria-label={label} title={label} {...props}>
      {children}
    </button>
  );
}

export function CharacterAvatar({ character = "boy", className = "char-card__avatar" }) {
  if (character === "bot") {
    return (
      <svg className={className} viewBox="0 0 72 72" aria-hidden="true">
        <line x1="36" y1="8" x2="36" y2="16" stroke="#94a3b8" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="36" cy="7" r="4" fill="#fb923c" stroke="#341b3d" strokeWidth="2.2" />
        <rect x="18" y="45" width="36" height="20" rx="8" fill="#2563eb" stroke="#341b3d" strokeWidth="3.5" />
        <rect x="26" y="50" width="20" height="8" rx="4" fill="#38bdf8" />
        <rect x="19" y="16" width="34" height="26" rx="8" fill="#94a3b8" stroke="#341b3d" strokeWidth="3.5" />
        <rect x="24" y="23" width="24" height="11" rx="4" fill="#0f172a" />
        <circle cx="30" cy="28.5" r="2.6" fill="#22d3ee" />
        <circle cx="42" cy="28.5" r="2.6" fill="#22d3ee" />
      </svg>
    );
  }
  const palette = CHARACTER_MAP[character] || CHARACTER_MAP.boy;
  const isGirl = character === "girl";
  const isNinja = character === "ninja";
  const isAstro = character === "astronaut";
  const isFire = character === "fire_hero";
  const isSkull = character === "skeleton";
  const isKing = character === "lava_king";

  const headFill = isSkull ? "#e2e8f0" : isKing ? "#431a25" : isNinja ? "#181d2e" : "#ffc18b";

  return (
    <svg className={className} viewBox="0 0 72 72" aria-hidden="true">
      {isGirl && (
        <>
          <path d="M21 25c-9 1-14 11-9 20 5-2 8-8 9-15Z" fill={palette.hair} stroke="#341b3d" strokeWidth="3.5" strokeLinejoin="round" />
          <circle cx="20" cy="25" r="4" fill="#ffd66b" stroke="#341b3d" strokeWidth="2.5" />
        </>
      )}
      {isNinja && <path d="M20 22 9 18l4 8-7 4 14-3Z" fill="#e63946" stroke="#1b1226" strokeWidth="2.2" strokeLinejoin="round" />}
      {isFire && <path d="M24 17 29 5l7 8 7-9 5 13Z" fill="#fde047" stroke="#b91c1c" strokeWidth="2.5" strokeLinejoin="round" />}
      {isKing && <path d="M23 17 25 6l7 6 4-8 4 8 7-6 2 11Z" fill="#ffd447" stroke="#5c1d16" strokeWidth="2.5" strokeLinejoin="round" />}

      <path d="M21 46c4-6 26-6 30 0l2 18c-8 4-26 4-34 0Z" fill={palette.tunic} stroke="#341b3d" strokeWidth="4" strokeLinejoin="round" />
      {isSkull ? (
        <path d="M28 50h16M27 56h18M36 47v13" stroke="#e2e8f0" strokeWidth="3" strokeLinecap="round" />
      ) : (
        <path d="M25 47c5-3 17-3 22 0l-1 7H26Z" fill={palette.highlight} />
      )}

      <circle cx="36" cy="28" r="16" fill={headFill} stroke="#341b3d" strokeWidth="4" />

      {isAstro && (
        <>
          <circle cx="36" cy="28" r="19" fill="rgba(186,230,253,0.22)" stroke="#e2e8f0" strokeWidth="3" />
          <rect x="24" y="21" width="24" height="13" rx="6.5" fill="#0ea5e9" stroke="#1e293b" strokeWidth="2.5" />
          <path d="M28 25h8" stroke="#bae6fd" strokeWidth="2.2" strokeLinecap="round" />
        </>
      )}

      {!isAstro && !isSkull && !isKing && !isNinja && (
        <path
          d={isGirl ? "M20 27c0-12 7-19 17-18 10 1 15 8 15 17-6-2-10-6-12-9-5 6-12 8-20 10Z" : "M20 27c0-12 7-19 17-18 10 1 15 7 15 16-5-2-9-6-11-10-4 6-12 9-21 12Z"}
          fill={palette.hair}
          stroke="#341b3d"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
      )}

      {isNinja && (
        <>
          <rect x="20" y="19" width="32" height="6" rx="2" fill="#e63946" />
          <rect x="23" y="25" width="26" height="8" rx="3" fill="#ffc18b" />
        </>
      )}

      {!isAstro && (
        <>
          <ellipse cx="31" cy="29" rx="2.5" ry="3.2" fill={isKing ? "#ffd166" : isSkull ? "#1e1b2e" : "#341b3d"} />
          <ellipse cx="42" cy="29" rx="2.5" ry="3.2" fill={isKing ? "#ffd166" : isSkull ? "#1e1b2e" : "#341b3d"} />
          {isGirl && (
            <>
              <path d="M27 26 24 24" stroke="#341b3d" strokeWidth="2" strokeLinecap="round" />
              <path d="M46 26 49 24" stroke="#341b3d" strokeWidth="2" strokeLinecap="round" />
            </>
          )}
          {!isNinja && (
            <path
              d={isSkull ? "M29 37h14" : "M31 36c3 3.2 8 3.2 11-.5"}
              fill="none"
              stroke={isKing ? "#ff8826" : isSkull ? "#1e1b2e" : "#8f3a50"}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          )}
        </>
      )}
    </svg>
  );
}

export function Logo({ compact = false, character = "boy" }) {
  const palette = CHARACTER_MAP[character] || CHARACTER_MAP.boy;
  const isGirl = character === "girl";
  const headColor = character === "skeleton" ? "#e2e8f0" : character === "lava_king" ? "#431a25" : character === "ninja" ? "#1b2033" : "#ffc18b";
  return (
    <div className={`logo ${compact ? "logo--compact" : ""}`}>
      <span className="logo__small">THE FLOOR IS</span>
      <span className="logo__big">LAVA</span>
      {!compact && (
        <svg
          className="logo__jumper"
          viewBox="0 0 120 150"
          role="img"
          aria-label={`${palette.name} jumping through the lava title`}
        >
          <g className="logo__jumper-shadow" fill="none" stroke="#341b3d" strokeLinecap="round" strokeLinejoin="round">
            <path d="M52 74 27 54 13 31" strokeWidth="15" />
            <path d="m72 76 22-21 12-24" strokeWidth="15" />
            <path d="m54 109-24 19-17 8" strokeWidth="18" />
            <path d="m72 108 19 22 17 8" strokeWidth="18" />
          </g>
          <g className="logo__jumper-body">
            {isGirl && (
              <>
                <path d="M41 44c-14-3-23 9-18 22 7-2 12-9 16-17Z" fill={palette.hair} stroke="#341b3d" strokeWidth="5" strokeLinejoin="round" />
                <circle cx="40" cy="45" r="5" fill="#ffd66b" stroke="#341b3d" strokeWidth="3.5" />
              </>
            )}
            <path d="M51 72 28 53 14 31" fill="none" stroke="#ffc18b" strokeLinecap="round" strokeLinejoin="round" strokeWidth="9" />
            <path d="m72 74 21-20 12-23" fill="none" stroke="#ffc18b" strokeLinecap="round" strokeLinejoin="round" strokeWidth="9" />
            <circle cx="13" cy="26" r="7" fill="#ffc18b" stroke="#341b3d" strokeWidth="5" />
            <circle cx="107" cy="25" r="7" fill="#ffc18b" stroke="#341b3d" strokeWidth="5" />
            <path
              d={isGirl ? "M44 65c6-8 28-8 36 0l5 37c-5 13-43 13-46 0Z" : "M44 65c6-8 28-8 36 0l1 35c-2 14-36 15-39 1Z"}
              fill={palette.tunic}
              stroke="#341b3d"
              strokeLinejoin="round"
              strokeWidth="6"
            />
            <path d="M48 69c7-5 21-6 28 0l-2 12H49Z" fill={palette.highlight} />
            <path d="m53 104-24 22-17 8" fill="none" stroke="#ffc18b" strokeLinecap="round" strokeLinejoin="round" strokeWidth="11" />
            <path d="m71 104 20 25 18 8" fill="none" stroke="#ffc18b" strokeLinecap="round" strokeLinejoin="round" strokeWidth="11" />
            <path d="m23 124-13 6c-7 4-6 12 2 13l22-8Z" fill={palette.shoe} stroke="#341b3d" strokeLinejoin="round" strokeWidth="5" />
            <path d="m94 126 16 6c8 3 8 11 0 13l-22-8Z" fill={palette.shoe} stroke="#341b3d" strokeLinejoin="round" strokeWidth="5" />
            <circle cx="62" cy="48" r="23" fill={headColor} stroke="#341b3d" strokeWidth="6" />
            <path
              d={isGirl ? "M39 47c0-18 10-29 25-28 15 1 22 10 23 24-9-2-14-8-18-13-6 8-17 14-30 17Z" : "M39 47c0-18 10-29 25-28 15 1 22 10 23 24-8-2-13-8-16-14-7 9-18 14-32 18Z"}
              fill={palette.hair}
              stroke="#341b3d"
              strokeLinejoin="round"
              strokeWidth="5"
            />
            <ellipse cx="54" cy="49" rx="3" ry="4" fill={character === "lava_king" ? "#ffd166" : "#341b3d"} />
            <ellipse cx="70" cy="49" rx="3" ry="4" fill={character === "lava_king" ? "#ffd166" : "#341b3d"} />
            <path d="M54 59c5 5 12 5 17-1" fill="none" stroke="#8f3a50" strokeLinecap="round" strokeWidth="3" />
          </g>
          <path className="logo__break" d="m33 116 9-8 5 8 10-10 8 11 10-9 10 9" fill="none" stroke="#fff0ae" strokeLinecap="round" strokeLinejoin="round" strokeWidth="5" />
        </svg>
      )}
      <span className="logo__glow" aria-hidden="true" />
    </div>
  );
}

export function MenuShell({ soundOn, onToggleSound, topLeft = null, topRightExtra = null, children }) {
  return (
    <main className="menu screen">
      <div className="ambient ambient--one" />
      <div className="ambient ambient--two" />
      {topLeft}
      {children}
      <div className="menu__top-right">
        {topRightExtra}
        <IconButton label={soundOn ? "Turn sound off" : "Turn sound on"} onClick={onToggleSound}>
          {soundOn ? <Volume2 /> : <VolumeX />}
        </IconButton>
      </div>
      <div className="menu-lava" aria-hidden="true">
        {MENU_POPS.map((pop, index) => (
          <span
            key={`pop-${index}`}
            className="menu-lava__pop"
            style={{
              left: pop.left,
              width: `${pop.size}px`,
              height: `${pop.size}px`,
              animationDelay: pop.delay,
              animationDuration: pop.duration,
              "--pop-drift": pop.drift,
              "--pop-height": pop.height,
            }}
          />
        ))}
        {MENU_BUBBLES.map((bubble, index) => (
          <span
            key={`bubble-${index}`}
            className="menu-lava__bubble"
            style={{
              left: bubble.left,
              width: `${bubble.size}px`,
              height: `${bubble.size}px`,
              animationDelay: bubble.delay,
              animationDuration: bubble.duration,
            }}
          />
        ))}
        <div className="menu-lava__wave" />
        <div className="menu-lava__wave menu-lava__wave--two" />
      </div>
    </main>
  );
}

export function AchievementToast({ items }) {
  if (!items || items.length === 0) return null;
  const current = items[0];
  return (
    <div className="achievement-toast" role="status" aria-live="polite">
      <div className="achievement-toast__icon"><Award size={22} /></div>
      <div className="achievement-toast__body">
        <span>ACHIEVEMENT UNLOCKED • {current.badge.toUpperCase()}</span>
        <strong>{current.title}</strong>
      </div>
      <div className="achievement-toast__reward">+{current.rewardCoins} <Coins size={14} /></div>
    </div>
  );
}

export function CharactersScreen({ progression, onSelectOrBuy, onClose }) {
  return (
    <div className="overlay">
      <section className="modal modal--wide">
        <IconButton label="Close" className="modal__close" onClick={onClose}><X /></IconButton>
        <span className="modal__kicker">COIN SHOP</span>
        <h2>CHARACTERS</h2>
        <div className="wallet-pill"><Coins size={18} /> <strong>{progression.walletCoins.toLocaleString()}</strong> COINS AVAILABLE</div>
        <div className="shop-grid">
          {CHARACTERS.map((char) => {
            const unlocked = progression.unlockedCharacters.includes(char.id);
            const selected = progression.selectedCharacter === char.id;
            const affordable = progression.walletCoins >= char.price;
            return (
              <article key={char.id} className={`shop-card ${selected ? "shop-card--selected" : ""} ${!unlocked ? "shop-card--locked" : ""}`}>
                {char.streakSpecial && !unlocked && <span className="shop-card__tag">DAY 7 STREAK</span>}
                <CharacterAvatar character={char.id} className="shop-card__avatar" />
                <h3>{char.name}</h3>
                <p>{char.subtitle}</p>
                {selected ? (
                  <button type="button" className="shop-btn shop-btn--selected" disabled><Check size={15} /> EQUIPPED</button>
                ) : unlocked ? (
                  <button type="button" className="shop-btn shop-btn--select" onClick={() => onSelectOrBuy(char.id)}>SELECT</button>
                ) : (
                  <button
                    type="button"
                    className={`shop-btn ${affordable ? "shop-btn--buy" : "shop-btn--locked"}`}
                    disabled={!affordable}
                    onClick={() => onSelectOrBuy(char.id)}
                  >
                    {affordable ? <Coins size={14} /> : <Lock size={14} />} {char.price}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export function AchievementsScreen({ progression, onClose }) {
  const unlockedCount = progression.unlockedAchievements.length;
  return (
    <div className="overlay">
      <section className="modal modal--wide">
        <IconButton label="Close" className="modal__close" onClick={onClose}><X /></IconButton>
        <span className="modal__kicker">{unlockedCount} OF {ACHIEVEMENTS.length} UNLOCKED</span>
        <h2>ACHIEVEMENTS</h2>
        <div className="achievement-grid">
          {ACHIEVEMENTS.map((ach) => {
            const unlocked = progression.unlockedAchievements.includes(ach.id);
            const rawVal = Math.floor(progression.stats[ach.statKey] || 0);
            const clamped = Math.min(ach.target, rawVal);
            const pct = Math.min(100, Math.round((clamped / ach.target) * 100));
            return (
              <article key={ach.id} className={`ach-card ${unlocked ? "ach-card--unlocked" : ""}`}>
                <div className="ach-card__icon">{unlocked ? <Award size={22} /> : <Lock size={20} />}</div>
                <div className="ach-card__content">
                  <div className="ach-card__top">
                    <h3>{ach.title}</h3>
                    <span className="ach-card__badge">{ach.badge}</span>
                  </div>
                  <p>{ach.description}</p>
                  <div className="progress-bar"><span style={{ width: `${unlocked ? 100 : pct}%` }} /></div>
                  <div className="ach-card__meta">
                    <span>{unlocked ? "COMPLETED" : `${clamped} / ${ach.target} ${ach.unit}`}</span>
                    <strong>+{ach.rewardCoins} <Coins size={12} /> • +{ach.rewardXp} XP</strong>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function useResetCountdown(generatedAt) {
  const [label, setLabel] = useState("");
  useEffect(() => {
    function update() {
      const resetAt = new Date(generatedAt);
      resetAt.setHours(24, 0, 0, 0);
      const diff = Math.max(0, resetAt.getTime() - Date.now());
      const h = String(Math.floor(diff / 3600000)).padStart(2, "0");
      const m = String(Math.floor((diff % 3600000) / 60000)).padStart(2, "0");
      const s = String(Math.floor((diff % 60000) / 1000)).padStart(2, "0");
      setLabel(`${h}:${m}:${s}`);
    }
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [generatedAt]);
  return label;
}

export function MissionsScreen({ progression, onClaimMission, onClose }) {
  const countdown = useResetCountdown(progression.missions.generatedAt);
  return (
    <div className="overlay">
      <section className="modal modal--wide">
        <IconButton label="Close" className="modal__close" onClick={onClose}><X /></IconButton>
        <span className="modal__kicker">RESETS IN {countdown}</span>
        <h2>DAILY MISSIONS</h2>
        <p className="modal__intro">Complete daily goals to earn bonus coins and XP every 24 hours.</p>
        <div className="mission-list">
          {progression.missions.items.map((m) => {
            const done = m.progress >= m.target;
            const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
            return (
              <article key={m.id} className={`mission-card ${m.claimed ? "mission-card--claimed" : done ? "mission-card--ready" : ""}`}>
                <div className="mission-card__icon"><Target size={22} /></div>
                <div className="mission-card__body">
                  <h3>{m.title}</h3>
                  <p>{m.description}</p>
                  <div className="progress-bar"><span style={{ width: `${pct}%` }} /></div>
                  <div className="mission-card__counts">
                    <span>{Math.floor(m.progress)} / {m.target}</span>
                    <strong>+{m.rewardCoins} Coins • +{m.rewardXp} XP</strong>
                  </div>
                </div>
                <div className="mission-card__action">
                  {m.claimed ? (
                    <span className="mission-status"><Check size={14} /> CLAIMED</span>
                  ) : done ? (
                    <button type="button" className="claim-btn" onClick={() => onClaimMission(m.id)}>CLAIM</button>
                  ) : (
                    <span className="mission-status mission-status--pending">{pct}%</span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export function StreakModal({ progression, onClaimStreak, onClose }) {
  const canClaim = canClaimTodayStreak(progression);
  const { currentDay, claimedDays } = progression.streak;
  return (
    <div className="overlay">
      <section className="modal modal--wide">
        <IconButton label="Close" className="modal__close" onClick={onClose}><X /></IconButton>
        <span className="modal__kicker"><Calendar size={14} /> 7-DAY CONSECUTIVE LOGIN</span>
        <h2>LOGIN STREAK</h2>
        <p className="modal__intro">Come back every day for bigger coin drops and unlock the Lava King skin on Day 7!</p>
        <div className="streak-grid">
          {STREAK_REWARDS.map((item) => {
            const claimed = claimedDays.includes(item.day);
            const active = item.day === currentDay && canClaim;
            return (
              <div key={item.day} className={`streak-day ${claimed ? "streak-day--claimed" : ""} ${active ? "streak-day--active" : ""} ${item.day === 7 ? "streak-day--grand" : ""}`}>
                <span>DAY {item.day}</span>
                {item.specialSkin ? <Crown size={22} /> : <Coins size={20} />}
                <strong>+{item.coins}</strong>
                {item.specialSkin && <em>LAVA KING</em>}
                {claimed && <div className="streak-day__done"><Check size={13} /></div>}
              </div>
            );
          })}
        </div>
        <button type="button" className="primary-button primary-button--small" disabled={!canClaim} onClick={onClaimStreak}>
          {canClaim ? <><Sparkles size={19} /> CLAIM DAY {currentDay} REWARD</> : "TODAY'S REWARD CLAIMED"}
        </button>
      </section>
    </div>
  );
}

export function LeaderboardScreen({ runs, currentPlayerName, onClose }) {
  const [tab, setTab] = useState("all_time");
  const ranked = getRankedLeaderboard(runs, tab);

  return (
    <div className="overlay">
      <section className="modal modal--wide">
        <IconButton label="Close" className="modal__close" onClick={onClose}><X /></IconButton>
        <span className="modal__kicker">LOCAL DEVICE RANKINGS</span>
        <h2>LEADERBOARD</h2>
        <div className="tab-row" role="tablist">
          <button type="button" role="tab" aria-selected={tab === "all_time"} className={`tab-btn ${tab === "all_time" ? "tab-btn--active" : ""}`} onClick={() => setTab("all_time")}>ALL-TIME</button>
          <button type="button" role="tab" aria-selected={tab === "weekly"} className={`tab-btn ${tab === "weekly" ? "tab-btn--active" : ""}`} onClick={() => setTab("weekly")}>WEEKLY</button>
        </div>

        {ranked.length === 0 ? (
          <div className="empty-board">
            <Trophy size={32} />
            <p>No recorded runs in this period yet. Play a round to claim #1!</p>
          </div>
        ) : (
          <div className="board-list">
            {ranked.map((entry, idx) => {
              const isMe = entry.playerName.trim().toLowerCase() === currentPlayerName.trim().toLowerCase();
              return (
                <div key={entry.id} className={`board-row ${isMe ? "board-row--me" : ""}`}>
                  <span className="board-row__rank">#{idx + 1}</span>
                  <CharacterAvatar character={entry.character} className="board-row__avatar" />
                  <div className="board-row__info">
                    <strong>{entry.playerName}</strong>
                    <span>{entry.height || 0}m • {entry.coins} coins • {entry.time.toFixed(1)}s</span>
                  </div>
                  <div className="board-row__score">{entry.score.toLocaleString()}</div>
                </div>
              );
            })}
          </div>
        )}
        <p className="board-note">Rankings reflect real runs recorded by players on this device.</p>
      </section>
    </div>
  );
}

export function ProfileScreen({ playerName, progression, onChangePlayer, onClose }) {
  const levelInfo = getLevelInfo(progression.xp);
  return (
    <div className="overlay">
      <section className="modal modal--wide">
        <IconButton label="Close" className="modal__close" onClick={onClose}><X /></IconButton>
        <span className="modal__kicker">PLAYER PROFILE</span>
        <div className="profile-header">
          <CharacterAvatar character={progression.selectedCharacter} className="profile-header__avatar" />
          <div className="profile-header__info">
            <h2>{playerName}</h2>
            <p className="profile-rank"><Zap size={15} /> LEVEL {levelInfo.level} • {levelInfo.rankTitle}</p>
            <div className="progress-bar progress-bar--xp"><span style={{ width: `${levelInfo.percent}%` }} /></div>
            <span className="profile-xp">{levelInfo.currentXp} / {levelInfo.neededXp} XP ({levelInfo.totalXp} Total)</span>
          </div>
        </div>
        <div className="profile-grid">
          <div><Coins size={18} /><span>TOTAL COINS</span><strong>{progression.walletCoins.toLocaleString()}</strong></div>
          <div><Trophy size={18} /><span>HIGH SCORE</span><strong>{progression.stats.bestScore.toLocaleString()}</strong></div>
          <div><Flame size={18} /><span>BEST HEIGHT</span><strong>{progression.stats.bestHeight}m</strong></div>
          <div><Clock3 size={18} /><span>TOTAL GAMES</span><strong>{progression.stats.totalGames}</strong></div>
          <div><User size={18} /><span>CHARACTERS</span><strong>{progression.unlockedCharacters.length} / {CHARACTERS.length}</strong></div>
          <div><Award size={18} /><span>ACHIEVEMENTS</span><strong>{progression.unlockedAchievements.length} / {ACHIEVEMENTS.length}</strong></div>
        </div>
        <button type="button" className="secondary-button" onClick={onChangePlayer}>SWITCH PLAYER NAME</button>
      </section>
    </div>
  );
}

export function HowToPlay({ onClose, onPlay }) {
  const instructions = [
    { icon: <ArrowLeft />, title: "RUN", text: "Use A / D or the arrow keys to move." },
    { icon: <ChevronUp />, title: "JUMP", text: "Press W, Up Arrow, or Space to leap." },
    { icon: <Zap />, title: "POWER-UPS", text: "Grab Shield, Magnet, Speed, 2x Jump, or +1 Life!" },
    { icon: <Sparkles />, title: "SECRETS", text: "Look for glowing translucent platforms off to the side." },
  ];
  return (
    <div className="overlay">
      <section className="modal how-modal">
        <IconButton label="Close" className="modal__close" onClick={onClose}><X /></IconButton>
        <span className="modal__kicker">SURVIVAL GUIDE</span>
        <h2>HOW TO PLAY</h2>
        <p className="modal__intro">Climb the 3D shaft fast, collect power-ups and coins, and stay above the surging lava.</p>
        <div className="instruction-grid">
          {instructions.map((item) => (
            <article className="instruction" key={item.title}>
              <div className="instruction__icon">{item.icon}</div>
              <div><h3>{item.title}</h3><p>{item.text}</p></div>
            </article>
          ))}
        </div>
        <div className="tip"><strong>PRO TIP</strong> Release jump early for a short hop, and claim Daily Missions for extra coins!</div>
        <button className="primary-button primary-button--small" onClick={onPlay}><Play fill="currentColor" /> LET’S GO</button>
      </section>
    </div>
  );
}
