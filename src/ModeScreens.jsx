import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Bot,
  Check,
  Copy,
  Flame,
  Gamepad2,
  Loader2,
  Play,
  Share2,
  ShieldAlert,
  Sparkles,
  Swords,
  User,
  Users,
  X,
} from "lucide-react";
import { CharacterAvatar, IconButton, Logo, MenuShell } from "./MenuScreens";
import { getSupabaseConfigStatus } from "./lib/supabase";
import {
  DIFFICULTIES,
  connectMultiplayerRoom,
  generateRoomCode,
  normalizeRoomCode,
} from "./multiplayer";

function BotIllustration() {
  return (
    <svg className="mode-card__art" viewBox="0 0 110 110" aria-hidden="true">
      <line x1="55" y1="12" x2="55" y2="24" stroke="#94a3b8" strokeWidth="5" strokeLinecap="round" />
      <circle cx="55" cy="10" r="6" fill="#fb923c" stroke="#341b3d" strokeWidth="3.5" />
      <rect x="28" y="24" width="54" height="36" rx="11" fill="#94a3b8" stroke="#341b3d" strokeWidth="4.5" />
      <rect x="36" y="34" width="38" height="15" rx="6" fill="#0f172a" />
      <circle cx="46" cy="41.5" r="4" fill="#22d3ee" />
      <circle cx="64" cy="41.5" r="4" fill="#22d3ee" />
      <rect x="24" y="63" width="62" height="34" rx="12" fill="#2563eb" stroke="#341b3d" strokeWidth="4.5" />
      <rect x="38" y="71" width="34" height="14" rx="6" fill="#38bdf8" />
      <circle cx="17" cy="76" r="7" fill="#64748b" stroke="#341b3d" strokeWidth="4" />
      <circle cx="93" cy="76" r="7" fill="#64748b" stroke="#341b3d" strokeWidth="4" />
    </svg>
  );
}

function FriendsIllustration() {
  return (
    <div className="mode-card__duo" aria-hidden="true">
      <CharacterAvatar character="boy" className="mode-card__duo-avatar" />
      <span className="mode-card__vs"><Swords size={16} /></span>
      <CharacterAvatar character="girl" className="mode-card__duo-avatar" />
    </div>
  );
}

export function ModeSelectScreen({
  playerName,
  character,
  difficulty,
  onSelectDifficulty,
  onChooseBot,
  onChooseFriends,
  onChooseSolo,
  onBack,
  soundOn,
  onToggleSound,
}) {
  return (
    <MenuShell
      soundOn={soundOn}
      onToggleSound={onToggleSound}
      topLeft={
        <button type="button" className="player-pill" onClick={onBack}>
          <ArrowLeft size={15} />
          <span>MAIN MENU</span>
        </button>
      }
    >
      <section className="menu__panel menu__panel--mode">
        <div className="menu__eyebrow"><Gamepad2 size={15} /> SELECT GAME MODE • {playerName}</div>
        <Logo compact character={character} />

        <div className="mode-grid">
          <article className="mode-card mode-card--bot">
            <BotIllustration />
            <h3>PLAY WITH BOT</h3>
            <p>Race side-by-side against an intelligent AI climber across hazards and rising lava.</p>
            <button type="button" className="primary-button primary-button--small" onClick={onChooseBot}>
              <Bot size={19} /> PLAY WITH BOT
            </button>
          </article>

          <article className="mode-card mode-card--friends">
            <FriendsIllustration />
            <h3>PLAY WITH FRIENDS</h3>
            <p>Create or join a live 6-character room code and compete online in real time.</p>
            <button type="button" className="primary-button primary-button--small" onClick={onChooseFriends}>
              <Users size={19} /> PLAY WITH FRIENDS
            </button>
          </article>
        </div>

        <div className="difficulty-section">
          <span className="difficulty-section__label"><Flame size={14} /> SELECT DIFFICULTY</span>
          <div className="difficulty-grid" role="radiogroup" aria-label="Select difficulty">
            {Object.values(DIFFICULTIES).map((diff) => {
              const active = difficulty === diff.id;
              return (
                <button
                  key={diff.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={`diff-card diff-card--${diff.id} ${active ? "diff-card--active" : ""}`}
                  onClick={() => onSelectDifficulty(diff.id)}
                >
                  <strong>{diff.label}</strong>
                  <span>{diff.description}</span>
                </button>
              );
            })}
          </div>
        </div>

        <button type="button" className="secondary-button mode-solo-btn" onClick={onChooseSolo}>
          <Play fill="currentColor" size={16} /> SOLO CLASSIC CLIMB
        </button>
      </section>
    </MenuShell>
  );
}

export function BotSetupModal({ initialName, difficulty, onStart, onClose }) {
  const [name, setName] = useState(initialName || "");
  const [error, setError] = useState("");
  const diffInfo = DIFFICULTIES[difficulty] || DIFFICULTIES.medium;

  const submit = (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Please enter your player name.");
      return;
    }
    onStart(trimmed);
  };

  return (
    <div className="overlay">
      <section className="modal pause-modal">
        <IconButton label="Close" className="modal__close" onClick={onClose}><X /></IconButton>
        <span className="modal__kicker"><Bot size={14} /> VS AI OPPONENT</span>
        <h2>READY TO RACE</h2>
        <p className="modal__intro">Difficulty: <strong>{diffInfo.label}</strong> — {diffInfo.description}</p>
        <form className="lobby-form" onSubmit={submit}>
          <label htmlFor="bot-player-name">YOUR PLAYER NAME</label>
          <div className="login-form__input-wrap">
            <User size={18} className="login-form__icon" />
            <input
              id="bot-player-name"
              type="text"
              maxLength={18}
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError("");
              }}
              placeholder="Enter your name..."
            />
          </div>
          {error && <p className="login-form__error">{error}</p>}
          <button type="submit" className="primary-button primary-button--small">
            <Play fill="currentColor" size={18} /> START VS BOT
          </button>
        </form>
      </section>
    </div>
  );
}

export function FriendsLobbyScreen({
  initialName,
  character,
  difficulty,
  onMatchReady,
  onBack,
  soundOn,
  onToggleSound,
}) {
  const [tab, setTab] = useState("create");
  const [playerName, setPlayerName] = useState(initialName || "");
  const [roomCode, setRoomCode] = useState(() => generateRoomCode());
  const [joinCode, setJoinCode] = useState("");
  const [waiting, setWaiting] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [players, setPlayers] = useState([]);
  const [copied, setCopied] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [error, setError] = useState("");
  const sessionRef = useRef(null);
  const configStatus = getSupabaseConfigStatus();
  const supabaseReady = configStatus.configured;

  useEffect(() => {
    return () => {
      if (sessionRef.current && !sessionRef.current._handedOff) {
        sessionRef.current.leave();
      }
    };
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setStatusMsg(`Room code: ${roomCode}`);
    }
  };

  const handleShare = async () => {
    const shareText = `Join my THE FLOOR IS LAVA 3D match! Room code: ${roomCode}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "THE FLOOR IS LAVA — Join Room", text: shareText });
        return;
      } catch {
        // user cancelled or unavailable, fall back to copy
      }
    }
    await handleCopy();
  };

  const startCreateRoom = async (e) => {
    e.preventDefault();
    const trimmed = playerName.trim();
    if (!trimmed) {
      setError("Please enter your name first.");
      return;
    }
    setError("");
    setStatusMsg("");
    setConnecting(true);

    if (sessionRef.current) {
      await sessionRef.current.leave();
      sessionRef.current = null;
    }

    const session = await connectMultiplayerRoom({
      mode: "create",
      roomCode,
      playerName: trimmed,
      character,
      difficulty,
      onPlayersChange(list) {
        setPlayers(list);
      },
      onMatchStart(payload, activeSession) {
        const s = activeSession || sessionRef.current;
        if (s) s._handedOff = true;
        onMatchReady({
          session: s,
          role: "host",
          localName: trimmed,
          matchPayload: payload,
        });
      },
      onError(msg) {
        setConnecting(false);
        setWaiting(false);
        setError(msg);
      },
    });

    setConnecting(false);
    if (session) {
      sessionRef.current = session;
      setWaiting(true);
    }
  };

  const startJoinRoom = async (e) => {
    e.preventDefault();
    const trimmed = playerName.trim();
    const code = normalizeRoomCode(joinCode);
    if (!trimmed) {
      setError("Please enter your name first.");
      return;
    }
    if (code.length !== 6) {
      setError("Please enter the 6-character room code from your friend.");
      return;
    }
    setError("");
    setStatusMsg("");
    setConnecting(true);

    if (sessionRef.current) {
      await sessionRef.current.leave();
      sessionRef.current = null;
    }

    const session = await connectMultiplayerRoom({
      mode: "join",
      roomCode: code,
      playerName: trimmed,
      character,
      difficulty,
      onPlayersChange(list) {
        setPlayers(list);
      },
      onMatchStart(payload, activeSession) {
        const s = activeSession || sessionRef.current;
        if (s) s._handedOff = true;
        onMatchReady({
          session: s,
          role: "guest",
          localName: trimmed,
          matchPayload: payload,
        });
      },
      onOpponentLeft() {
        setWaiting(false);
        setError("Host closed the room before the match started.");
      },
      onError(msg) {
        setConnecting(false);
        setWaiting(false);
        setError(msg);
      },
    });

    setConnecting(false);
    if (session) {
      sessionRef.current = session;
      setWaiting(true);
    }
  };

  const cancelWaiting = async () => {
    if (sessionRef.current) {
      await sessionRef.current.leave();
      sessionRef.current = null;
    }
    setWaiting(false);
    setPlayers([]);
  };

  return (
    <MenuShell
      soundOn={soundOn}
      onToggleSound={onToggleSound}
      topLeft={
        <button
          type="button"
          className="player-pill"
          onClick={async () => {
            await cancelWaiting();
            onBack();
          }}
        >
          <ArrowLeft size={15} />
          <span>BACK</span>
        </button>
      }
    >
      <section className="menu__panel menu__panel--lobby">
        <div className="menu__eyebrow"><Users size={15} /> ONLINE MULTIPLAYER • {DIFFICULTIES[difficulty].label}</div>
        <Logo compact character={character} />

        {!supabaseReady && (
          <div className="setup-alert" role="status">
            <ShieldAlert size={18} />
            <div>
              <strong>Online Backend Configuration Required</strong>
              <p>
                Missing{" "}
                {configStatus.missingUrl && <code>VITE_SUPABASE_URL</code>}
                {configStatus.missingUrl && configStatus.missingKey && " and "}
                {configStatus.missingKey && <code>VITE_SUPABASE_ANON_KEY</code>}.
                {" "}For local play, add them to <code>.env</code> and restart <code>npm run dev</code>. On Vercel, add them in <strong>Settings → Environment Variables</strong> (Production, Preview, Development) and <strong>Redeploy</strong>.
              </p>
            </div>
          </div>
        )}

        <div className="lobby-card">
          <div className="tab-row" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "create"}
              className={`tab-btn ${tab === "create" ? "tab-btn--active" : ""}`}
              onClick={() => {
                cancelWaiting();
                setError("");
                setTab("create");
              }}
            >
              CREATE ROOM
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "join"}
              className={`tab-btn ${tab === "join" ? "tab-btn--active" : ""}`}
              onClick={() => {
                cancelWaiting();
                setError("");
                setTab("join");
              }}
            >
              JOIN ROOM
            </button>
          </div>

          {!waiting ? (
            <form className="lobby-form" onSubmit={tab === "create" ? startCreateRoom : startJoinRoom}>
              <label htmlFor="friends-name">YOUR NAME</label>
              <div className="login-form__input-wrap">
                <User size={18} className="login-form__icon" />
                <input
                  id="friends-name"
                  type="text"
                  maxLength={18}
                  value={playerName}
                  onChange={(e) => {
                    setPlayerName(e.target.value);
                    if (error) setError("");
                  }}
                  placeholder="Enter your name..."
                />
              </div>

              {tab === "create" ? (
                <div className="room-code-box">
                  <span>YOUR ROOM CODE</span>
                  <strong>{roomCode}</strong>
                  <div className="room-code-actions">
                    <button type="button" className="shop-btn shop-btn--select" onClick={handleCopy}>
                      {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "COPIED!" : "COPY CODE"}
                    </button>
                    <button type="button" className="shop-btn shop-btn--select" onClick={handleShare}>
                      <Share2 size={14} /> SHARE CODE
                    </button>
                    <button
                      type="button"
                      className="shop-btn shop-btn--select"
                      onClick={() => setRoomCode(generateRoomCode())}
                    >
                      <Sparkles size={14} /> NEW
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <label htmlFor="join-room-code">ENTER 6-CHARACTER ROOM CODE</label>
                  <div className="login-form__input-wrap">
                    <Users size={18} className="login-form__icon" />
                    <input
                      id="join-room-code"
                      type="text"
                      maxLength={6}
                      value={joinCode}
                      onChange={(e) => {
                        setJoinCode(normalizeRoomCode(e.target.value));
                        if (error) setError("");
                      }}
                      placeholder="e.g. LAVA72"
                      className="code-input"
                    />
                  </div>
                </>
              )}

              {error && <p className="login-form__error" role="alert">{error}</p>}
              {statusMsg && <p className="lobby-status">{statusMsg}</p>}

              <button type="submit" className="primary-button primary-button--small" disabled={connecting}>
                {connecting ? (
                  <>
                    <Loader2 size={18} className="spin" /> CONNECTING...
                  </>
                ) : tab === "create" ? (
                  <>
                    <Play fill="currentColor" size={18} /> OPEN ROOM & WAIT
                  </>
                ) : (
                  <>
                    <Users size={18} /> JOIN ROOM
                  </>
                )}
              </button>
            </form>
          ) : (
            <div className="waiting-box">
              <div className="room-code-box">
                <span>ROOM CODE</span>
                <strong>{tab === "create" ? roomCode : normalizeRoomCode(joinCode)}</strong>
                <div className="room-code-actions">
                  <button type="button" className="shop-btn shop-btn--select" onClick={handleCopy}>
                    {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "COPIED!" : "COPY CODE"}
                  </button>
                  <button type="button" className="shop-btn shop-btn--select" onClick={handleShare}>
                    <Share2 size={14} /> SHARE CODE
                  </button>
                </div>
              </div>
              <div className="waiting-pulse">
                <Loader2 size={20} className="spin" />
                <span>{tab === "create" ? "Waiting for your friend to join..." : "Connected! Starting match..."}</span>
              </div>
              <div className="waiting-players">
                {players.map((p) => (
                  <div key={p.clientId} className="waiting-player-pill">
                    <CharacterAvatar character={p.character} className="board-row__avatar" />
                    <span>{p.name}</span>
                    <em>{p.role === "host" ? "HOST" : "FRIEND"}</em>
                  </div>
                ))}
              </div>
              <button type="button" className="text-button" onClick={cancelWaiting}>CANCEL ROOM</button>
            </div>
          )}
        </div>
      </section>
    </MenuShell>
  );
}
