// Living 60fps canvas animation engine synced to object-cover image geometry:
// stage spotlight beams, curling volumetric cigar smoke & coffee steam,
// crackling hearth embers, whiskey pour glints, warm lamp halos,
// floating musical notes, and window-localized rain streaks + glass droplets.

import { getBassEnergy } from "./sfx";
import type { SceneId } from "./storage";

type Kind = "mote" | "fire" | "smoke" | "note" | "glint" | "rain" | "droplet";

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
  hasVideo?: boolean;
  rainActive: boolean;
  reducedMotion: boolean;
  visualizerEnabled: boolean;
}

const NOTE_CHARS = ["♪", "♫", "♩"];
const SRC_ASPECT = 16 / 9;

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

  // Compute object-cover image bounds so effects lock onto scene details at any viewport aspect ratio
  function getCoverMetrics() {
    const viewAspect = cw / Math.max(1, ch);
    const imgW = viewAspect > SRC_ASPECT ? cw : ch * SRC_ASPECT;
    const imgH = viewAspect > SRC_ASPECT ? cw / SRC_ASPECT : ch;
    const imgX = (cw - imgW) / 2;
    const imgY = (ch - imgH) / 2;
    return {
      px: (nx: number) => imgX + nx * imgW,
      py: (ny: number) => imgY + ny * imgH,
      imgW,
      imgH,
    };
  }

  function spawn(kind: Kind, scene: SceneId) {
    const { px, py, imgW } = getCoverMetrics();

    if (kind === "smoke") {
      if (scene === "live-bar") {
        // Patrons' cigars in left booth, mid-left booth, and bar stools
        const sources = [
          { x: 0.175, y: 0.668 },
          { x: 0.275, y: 0.575 },
          { x: 0.715, y: 0.592 },
        ];
        const src = sources[Math.floor(Math.random() * sources.length)];
        particles.push({
          kind,
          x: px(src.x) + (Math.random() - 0.5) * 6,
          y: py(src.y),
          vx: (Math.random() - 0.35) * 0.18,
          vy: -(0.32 + Math.random() * 0.28),
          life: 0,
          maxLife: 130 + Math.random() * 75,
          char: "",
          size: 5 + Math.random() * 6,
          phase: Math.random() * Math.PI * 2,
        });
      } else if (scene === "rain-booth") {
        // Gentle espresso steam
        particles.push({
          kind,
          x: px(0.892) + (Math.random() - 0.5) * 8,
          y: py(0.768),
          vx: (Math.random() - 0.5) * 0.14,
          vy: -(0.28 + Math.random() * 0.22),
          life: 0,
          maxLife: 100 + Math.random() * 55,
          char: "",
          size: 6 + Math.random() * 5,
          phase: Math.random() * Math.PI * 2,
        });
      }
      return;
    }

    if (kind === "mote") {
      const anchorX = scene === "rain-booth" ? 0.76 : 0.5;
      const anchorY = scene === "rain-booth" ? 0.34 : 0.38;
      particles.push({
        kind,
        x: px(anchorX + (Math.random() - 0.5) * 0.36),
        y: py(anchorY + (Math.random() - 0.5) * 0.28),
        vx: (Math.random() - 0.5) * 0.16,
        vy: -(0.1 + Math.random() * 0.2),
        life: 0,
        maxLife: 140 + Math.random() * 100,
        char: "",
        size: 1.1 + Math.random() * 1.6,
        phase: Math.random() * Math.PI * 2,
      });
    } else if (kind === "fire") {
      if (scene === "rain-booth") return;
      const fx = scene === "live-bar" ? 0.795 : 0.87;
      const fy = scene === "live-bar" ? 0.575 : 0.65;
      particles.push({
        kind,
        x: px(fx) + (Math.random() - 0.5) * 22,
        y: py(fy) + Math.random() * 10,
        vx: (Math.random() - 0.5) * 0.28,
        vy: -(0.45 + Math.random() * 0.55),
        life: 0,
        maxLife: 50 + Math.random() * 45,
        char: "",
        size: 1.4 + Math.random() * 2.1,
        phase: Math.random() * Math.PI * 2,
      });
    } else if (kind === "glint") {
      if (scene !== "live-bar") return;
      // Bartender whiskey pour stream & backlit bar bottles shimmer
      const isPour = Math.random() < 0.55;
      const gx = isPour ? 0.842 + (Math.random() - 0.5) * 0.025 : 0.9 + Math.random() * 0.08;
      const gy = isPour ? 0.595 + Math.random() * 0.035 : 0.38 + Math.random() * 0.16;
      particles.push({
        kind,
        x: px(gx),
        y: py(gy),
        vx: 0,
        vy: isPour ? 0.45 : -0.04,
        life: 0,
        maxLife: isPour ? 26 + Math.random() * 14 : 65 + Math.random() * 45,
        char: "",
        size: isPour ? 1.5 + Math.random() * 1.4 : 1.8 + Math.random() * 1.8,
        phase: Math.random() * Math.PI * 2,
      });
    } else if (kind === "note") {
      if (scene === "live-bar") {
        // Drift from guitarist, pianist, double bassist, and saxophonist
        const bandSpots = [0.395, 0.47, 0.565, 0.615];
        const bx = bandSpots[Math.floor(Math.random() * bandSpots.length)];
        particles.push({
          kind,
          x: px(bx) + (Math.random() - 0.5) * 18,
          y: py(0.42),
          vx: (Math.random() - 0.5) * 0.18,
          vy: -(0.24 + Math.random() * 0.26),
          life: 0,
          maxLife: 115 + Math.random() * 60,
          char: NOTE_CHARS[Math.floor(Math.random() * NOTE_CHARS.length)],
          size: 11 + Math.random() * 5,
          phase: Math.random() * Math.PI * 2,
        });
      } else {
        const anchorX = scene === "lounge" ? 0.52 : 0.84;
        const anchorY = scene === "lounge" ? 0.46 : 0.3;
        particles.push({
          kind,
          x: px(anchorX) + (Math.random() - 0.5) * 32,
          y: py(anchorY),
          vx: (Math.random() - 0.5) * 0.15,
          vy: -(0.22 + Math.random() * 0.24),
          life: 0,
          maxLife: 115 + Math.random() * 55,
          char: NOTE_CHARS[Math.floor(Math.random() * NOTE_CHARS.length)],
          size: 11 + Math.random() * 5,
          phase: Math.random() * Math.PI * 2,
        });
      }
    } else if (kind === "droplet") {
      const maxWinX = scene === "live-bar" ? 0.26 : scene === "lounge" ? 0.34 : 0.62;
      const minWinY = scene === "live-bar" ? 0.05 : 0.05;
      particles.push({
        kind,
        x: px(0.02 + Math.random() * (maxWinX - 0.02)),
        y: py(minWinY + Math.random() * 0.35),
        vx: 0,
        vy: 0.45 + Math.random() * 0.75,
        life: 0,
        maxLife: 90 + Math.random() * 70,
        char: "",
        size: 1.2 + Math.random() * 1.1,
        phase: Math.random() * Math.PI * 2,
      });
    } else {
      const maxWinX = scene === "live-bar" ? 0.27 : scene === "lounge" ? 0.35 : 0.63;
      particles.push({
        kind,
        x: px(Math.random() * maxWinX),
        y: py(0.02),
        vx: -Math.max(0.8, imgW * 0.0006),
        vy: 3.6 + Math.random() * 2.4,
        life: 0,
        maxLife: 150,
        char: "",
        size: 12 + Math.random() * 10,
        phase: 0,
      });
    }
  }

  function targets(o: Opts) {
    if (o.hasVideo) {
      // Video already animates the band, bartender, cigar smoke, fire & window rain;
      // layer subtle music notes + extra rain when Rain ambience is turned up.
      return {
        mote: 5 + o.stage * 2,
        fire: 0,
        smoke: 0,
        note: 4 + o.stage * 2,
        glint: 0,
        rain: o.rainActive ? 16 : 0,
        droplet: o.rainActive ? 6 : 0,
      };
    }
    const isLive = o.scene === "live-bar";
    return {
      mote: 8 + o.stage * 2,
      fire: o.scene === "rain-booth" ? 0 : 7 + o.stage * 2,
      smoke: isLive ? 26 : o.scene === "rain-booth" ? 8 : 0,
      note: isLive ? 6 + o.stage * 2 : o.stage >= 2 ? 3 + o.stage : 0,
      glint: isLive ? 8 : 0,
      rain: o.rainActive ? (o.scene === "rain-booth" ? 30 : 20) : isLive ? 10 : 0,
      droplet: o.rainActive ? (o.scene === "rain-booth" ? 12 : 8) : isLive ? 4 : 0,
    };
  }

  let themeColors = {
    amber: "212, 165, 116",
    gold: "196, 149, 106",
    cream: "245, 230, 208",
    fire: "232, 166, 76",
    rain: "130, 175, 205",
  };
  let lastThemeCheck = 0;

  function drawSceneLighting(
    opts: Opts,
    now: number,
    bass: number,
    px: (nx: number) => number,
    py: (ny: number) => number,
    imgW: number,
    imgH: number,
  ) {
    if (opts.hasVideo) return;
    const t = now / 1000;

    if (opts.scene === "live-bar" || opts.scene === "lounge") {
      // 1. Subtle swaying stage spotlight cones over the musicians
      const spots =
        opts.scene === "live-bar" ? [0.405, 0.458, 0.512, 0.565, 0.608] : [0.42, 0.48, 0.54, 0.59];

      for (let i = 0; i < spots.length; i++) {
        const sway = Math.sin(t * 0.7 + i * 1.4) * imgW * 0.012;
        const intensity = 0.032 + 0.014 * Math.sin(t * 1.3 + i * 2.1) + bass * 0.045;
        const sx = px(spots[i]);
        const sy = py(0.215);
        const bx = sx + sway;
        const by = py(0.5);
        const spread = imgW * 0.045;

        const beamGrad = ctx!.createLinearGradient(sx, sy, bx, by);
        beamGrad.addColorStop(0, `rgba(${themeColors.amber}, ${intensity * 1.35})`);
        beamGrad.addColorStop(1, "rgba(0, 0, 0, 0)");

        ctx!.fillStyle = beamGrad;
        ctx!.beginPath();
        ctx!.moveTo(sx - 6, sy);
        ctx!.lineTo(sx + 6, sy);
        ctx!.lineTo(bx + spread, by);
        ctx!.lineTo(bx - spread, by);
        ctx!.closePath();
        ctx!.fill();
      }

      // 2. Crackling fireplace glow (organic dual-sine flicker)
      const fx = px(opts.scene === "live-bar" ? 0.795 : 0.87);
      const fy = py(opts.scene === "live-bar" ? 0.565 : 0.65);
      const fireFlicker =
        0.1 + 0.035 * Math.sin(t * 7.2) + 0.025 * Math.cos(t * 11.7) + bass * 0.05;
      const fireR = Math.max(imgW, imgH) * 0.16;
      const fireGrad = ctx!.createRadialGradient(fx, fy, 4, fx, fy, fireR);
      fireGrad.addColorStop(0, `rgba(${themeColors.fire}, ${fireFlicker})`);
      fireGrad.addColorStop(0.5, `rgba(${themeColors.fire}, ${fireFlicker * 0.35})`);
      fireGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx!.fillStyle = fireGrad;
      ctx!.fillRect(0, 0, cw, ch);
    }

    if (opts.scene === "live-bar") {
      // 3. Warm breathing tabletop lamp & pendant halos + cigar tip embers
      const lamps: [number, number, number][] = [
        [0.026, 0.625, 0.06],
        [0.185, 0.545, 0.055],
        [0.245, 0.5, 0.045],
        [0.2, 0.365, 0.05],
      ];
      for (let i = 0; i < lamps.length; i++) {
        const [lx, ly, r] = lamps[i];
        const pulse = 0.055 + 0.02 * Math.sin(t * 2.1 + i);
        const cx = px(lx);
        const cy = py(ly);
        const rad = imgW * r;
        const g = ctx!.createRadialGradient(cx, cy, 1, cx, cy, rad);
        g.addColorStop(0, `rgba(${themeColors.amber}, ${pulse})`);
        g.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx!.fillStyle = g;
        ctx!.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
      }

      // Subtle cigar tip ember glow on patron puffs
      const embers: [number, number][] = [
        [0.175, 0.672],
        [0.275, 0.577],
        [0.715, 0.596],
      ];
      for (let i = 0; i < embers.length; i++) {
        const puff = Math.max(0, Math.sin(t * 1.4 + i * 2.3));
        const ex = px(embers[i][0]);
        const ey = py(embers[i][1]);
        const eg = ctx!.createRadialGradient(ex, ey, 0.5, ex, ey, 7 + puff * 4);
        eg.addColorStop(0, `rgba(255, 120, 45, ${0.45 + puff * 0.45})`);
        eg.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx!.fillStyle = eg;
        ctx!.beginPath();
        ctx!.arc(ex, ey, 11, 0, Math.PI * 2);
        ctx!.fill();
      }
    } else if (opts.scene === "rain-booth") {
      const lx = px(0.775);
      const ly = py(0.285);
      const pulse = 0.09 + 0.03 * Math.sin(t * 1.2) + bass * 0.05;
      const rad = Math.max(imgW, imgH) * 0.22;
      const grad = ctx!.createRadialGradient(lx, ly, 4, lx, ly, rad);
      grad.addColorStop(0, `rgba(${themeColors.fire}, ${pulse})`);
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx!.fillStyle = grad;
      ctx!.fillRect(0, 0, cw, ch);
    }
  }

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
        rain: style.getPropertyValue("--rain-rgb").trim() || "130, 175, 205",
      };
      lastThemeCheck = now;
    }

    ctx!.clearRect(0, 0, cw, ch);

    const opts = getOpts();
    const bass = opts.visualizerEnabled ? getBassEnergy() : 0;
    const { px, py, imgW, imgH } = getCoverMetrics();

    drawSceneLighting(opts, now, bass, px, py, imgW, imgH);

    const t = targets(opts);
    const counts: Record<Kind, number> = {
      mote: 0,
      fire: 0,
      smoke: 0,
      note: 0,
      glint: 0,
      rain: 0,
      droplet: 0,
    };
    for (const p of particles) counts[p.kind]++;
    (Object.keys(t) as Kind[]).forEach((k) => {
      if (counts[k] < t[k] && Math.random() < 0.35) spawn(k, opts.scene);
    });

    const maxWindowX =
      opts.scene === "live-bar" ? px(0.27) : opts.scene === "lounge" ? px(0.35) : px(0.64);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life++;
      p.phase += 0.04;

      if (p.kind === "smoke") {
        p.x += p.vx + Math.sin(p.phase * 0.9) * 0.28;
        p.y += p.vy;
        p.size += 0.14; // expand softly as smoke rises
      } else {
        p.x +=
          p.vx +
          (p.kind === "note"
            ? Math.sin(p.phase) * 0.32
            : p.kind === "mote"
              ? Math.sin(p.phase * 0.8) * 0.14
              : 0);
        p.y += p.vy;
      }

      const lifeRatio = p.life / p.maxLife;
      const fadeIn = Math.min(1, lifeRatio / 0.16);
      const fadeOut = lifeRatio < 0.72 ? 1 : 1 - (lifeRatio - 0.72) / 0.28;
      const fade = Math.max(0, fadeIn * fadeOut);
      const bassBoost = p.kind === "note" ? 1 + bass * 1.4 : p.kind === "fire" ? 1 + bass * 0.7 : 1;

      if (p.kind === "smoke") {
        const g = ctx!.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, p.size);
        g.addColorStop(0, `rgba(${themeColors.cream}, ${0.085 * fade})`);
        g.addColorStop(0.55, `rgba(${themeColors.cream}, ${0.035 * fade})`);
        g.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx!.fillStyle = g;
        ctx!.beginPath();
        ctx!.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx!.fill();
      } else if (p.kind === "mote") {
        const shimmer = 0.55 + 0.45 * Math.sin(p.phase * 1.8);
        ctx!.fillStyle = `rgba(${themeColors.amber}, ${0.32 * fade * shimmer})`;
        ctx!.beginPath();
        ctx!.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx!.fill();
      } else if (p.kind === "fire") {
        const flick = 0.5 + 0.5 * Math.sin(p.phase * 3);
        ctx!.fillStyle = `rgba(${themeColors.fire}, ${0.65 * fade * flick * bassBoost})`;
        ctx!.beginPath();
        ctx!.arc(p.x, p.y, p.size * bassBoost, 0, Math.PI * 2);
        ctx!.fill();
      } else if (p.kind === "glint") {
        const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(p.phase * 2.5));
        ctx!.fillStyle = `rgba(${themeColors.amber}, ${0.65 * fade * twinkle})`;
        ctx!.beginPath();
        ctx!.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx!.fill();
      } else if (p.kind === "note") {
        ctx!.fillStyle = `rgba(${themeColors.gold}, ${Math.min(0.85, 0.48 * fade * bassBoost)})`;
        ctx!.font = `${p.size * bassBoost}px JetBrains Mono, monospace`;
        ctx!.fillText(p.char, p.x, p.y);
      } else if (p.kind === "droplet") {
        if (p.x <= maxWindowX) {
          ctx!.fillStyle = `rgba(${themeColors.rain}, ${0.42 * fade})`;
          ctx!.beginPath();
          ctx!.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx!.fill();
        }
      } else {
        if (p.x <= maxWindowX) {
          ctx!.strokeStyle = `rgba(${themeColors.rain}, ${0.26 * fade})`;
          ctx!.lineWidth = 1;
          ctx!.beginPath();
          ctx!.moveTo(p.x, p.y);
          ctx!.lineTo(p.x - p.size * 0.28, p.y + p.size);
          ctx!.stroke();
        }
      }

      if (p.life >= p.maxLife || p.y < -30 || p.y > ch + 30 || p.x < -30 || p.x > cw + 30) {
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
