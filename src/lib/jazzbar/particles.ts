// Living canvas particle & ambient light system:
// drifting embers, warm dust motes, subtle wisps, musical notes, and window rain.

import { getBassEnergy } from "./sfx";
import type { SceneId } from "./storage";

type Kind = "mote" | "fire" | "note" | "rain";

interface Particle {
  kind: Kind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  char: string;
  size: number;
  phase: number;
}

interface Opts {
  stage: number; // 0-4
  scene: SceneId;
  rainActive: boolean;
  reducedMotion: boolean;
  visualizerEnabled: boolean;
}

const NOTE_CHARS = ["♪", "♫", "♩"];

export function createParticleSystem(canvas: HTMLCanvasElement, getOpts: () => Opts) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return { stop: () => {} };

  const particles: Particle[] = [];
  let raf = 0;
  let running = true;
  let cw = 0;
  let ch = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    cw = rect.width;
    ch = rect.height;
    canvas.width = cw * dpr;
    canvas.height = ch * dpr;
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener("resize", resize);

  function spawn(kind: Kind, scene: SceneId) {
    if (kind === "mote") {
      // Warm dust motes drifting under lamps / stage spotlights
      const anchorX = scene === "lounge" ? 0.5 : 0.76;
      const anchorY = scene === "lounge" ? 0.42 : 0.34;
      particles.push({
        kind,
        x: cw * (anchorX + (Math.random() - 0.5) * 0.35),
        y: ch * (anchorY + (Math.random() - 0.5) * 0.25),
        vx: (Math.random() - 0.5) * 0.18,
        vy: -(0.12 + Math.random() * 0.22),
        life: 0,
        maxLife: 130 + Math.random() * 110,
        char: "",
        size: 1.2 + Math.random() * 1.8,
        phase: Math.random() * Math.PI * 2,
      });
    } else if (kind === "fire") {
      // Cozy fireplace embers (lounge right hearth) or warm coffee steam (rain-booth)
      const isLounge = scene === "lounge";
      particles.push({
        kind,
        x: cw * (isLounge ? 0.87 : 0.89) + (Math.random() - 0.5) * (isLounge ? 24 : 14),
        y: ch * (isLounge ? 0.64 : 0.76) + Math.random() * 12,
        vx: (Math.random() - 0.5) * 0.24,
        vy: -(0.35 + Math.random() * 0.45),
        life: 0,
        maxLife: isLounge ? 55 + Math.random() * 45 : 80 + Math.random() * 50,
        char: "",
        size: isLounge ? 1.5 + Math.random() * 2.2 : 2.5 + Math.random() * 2.5,
        phase: Math.random() * Math.PI * 2,
      });
    } else if (kind === "note") {
      const anchorX = scene === "lounge" ? 0.52 : 0.84;
      const anchorY = scene === "lounge" ? 0.48 : 0.31;
      particles.push({
        kind,
        x: cw * anchorX + (Math.random() - 0.5) * 40,
        y: ch * anchorY,
        vx: (Math.random() - 0.5) * 0.15,
        vy: -(0.22 + Math.random() * 0.25),
        life: 0,
        maxLife: 120 + Math.random() * 60,
        char: NOTE_CHARS[Math.floor(Math.random() * NOTE_CHARS.length)],
        size: 12 + Math.random() * 5,
        phase: Math.random() * Math.PI * 2,
      });
    } else {
      // Window-localized rain streaks for authentic interior-vs-outside depth
      const maxRainX = scene === "lounge" ? cw * 0.35 : cw * 0.64;
      particles.push({
        kind,
        x: Math.random() * maxRainX,
        y: -14,
        vx: -1.1,
        vy: 3.4 + Math.random() * 2.2,
        life: 0,
        maxLife: 180,
        char: "",
        size: 12 + Math.random() * 10,
        phase: 0,
      });
    }
  }

  function targets(o: Opts) {
    if (o.reducedMotion) return { mote: 0, fire: 0, note: 0, rain: 0 };
    return {
      mote: 8 + o.stage * 3,
      fire: o.stage >= 1 ? 5 + o.stage * 2 : 3,
      note: o.stage >= 2 ? 3 + o.stage : 0,
      rain: o.rainActive ? (o.scene === "rain-booth" ? 28 : 18) : 0,
    };
  }

  let themeColors = {
    amber: "212, 165, 116",
    gold: "196, 149, 106",
    cream: "245, 230, 208",
    fire: "232, 166, 76",
    rain: "120, 170, 200",
  };
  let lastThemeCheck = 0;

  function tick() {
    if (!running) return;
    const now = Date.now();

    if (now - lastThemeCheck > 1500) {
      const style = getComputedStyle(canvas);
      themeColors = {
        amber: style.getPropertyValue("--amber-rgb").trim() || "212, 165, 116",
        gold: style.getPropertyValue("--gold-rgb").trim() || "196, 149, 106",
        cream: style.getPropertyValue("--cream-rgb").trim() || "245, 230, 208",
        fire: style.getPropertyValue("--fire-rgb").trim() || "232, 166, 76",
        rain: style.getPropertyValue("--rain-rgb").trim() || "120, 170, 200",
      };
      lastThemeCheck = now;
    }

    ctx!.clearRect(0, 0, cw, ch);

    const opts = getOpts();
    const bass = opts.visualizerEnabled ? getBassEnergy() : 0;

    // Soft organic warm hearth/lamp glow breathing
    if (!opts.reducedMotion) {
      const pulse = 0.08 + 0.03 * Math.sin(now / 1100) + bass * 0.06;
      const gx = cw * (opts.scene === "lounge" ? 0.87 : 0.77);
      const gy = ch * (opts.scene === "lounge" ? 0.65 : 0.3);
      const grad = ctx!.createRadialGradient(gx, gy, 4, gx, gy, Math.max(cw, ch) * 0.24);
      grad.addColorStop(0, `rgba(${themeColors.fire}, ${pulse})`);
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx!.fillStyle = grad;
      ctx!.fillRect(0, 0, cw, ch);
    }

    const t = targets(opts);
    const counts: Record<Kind, number> = { mote: 0, fire: 0, note: 0, rain: 0 };
    for (const p of particles) counts[p.kind]++;
    (Object.keys(t) as Kind[]).forEach((k) => {
      if (counts[k] < t[k] && Math.random() < 0.35) spawn(k, opts.scene);
    });

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life++;
      p.phase += 0.04;
      p.x +=
        p.vx +
        (p.kind === "note"
          ? Math.sin(p.phase) * 0.35
          : p.kind === "mote"
            ? Math.sin(p.phase * 0.8) * 0.16
            : 0);
      p.y += p.vy;

      const lifeRatio = p.life / p.maxLife;
      const fadeIn = Math.min(1, lifeRatio / 0.15);
      const fadeOut = lifeRatio < 0.75 ? 1 : 1 - (lifeRatio - 0.75) / 0.25;
      const fade = fadeIn * fadeOut;

      const bassBoost = p.kind === "note" ? 1 + bass * 1.4 : p.kind === "fire" ? 1 + bass * 0.7 : 1;

      if (p.kind === "mote") {
        const shimmer = 0.55 + 0.45 * Math.sin(p.phase * 1.8);
        ctx!.fillStyle = `rgba(${themeColors.amber}, ${0.32 * fade * shimmer})`;
        ctx!.beginPath();
        ctx!.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx!.fill();
      } else if (p.kind === "fire") {
        const flick = 0.5 + 0.5 * Math.sin(p.phase * 3);
        const color = opts.scene === "lounge" ? themeColors.fire : themeColors.cream;
        const alpha = opts.scene === "lounge" ? 0.55 : 0.14;
        ctx!.fillStyle = `rgba(${color}, ${alpha * fade * flick * bassBoost})`;
        ctx!.beginPath();
        ctx!.arc(p.x, p.y, p.size * bassBoost, 0, Math.PI * 2);
        ctx!.fill();
      } else if (p.kind === "note") {
        ctx!.fillStyle = `rgba(${themeColors.gold}, ${Math.min(0.85, 0.45 * fade * bassBoost)})`;
        ctx!.font = `${p.size * bassBoost}px JetBrains Mono, monospace`;
        ctx!.fillText(p.char, p.x, p.y);
      } else {
        ctx!.strokeStyle = `rgba(${themeColors.rain}, ${0.26 * fade})`;
        ctx!.lineWidth = 1;
        ctx!.beginPath();
        ctx!.moveTo(p.x, p.y);
        ctx!.lineTo(p.x - p.size * 0.28, p.y + p.size);
        ctx!.stroke();
      }

      if (p.life >= p.maxLife || p.y < -24 || p.y > ch + 24 || p.x < -24 || p.x > cw + 24) {
        particles.splice(i, 1);
      }
    }
    raf = requestAnimationFrame(tick);
  }
  tick();

  return {
    stop() {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    },
  };
}
