import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChevronUp,
  Clock3,
  Coins,
  Crown,
  Gamepad2,
  HelpCircle,
  Home,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

const WIDTH = 960;
const HEIGHT = 540;
const GRAVITY = 1900;
const PLATFORM_MOVE_RANGE = 32;
const MAX_PLATFORM_CENTER_SHIFT = 145;
const HIGH_SCORE_KEY = "floor-is-lava-high-score";

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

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
        coin: [720, 1080, 0.14, "sine"],
        lose: [240, 65, 0.5, "sawtooth"],
        click: [420, 520, 0.07, "sine"],
      }[type] || [300, 400, 0.1, "sine"];
      oscillator.type = setup[3];
      oscillator.frequency.setValueAtTime(setup[0], now);
      oscillator.frequency.exponentialRampToValueAtTime(setup[1], now + setup[2]);
      gain.gain.setValueAtTime(0.055, now);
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

function drawRoundRect(ctx, x, y, w, h, radius) {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function seededNoise(n) {
  const value = Math.sin(n * 127.1) * 43758.5453;
  return value - Math.floor(value);
}

function makePlatform(id, x, y, w, moving = false, spikes = false) {
  return {
    id,
    x,
    baseX: x,
    y,
    w,
    h: 22,
    moving,
    spikes,
    phase: seededNoise(id) * Math.PI * 2,
  };
}

function makeReachablePlatform(previous, id, y) {
  const width = 135 + seededNoise(id * 3) * 95;
  const previousCenter = previous.baseX + previous.w / 2;
  const centerShift = (seededNoise(id * 5) * 2 - 1) * MAX_PLATFORM_CENTER_SHIFT;
  const center = clamp(previousCenter + centerShift, 55 + width / 2, WIDTH - 55 - width / 2);
  return makePlatform(
    id,
    center - width / 2,
    y,
    width,
    id > 5 && id % 5 === 0,
    id > 7 && id % 8 === 0,
  );
}

function createWorld() {
  const platforms = [makePlatform(0, 300, 470, 350)];
  let y = 390;
  let id = 1;
  while (y > -1800) {
    const previous = platforms[platforms.length - 1];
    platforms.push(makeReachablePlatform(previous, id, y));
    y -= 78 + seededNoise(id * 7) * 28;
    id += 1;
  }
  return {
    platforms,
    nextId: id,
    nextY: y,
    coins: platforms.slice(1).filter((platform) => !platform.spikes && !platform.moving).map((platform) => ({
      id: platform.id,
      x: platform.x + platform.w / 2,
      y: platform.y - 34,
      collected: false,
    })),
  };
}

function drawBackground(ctx, time, cameraY) {
  const gradient = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  gradient.addColorStop(0, "#100c27");
  gradient.addColorStop(0.62, "#2a1530");
  gradient.addColorStop(1, "#4b1d28");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Distant volcanic ridges
  ctx.fillStyle = "#21142d";
  ctx.beginPath();
  ctx.moveTo(0, 390);
  for (let x = 0; x <= WIDTH; x += 80) {
    const peak = 260 + seededNoise(x + 2) * 100;
    ctx.lineTo(x, peak);
  }
  ctx.lineTo(WIDTH, HEIGHT);
  ctx.lineTo(0, HEIGHT);
  ctx.fill();

  ctx.fillStyle = "rgba(120, 50, 66, .16)";
  for (let i = 0; i < 8; i += 1) {
    const x = seededNoise(i * 42) * WIDTH;
    const drift = Math.sin(time * 0.00025 + i) * 24;
    ctx.beginPath();
    ctx.ellipse(x + drift, 80 + (i % 3) * 115, 55 + i * 5, 22 + i * 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glowing cracks
  ctx.lineCap = "round";
  for (let i = 0; i < 7; i += 1) {
    const x = 30 + i * 157;
    const offset = ((-cameraY * 0.1) % 160);
    ctx.strokeStyle = "rgba(255, 83, 40, .12)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, 150 + offset);
    ctx.lineTo(x + 14, 190 + offset);
    ctx.lineTo(x - 4, 225 + offset);
    ctx.stroke();
  }
}

function drawPlatform(ctx, platform, screenY) {
  const { x, w, h, spikes } = platform;
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, .45)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 8;
  const body = ctx.createLinearGradient(0, screenY, 0, screenY + h + 20);
  body.addColorStop(0, "#7a577d");
  body.addColorStop(0.14, "#49344f");
  body.addColorStop(1, "#241a31");
  ctx.fillStyle = body;
  drawRoundRect(ctx, x, screenY, w, h + 16, 8);
  ctx.fill();
  ctx.shadowColor = "transparent";

  ctx.fillStyle = "#b88cba";
  drawRoundRect(ctx, x - 2, screenY - 4, w + 4, 12, 6);
  ctx.fill();
  ctx.fillStyle = "#e6b865";
  drawRoundRect(ctx, x + 9, screenY - 2, w - 18, 4, 2);
  ctx.fill();

  ctx.fillStyle = "rgba(255, 122, 72, .24)";
  for (let i = 0; i < w - 30; i += 38) {
    ctx.beginPath();
    ctx.arc(x + 20 + i, screenY + 20 + (i % 3) * 4, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  if (platform.moving) {
    ctx.fillStyle = "#56d6db";
    ctx.fillRect(x + w / 2 - 22, screenY + 14, 44, 3);
  }
  if (spikes) {
    for (let i = 0; i < 3; i += 1) {
      const spikeX = x + w / 2 - 27 + i * 18;
      ctx.fillStyle = "#d7c8db";
      ctx.beginPath();
      ctx.moveTo(spikeX, screenY - 4);
      ctx.lineTo(spikeX + 9, screenY - 22);
      ctx.lineTo(spikeX + 18, screenY - 4);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawCoin(ctx, coin, screenY, time) {
  const squash = 0.3 + Math.abs(Math.sin(time * 0.004 + coin.id)) * 0.7;
  ctx.save();
  ctx.translate(coin.x, screenY);
  ctx.scale(squash, 1);
  ctx.shadowColor = "#ffca3a";
  ctx.shadowBlur = 18;
  ctx.fillStyle = "#ffcc3d";
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#fff09a";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "#df831d";
  ctx.fillRect(-2, -7, 4, 14);
  ctx.restore();
}

function drawPlayer(ctx, player, screenY, time) {
  const running = Math.abs(player.vx) > 30 && player.grounded;
  const stride = running ? Math.sin(time * 0.018) * 8 : 0;
  const bob = running ? Math.abs(Math.sin(time * 0.018)) * 2 : 0;
  const facing = player.facing;
  ctx.save();
  ctx.translate(player.x + player.w / 2, screenY + player.h / 2 + bob);
  ctx.scale(facing, 1);

  // Shadowed limbs
  ctx.strokeStyle = "#382033";
  ctx.lineWidth = 9;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-8, 18);
  ctx.lineTo(-10 + stride, 31);
  ctx.moveTo(8, 18);
  ctx.lineTo(10 - stride, 31);
  ctx.stroke();

  ctx.fillStyle = "#6c38b1";
  drawRoundRect(ctx, -19, -13, 38, 40, 14);
  ctx.fill();
  ctx.fillStyle = "#8f58df";
  drawRoundRect(ctx, -15, -10, 30, 14, 7);
  ctx.fill();

  // Head and hair
  ctx.fillStyle = "#ffc184";
  ctx.beginPath();
  ctx.arc(0, -22, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#47294d";
  ctx.beginPath();
  ctx.arc(-3, -28, 17, Math.PI, Math.PI * 2);
  ctx.lineTo(15, -20);
  ctx.lineTo(8, -35);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(7, -22, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#291c35";
  ctx.beginPath();
  ctx.arc(9, -22, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#8b3b53";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(8, -14, 5, 0.2, 1.7);
  ctx.stroke();

  // Arms
  ctx.strokeStyle = "#ffc184";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-14, -2);
  ctx.lineTo(-21, 9 + stride * 0.45);
  ctx.moveTo(14, -2);
  ctx.lineTo(22, 8 - stride * 0.45);
  ctx.stroke();

  ctx.restore();
}

function drawLava(ctx, screenY, time) {
  const y = Math.max(-50, screenY);
  const glow = ctx.createLinearGradient(0, y - 50, 0, y + 140);
  glow.addColorStop(0, "rgba(255, 74, 30, 0)");
  glow.addColorStop(0.4, "rgba(255, 74, 30, .35)");
  glow.addColorStop(1, "rgba(255, 74, 30, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, y - 55, WIDTH, 180);

  ctx.beginPath();
  ctx.moveTo(0, y);
  for (let x = 0; x <= WIDTH; x += 16) {
    const wave = Math.sin(x * 0.025 + time * 0.005) * 8 + Math.sin(x * 0.011 - time * 0.003) * 5;
    ctx.lineTo(x, y + wave);
  }
  ctx.lineTo(WIDTH, HEIGHT + 20);
  ctx.lineTo(0, HEIGHT + 20);
  ctx.closePath();
  const lava = ctx.createLinearGradient(0, y, 0, HEIGHT);
  lava.addColorStop(0, "#fff17a");
  lava.addColorStop(0.08, "#ff8b24");
  lava.addColorStop(0.46, "#f13d24");
  lava.addColorStop(1, "#851a2d");
  ctx.fillStyle = lava;
  ctx.shadowColor = "#ff5624";
  ctx.shadowBlur = 25;
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.fillStyle = "rgba(255, 225, 80, .55)";
  for (let i = 0; i < 14; i += 1) {
    const x = (seededNoise(i * 22) * WIDTH + time * (0.02 + (i % 3) * 0.006)) % WIDTH;
    const py = y + 28 + seededNoise(i * 9) * 130;
    ctx.beginPath();
    ctx.ellipse(x, py, 12 + (i % 4) * 5, 4, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawParticles(ctx, particles, cameraY) {
  particles.forEach((particle) => {
    const alpha = clamp(particle.life / particle.maxLife, 0, 1);
    ctx.fillStyle = particle.color.replace("ALPHA", alpha.toFixed(2));
    ctx.beginPath();
    ctx.arc(particle.x, particle.y - cameraY, particle.size * alpha, 0, Math.PI * 2);
    ctx.fill();
  });
}

function CanvasGame({ paused, sound, onStats, onGameOver, controlsRef }) {
  const canvasRef = useRef(null);
  const pausedRef = useRef(paused);
  const callbacks = useRef({ onStats, onGameOver, sound });
  const keys = useRef({ left: false, right: false, jump: false, jumpPressed: false });

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    callbacks.current = { onStats, onGameOver, sound };
  }, [onStats, onGameOver, sound]);

  useEffect(() => {
    controlsRef.current = {
      press(action) {
        if (action === "jump" && !keys.current.jump) keys.current.jumpPressed = true;
        keys.current[action] = true;
      },
      release(action) {
        keys.current[action] = false;
      },
    };
    return () => {
      controlsRef.current = null;
    };
  }, [controlsRef]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas.getContext("2d");
    let frame;
    let previous = performance.now();
    let statClock = 0;
    let gameEnded = false;
    const world = createWorld();
    const player = {
      x: 450,
      y: 410,
      w: 38,
      h: 54,
      vx: 0,
      vy: 0,
      grounded: true,
      coyote: 0.1,
      facing: 1,
    };
    const state = {
      elapsed: 0,
      coins: 0,
      score: 0,
      cameraY: 0,
      lavaY: 570,
      maxHeight: 0,
      particles: [],
    };

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      context.setTransform((rect.width / WIDTH) * dpr, 0, 0, (rect.height / HEIGHT) * dpr, 0, 0);
    }

    function setKey(event, down) {
      const code = event.code;
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "Space", "KeyA", "KeyD", "KeyW"].includes(code)) {
        event.preventDefault();
      }
      if (code === "ArrowLeft" || code === "KeyA") keys.current.left = down;
      if (code === "ArrowRight" || code === "KeyD") keys.current.right = down;
      if (code === "ArrowUp" || code === "KeyW" || code === "Space") {
        if (down && !keys.current.jump) keys.current.jumpPressed = true;
        keys.current.jump = down;
      }
    }

    function emit(x, y, color, count = 6) {
      for (let i = 0; i < count; i += 1) {
        state.particles.push({
          x,
          y,
          vx: (Math.random() - 0.5) * 130,
          vy: -50 - Math.random() * 110,
          life: 0.35 + Math.random() * 0.25,
          maxLife: 0.6,
          size: 3 + Math.random() * 4,
          color,
        });
      }
    }

    function update(dt) {
      state.elapsed += dt;
      const difficulty = Math.min(1.9, 1 + state.elapsed / 65);
      const input = keys.current;
      const direction = Number(input.right) - Number(input.left);
      const acceleration = player.grounded ? 1900 : 1150;
      player.vx += direction * acceleration * dt;
      if (!direction) player.vx *= Math.pow(player.grounded ? 0.0004 : 0.08, dt);
      player.vx = clamp(player.vx, -330, 330);
      if (direction) player.facing = direction;

      player.coyote = player.grounded ? 0.1 : Math.max(0, player.coyote - dt);
      if (input.jumpPressed && player.coyote > 0) {
        player.vy = -670;
        player.grounded = false;
        player.coyote = 0;
        callbacks.current.sound("jump");
        emit(player.x + player.w / 2, player.y + player.h, "rgba(227,190,139,ALPHA)", 7);
      }
      input.jumpPressed = false;
      if (!input.jump && player.vy < -250) player.vy += GRAVITY * 1.45 * dt;

      const oldBottom = player.y + player.h;
      player.vy += GRAVITY * dt;
      player.x += player.vx * dt;
      player.y += player.vy * dt;
      player.x = clamp(player.x, 4, WIDTH - player.w - 4);
      player.grounded = false;

      world.platforms.forEach((platform) => {
        if (platform.moving) platform.x = platform.baseX + Math.sin(state.elapsed * 1.35 + platform.phase) * PLATFORM_MOVE_RANGE;
        const hitX = player.x + player.w - 7 > platform.x && player.x + 7 < platform.x + platform.w;
        if (player.vy >= 0 && hitX && oldBottom <= platform.y + 8 && player.y + player.h >= platform.y) {
          if (platform.spikes) {
            const sx = platform.x + platform.w / 2 - 28;
            if (player.x + player.w > sx && player.x < sx + 56) {
              gameEnded = true;
              callbacks.current.sound("lose");
              callbacks.current.onGameOver({ score: state.score, coins: state.coins, time: state.elapsed });
              return;
            }
          }
          player.y = platform.y - player.h;
          player.vy = 0;
          player.grounded = true;
          if (platform.moving) player.x += Math.cos(state.elapsed * 1.35 + platform.phase) * PLATFORM_MOVE_RANGE * 1.35 * dt;
        }
      });

      world.coins.forEach((coin) => {
        if (coin.collected) return;
        const dx = player.x + player.w / 2 - coin.x;
        const dy = player.y + player.h / 2 - coin.y;
        if (dx * dx + dy * dy < 34 * 34) {
          coin.collected = true;
          state.coins += 1;
          callbacks.current.sound("coin");
          emit(coin.x, coin.y, "rgba(255,210,55,ALPHA)", 12);
        }
      });

      const targetCamera = Math.min(0, player.y - 290);
      state.cameraY += (targetCamera - state.cameraY) * Math.min(1, dt * 4.5);
      state.maxHeight = Math.max(state.maxHeight, -player.y + 410);
      state.lavaY -= (17 + state.elapsed * 0.24) * difficulty * dt;

      while (world.nextY > state.cameraY - 850) {
        const id = world.nextId++;
        const previous = world.platforms[world.platforms.length - 1];
        const platform = makeReachablePlatform(previous, id, world.nextY);
        world.platforms.push(platform);
        if (!platform.spikes && !platform.moving) {
          world.coins.push({
            id,
            x: platform.x + platform.w / 2,
            y: world.nextY - 34,
            collected: false,
          });
        }
        world.nextY -= 78 + seededNoise(id * 7) * 28;
      }

      state.particles.forEach((p) => {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 260 * dt;
        p.life -= dt;
      });
      state.particles = state.particles.filter((p) => p.life > 0);
      if (Math.random() < dt * 12) {
        state.particles.push({
          x: Math.random() * WIDTH,
          y: state.lavaY + 5,
          vx: (Math.random() - 0.5) * 35,
          vy: -40 - Math.random() * 100,
          life: 0.6 + Math.random() * 0.7,
          maxLife: 1.3,
          size: 2 + Math.random() * 4,
          color: "rgba(255,154,54,ALPHA)",
        });
      }

      state.score = Math.max(0, Math.floor(state.elapsed * 10 + state.coins * 100 + state.maxHeight * 0.18));
      if (!gameEnded && (player.y + player.h - 5 >= state.lavaY || player.y - state.cameraY > HEIGHT + 80)) {
        gameEnded = true;
        callbacks.current.sound("lose");
        callbacks.current.onGameOver({ score: state.score, coins: state.coins, time: state.elapsed });
      }
    }

    function draw(time) {
      context.clearRect(0, 0, WIDTH, HEIGHT);
      drawBackground(context, time, state.cameraY);
      world.platforms.forEach((platform) => {
        const screenY = platform.y - state.cameraY;
        if (screenY > -60 && screenY < HEIGHT + 50) drawPlatform(context, platform, screenY);
      });
      world.coins.forEach((coin) => {
        const screenY = coin.y - state.cameraY;
        if (!coin.collected && screenY > -40 && screenY < HEIGHT + 40) drawCoin(context, coin, screenY, time);
      });
      drawParticles(context, state.particles, state.cameraY);
      drawPlayer(context, player, player.y - state.cameraY, time);
      drawLava(context, state.lavaY - state.cameraY, time);

      const danger = clamp(1 - (state.lavaY - (player.y + player.h)) / 180, 0, 1);
      if (danger > 0) {
        const pulse = (0.06 + Math.sin(time * 0.009) * 0.025) * danger;
        const dangerGradient = context.createRadialGradient(WIDTH / 2, HEIGHT / 2, 150, WIDTH / 2, HEIGHT / 2, 560);
        dangerGradient.addColorStop(0, "rgba(255,40,20,0)");
        dangerGradient.addColorStop(1, `rgba(255,40,20,${pulse})`);
        context.fillStyle = dangerGradient;
        context.fillRect(0, 0, WIDTH, HEIGHT);
      }
    }

    function loop(now) {
      const dt = Math.min(0.032, (now - previous) / 1000);
      previous = now;
      if (!pausedRef.current && !gameEnded) {
        update(dt);
        statClock += dt;
        if (statClock > 0.12) {
          statClock = 0;
          callbacks.current.onStats({ score: state.score, coins: state.coins, time: state.elapsed });
        }
      }
      draw(now);
      frame = requestAnimationFrame(loop);
    }

    const handleKeyDown = (event) => setKey(event, true);
    const handleKeyUp = (event) => setKey(event, false);

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, []);

  return <canvas ref={canvasRef} className="game-canvas" aria-label="The Floor Is Lava game area" />;
}

function Logo({ compact = false }) {
  return (
    <div className={`logo ${compact ? "logo--compact" : ""}`}>
      <span className="logo__small">THE FLOOR IS</span>
      <span className="logo__big">LAVA</span>
      {!compact && (
        <svg
          className="logo__jumper"
          viewBox="0 0 120 150"
          role="img"
          aria-label="Cartoon adventurer jumping through the lava title"
        >
          <g className="logo__jumper-shadow" fill="none" stroke="#341b3d" strokeLinecap="round" strokeLinejoin="round">
            <path d="M52 74 27 54 13 31" strokeWidth="15" />
            <path d="m72 76 22-21 12-24" strokeWidth="15" />
            <path d="m54 109-24 19-17 8" strokeWidth="18" />
            <path d="m72 108 19 22 17 8" strokeWidth="18" />
          </g>
          <g className="logo__jumper-body">
            <path d="M51 72 28 53 14 31" fill="none" stroke="#ffc18b" strokeLinecap="round" strokeLinejoin="round" strokeWidth="9" />
            <path d="m72 74 21-20 12-23" fill="none" stroke="#ffc18b" strokeLinecap="round" strokeLinejoin="round" strokeWidth="9" />
            <circle cx="13" cy="26" r="7" fill="#ffc18b" stroke="#341b3d" strokeWidth="5" />
            <circle cx="107" cy="25" r="7" fill="#ffc18b" stroke="#341b3d" strokeWidth="5" />
            <path d="M44 65c6-8 28-8 36 0l1 35c-2 14-36 15-39 1Z" fill="#7440bd" stroke="#341b3d" strokeLinejoin="round" strokeWidth="6" />
            <path d="M48 69c7-5 21-6 28 0l-2 12H49Z" fill="#a86af2" />
            <path d="m53 104-24 22-17 8" fill="none" stroke="#ffc18b" strokeLinecap="round" strokeLinejoin="round" strokeWidth="11" />
            <path d="m71 104 20 25 18 8" fill="none" stroke="#ffc18b" strokeLinecap="round" strokeLinejoin="round" strokeWidth="11" />
            <path d="m23 124-13 6c-7 4-6 12 2 13l22-8Z" fill="#ffcf46" stroke="#341b3d" strokeLinejoin="round" strokeWidth="5" />
            <path d="m94 126 16 6c8 3 8 11 0 13l-22-8Z" fill="#ffcf46" stroke="#341b3d" strokeLinejoin="round" strokeWidth="5" />
            <circle cx="62" cy="48" r="23" fill="#ffc18b" stroke="#341b3d" strokeWidth="6" />
            <path d="M39 47c0-18 10-29 25-28 15 1 22 10 23 24-8-2-13-8-16-14-7 9-18 14-32 18Z" fill="#4b2852" stroke="#341b3d" strokeLinejoin="round" strokeWidth="5" />
            <ellipse cx="54" cy="49" rx="3" ry="4" fill="#341b3d" />
            <ellipse cx="70" cy="49" rx="3" ry="4" fill="#341b3d" />
            <path d="M54 59c5 5 12 5 17-1" fill="none" stroke="#8f3a50" strokeLinecap="round" strokeWidth="3" />
          </g>
          <path className="logo__break" d="m33 116 9-8 5 8 10-10 8 11 10-9 10 9" fill="none" stroke="#fff0ae" strokeLinecap="round" strokeLinejoin="round" strokeWidth="5" />
        </svg>
      )}
      <span className="logo__glow" aria-hidden="true" />
    </div>
  );
}

function IconButton({ label, children, className = "", ...props }) {
  return (
    <button className={`icon-button ${className}`} aria-label={label} title={label} {...props}>
      {children}
    </button>
  );
}

function MainMenu({ bestScore, soundOn, onToggleSound, onPlay, onHow }) {
  return (
    <main className="menu screen">
      <div className="ambient ambient--one" />
      <div className="ambient ambient--two" />
      <section className="menu__panel">
        <div className="menu__eyebrow"><Gamepad2 size={16} /> ARCADE ESCAPE</div>
        <Logo />
        <p className="menu__tagline">Climb fast. Grab gold. Don’t look down.</p>
        <button className="primary-button" onClick={onPlay}>
          <Play fill="currentColor" size={22} /> PLAY NOW
        </button>
        <button className="secondary-button" onClick={onHow}>
          <HelpCircle size={19} /> HOW TO PLAY
        </button>
        <div className="best-card">
          <div className="best-card__icon"><Trophy size={22} /></div>
          <div><span>HIGH SCORE</span><strong>{bestScore.toLocaleString()}</strong></div>
        </div>
      </section>
      <IconButton label={soundOn ? "Turn sound off" : "Turn sound on"} className="menu__sound" onClick={onToggleSound}>
        {soundOn ? <Volume2 /> : <VolumeX />}
      </IconButton>
      <div className="menu-lava" aria-hidden="true">
        <div className="menu-lava__wave" />
        <div className="menu-lava__wave menu-lava__wave--two" />
      </div>
    </main>
  );
}

function HowToPlay({ onClose, onPlay }) {
  const instructions = [
    { icon: <ArrowLeft />, title: "RUN", text: "Use A / D or the arrow keys to move." },
    { icon: <ChevronUp />, title: "JUMP", text: "Press W, Up Arrow, or Space to leap." },
    { icon: <Coins />, title: "COLLECT", text: "Grab coins for 100 bonus points each." },
    { icon: <Clock3 />, title: "SURVIVE", text: "Keep climbing as the lava gets faster." },
  ];
  return (
    <div className="overlay">
      <section className="modal how-modal">
        <IconButton label="Close" className="modal__close" onClick={onClose}><X /></IconButton>
        <span className="modal__kicker">SURVIVAL GUIDE</span>
        <h2>HOW TO PLAY</h2>
        <p className="modal__intro">Stay above the rising lava and avoid spikes. Every second counts.</p>
        <div className="instruction-grid">
          {instructions.map((item) => (
            <article className="instruction" key={item.title}>
              <div className="instruction__icon">{item.icon}</div>
              <div><h3>{item.title}</h3><p>{item.text}</p></div>
            </article>
          ))}
        </div>
        <div className="tip"><strong>PRO TIP</strong> You can release jump early for a shorter hop.</div>
        <button className="primary-button primary-button--small" onClick={onPlay}><Play fill="currentColor" /> LET’S GO</button>
      </section>
    </div>
  );
}

function Hud({ stats, bestScore, soundOn, onPause, onToggleSound }) {
  return (
    <header className="hud">
      <div className="hud__group">
        <div className="hud-stat hud-stat--score"><span>SCORE</span><strong>{stats.score.toLocaleString()}</strong></div>
        <div className="hud-stat"><Coins size={18} /><span className="hide-mobile">COINS</span><strong>{stats.coins}</strong></div>
        <div className="hud-stat"><Clock3 size={18} /><span className="hide-mobile">TIME</span><strong>{stats.time.toFixed(1)}s</strong></div>
      </div>
      <div className="hud__group hud__group--right">
        <div className="hud-stat hud-stat--best"><Crown size={17} /><span className="hide-mobile">BEST</span><strong>{bestScore.toLocaleString()}</strong></div>
        <IconButton label="Toggle sound" onClick={onToggleSound}>{soundOn ? <Volume2 /> : <VolumeX />}</IconButton>
        <IconButton label="Pause game" onClick={onPause}><Pause fill="currentColor" /></IconButton>
      </div>
    </header>
  );
}

function PauseMenu({ onResume, onRestart, onMenu }) {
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

function GameOver({ result, bestScore, isNewBest, onRestart, onMenu }) {
  return (
    <div className="overlay overlay--dark">
      <section className="modal gameover-modal">
        <span className="modal__kicker">{isNewBest ? "NEW HIGH SCORE" : "THE LAVA GOT YOU"}</span>
        <h2>GAME OVER</h2>
        <div className="result-score">
          <span>FINAL SCORE</span>
          <strong>{result.score.toLocaleString()}</strong>
        </div>
        <div className="result-row">
          <div><Coins /><span>COINS</span><strong>{result.coins}</strong></div>
          <div><Clock3 /><span>TIME</span><strong>{result.time.toFixed(1)}s</strong></div>
          <div><Trophy /><span>BEST</span><strong>{bestScore.toLocaleString()}</strong></div>
        </div>
        <div className="modal__buttons">
          <button className="primary-button primary-button--small" onClick={onRestart}><RotateCcw /> PLAY AGAIN</button>
          <button className="text-button" onClick={onMenu}><Home /> MAIN MENU</button>
        </div>
      </section>
    </div>
  );
}

function MobileControls({ controlsRef }) {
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
  const [screen, setScreen] = useState("menu");
  const [showHow, setShowHow] = useState(false);
  const [soundOn, setSoundOn] = useState(() => localStorage.getItem("floor-is-lava-sound") !== "off");
  const [bestScore, setBestScore] = useState(() => Number(localStorage.getItem(HIGH_SCORE_KEY)) || 0);
  const [stats, setStats] = useState({ score: 0, coins: 0, time: 0 });
  const [result, setResult] = useState(null);
  const [runId, setRunId] = useState(0);
  const [newBest, setNewBest] = useState(false);
  const controlsRef = useRef(null);
  const sound = useSound(soundOn);

  const startGame = useCallback(() => {
    sound("click");
    setStats({ score: 0, coins: 0, time: 0 });
    setResult(null);
    setNewBest(false);
    setShowHow(false);
    setRunId((id) => id + 1);
    setScreen("playing");
  }, [sound]);

  const toggleSound = () => {
    setSoundOn((current) => {
      localStorage.setItem("floor-is-lava-sound", current ? "off" : "on");
      return !current;
    });
  };

  const finishGame = useCallback((finalResult) => {
    setResult(finalResult);
    setScreen("gameover");
    setBestScore((current) => {
      if (finalResult.score > current) {
        localStorage.setItem(HIGH_SCORE_KEY, String(finalResult.score));
        setNewBest(true);
        return finalResult.score;
      }
      return current;
    });
  }, []);

  useEffect(() => {
    const onKey = (event) => {
      if (event.code !== "Escape") return;
      if (screen === "playing") setScreen("paused");
      else if (screen === "paused") setScreen("playing");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [screen]);

  if (screen === "menu") {
    return (
      <>
        <MainMenu bestScore={bestScore} soundOn={soundOn} onToggleSound={toggleSound} onPlay={startGame} onHow={() => setShowHow(true)} />
        {showHow && <HowToPlay onClose={() => setShowHow(false)} onPlay={startGame} />}
      </>
    );
  }

  return (
    <main className="game screen">
      <CanvasGame
        key={runId}
        paused={screen !== "playing"}
        sound={sound}
        onStats={setStats}
        onGameOver={finishGame}
        controlsRef={controlsRef}
      />
      <Hud stats={stats} bestScore={bestScore} soundOn={soundOn} onPause={() => setScreen("paused")} onToggleSound={toggleSound} />
      <div className="game__brand"><Logo compact /></div>
      {screen === "playing" && <MobileControls controlsRef={controlsRef} />}
      {screen === "paused" && <PauseMenu onResume={() => setScreen("playing")} onRestart={startGame} onMenu={() => setScreen("menu")} />}
      {screen === "gameover" && result && <GameOver result={result} bestScore={bestScore} isNewBest={newBest} onRestart={startGame} onMenu={() => setScreen("menu")} />}
    </main>
  );
}
