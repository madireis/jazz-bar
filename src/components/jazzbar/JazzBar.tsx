import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Disc3,
  EyeOff,
  Flame,
  Headphones,
  Image as ImageIcon,
  Infinity as InfinityIcon,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Plus,
  Receipt,
  SkipForward,
  Square,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { SCENES, STAGE_COUNT } from "@/lib/jazzbar/scene";
import { getAmbience, type AmbienceKey } from "@/lib/jazzbar/ambience";
import {
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
  type JazzbarSettings,
} from "@/lib/jazzbar/storage";
import { unlockAudio } from "@/lib/jazzbar/sfx";
import { createParticleSystem } from "@/lib/jazzbar/particles";
import { useEnvironmentSync } from "@/hooks/useEnvironmentSync";
import { formatTime, PRESETS, usePomodoroTimer } from "@/hooks/usePomodoroTimer";
import MusicPicker from "@/components/jazzbar/MusicPicker";
import ReceiptModal from "@/components/jazzbar/ReceiptModal";

export default function JazzBar() {
  const [entered, setEntered] = useState(false);
  const [settings, setSettings] = useState<JazzbarSettings>(DEFAULT_SETTINGS);
  const [typed, setTyped] = useState("");
  const [typingDone, setTypingDone] = useState(false);
  const [newTaskText, setNewTaskText] = useState("");
  const [controlsVisible, setControlsVisible] = useState(true);
  const [musicOpen, setMusicOpen] = useState(false);
  const [customPopoverOpen, setCustomPopoverOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [radioPlaying, setRadioPlaying] = useState(false);
  const [radioTitle, setRadioTitle] = useState<string | null>(null);

  const idleTimerRef = useRef<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ambience = useMemo(() => getAmbience(), []);

  const {
    groove,
    phase,
    preset,
    remaining,
    stage,
    quote,
    history,
    progress,
    restoreFromStorage,
    selectPreset,
    startSession,
    endSession,
    togglePause,
    skipBreak,
    resetHistory,
  } = usePomodoroTimer(settings);

  const rainActive = settings.ambience.rain > 0 && !settings.ambientMuted;
  const anyAmbienceActive =
    !settings.ambientMuted && Object.values(settings.ambience).some((v) => v > 0);
  const activeScene = useMemo(
    () => SCENES.find((s) => s.id === settings.scene) ?? SCENES[0],
    [settings.scene],
  );

  const reducedMotion = useMemo(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
    [],
  );

  // Restore settings & active session once on client mount
  useEffect(() => {
    const loaded = loadSettings();
    setSettings(loaded);
    restoreFromStorage(loaded);
  }, [restoreFromStorage]);

  // Auto-sync theme & rain ambience with local time and weather
  useEnvironmentSync(setSettings);

  // Persist settings
  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  // Sync ambience engine whenever entered or levels/mute change
  useEffect(() => {
    if (!entered) return;
    ambience.setMuted(settings.ambientMuted);
    (Object.keys(settings.ambience) as AmbienceKey[]).forEach((k) => {
      ambience.setLevel(k, settings.ambience[k]);
    });
  }, [entered, settings.ambience, settings.ambientMuted, ambience]);

  // Typewriter quote animation
  useEffect(() => {
    setTyped("");
    setTypingDone(false);
    let i = 0;
    const full = `"${quote.text}" — ${quote.author}`;
    const id = window.setInterval(() => {
      i++;
      setTyped(full.slice(0, i));
      if (i >= full.length) {
        setTypingDone(true);
        window.clearInterval(id);
      }
    }, 24);
    return () => window.clearInterval(id);
  }, [quote]);

  const particleOptsRef = useRef({
    stage,
    scene: settings.scene,
    hasVideo: !!activeScene.video,
    rainActive,
    reducedMotion: !!reducedMotion,
    visualizerEnabled: settings.effects.visualizer,
  });
  particleOptsRef.current = {
    stage,
    scene: settings.scene,
    hasVideo: !!activeScene.video,
    rainActive,
    reducedMotion: !!reducedMotion,
    visualizerEnabled: settings.effects.visualizer,
  };

  // Living particle & light canvas
  useEffect(() => {
    if (!entered || !canvasRef.current || !settings.effects.particles) return;
    const sys = createParticleSystem(canvasRef.current, () => particleOptsRef.current);
    return () => sys.stop();
  }, [entered, settings.effects.particles, settings.scene]);

  // Fullscreen listener
  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  }, []);

  // Idle controls fade (keep UI visible when idle, in drawer, or modal open)
  const uiPinned = phase === "idle" || musicOpen || statsOpen || customPopoverOpen;

  const bumpActivity = useCallback(() => {
    setControlsVisible(true);
    if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
    idleTimerRef.current = window.setTimeout(() => setControlsVisible(false), 5500);
  }, []);

  useEffect(() => {
    if (!entered) return;
    bumpActivity();
    const handler = () => bumpActivity();
    window.addEventListener("mousemove", handler);
    window.addEventListener("keydown", handler);
    return () => {
      window.removeEventListener("mousemove", handler);
      window.removeEventListener("keydown", handler);
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
    };
  }, [entered, bumpActivity]);

  const showControls = (uiPinned || controlsVisible) && !zenMode;

  const enterLounge = useCallback(() => {
    unlockAudio();
    ambience.resume();
    setEntered(true);
  }, [ambience]);

  const handlePlaybackChange = useCallback((playing: boolean, title: string | null) => {
    setRadioPlaying(playing);
    setRadioTitle(title);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const active = document.activeElement as HTMLElement | null;
      if (
        active?.tagName === "INPUT" ||
        active?.tagName === "TEXTAREA" ||
        active?.tagName === "SELECT" ||
        active?.isContentEditable
      ) {
        return;
      }

      if (!entered) {
        if (e.code === "Space" || e.key === "Enter") {
          e.preventDefault();
          enterLounge();
        }
        return;
      }

      const key = e.key.toLowerCase();
      if (e.code === "Space") {
        e.preventDefault();
        if (phase === "idle") startSession();
        else togglePause();
      } else if (e.key === "Escape") {
        if (customPopoverOpen) setCustomPopoverOpen(false);
        else if (statsOpen) setStatsOpen(false);
        else if (musicOpen) setMusicOpen(false);
        else if (zenMode) setZenMode(false);
        else if (phase !== "idle") endSession();
      } else if (key === "m") {
        setMusicOpen((o) => !o);
      } else if (key === "a") {
        ambience.resume();
        setSettings((s) => ({ ...s, ambientMuted: !s.ambientMuted }));
      } else if (key === "f") {
        toggleFullscreen();
      } else if (key === "z") {
        setZenMode((z) => !z);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [
    entered,
    enterLounge,
    phase,
    customPopoverOpen,
    statsOpen,
    musicOpen,
    zenMode,
    startSession,
    togglePause,
    endSession,
    toggleFullscreen,
    ambience,
  ]);

  const customPreset = {
    label: "Custom",
    work: settings.customPreset?.work ?? 25,
    rest: settings.customPreset?.rest ?? 5,
  };

  const activeFocusTask =
    settings.tasks.find((t) => !t.done && t.id === settings.activeTaskId) ||
    settings.tasks.find((t) => !t.done) ||
    null;

  const remainingTaskCount = settings.tasks.filter((t) => !t.done).length;

  if (!entered) {
    return (
      <div
        onClick={enterLounge}
        className={`theme-${settings.theme} group fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-background text-foreground cursor-pointer`}
      >
        {activeScene.video ? (
          <video
            src={`${import.meta.env.BASE_URL}${activeScene.video}`}
            poster={`${import.meta.env.BASE_URL}${activeScene.image}`}
            autoPlay
            loop
            muted
            playsInline
            className="scene-image scale-105 brightness-[0.36] blur-[3px] transition-transform duration-1000 group-hover:scale-[1.07]"
          />
        ) : (
          <img
            src={`${import.meta.env.BASE_URL}${activeScene.image}`}
            alt=""
            className="scene-image scale-105 brightness-[0.32] blur-[3px] transition-transform duration-1000 group-hover:scale-[1.07]"
          />
        )}
        <div className="bg-scrim" />

        <div className="relative z-10 flex flex-col items-center px-6 text-center">
          <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-full border border-amber/30 bg-black/40 backdrop-blur-md shadow-[0_0_32px_rgba(var(--amber-rgb),0.18)]">
            <Disc3 className="h-6 w-6 text-amber animate-[spin_8s_linear_infinite]" />
          </div>

          <div className="font-mono text-[11px] uppercase tracking-[0.45em] text-amber/80">
            jazz bar · midnight focus lounge
          </div>

          <h1 className="mt-3 font-serif text-4xl italic text-cream sm:text-5xl md:text-6xl">
            Step inside the lounge.
          </h1>

          <p className="mt-3 max-w-md font-sans text-sm leading-relaxed text-cream/70">
            Live jazz radio, layered rain &amp; hearth ambience, and distraction-free focus
            sessions.
          </p>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              enterLounge();
            }}
            className="mt-8 inline-flex items-center gap-2.5 rounded-full border border-amber/40 bg-amber/15 px-6 py-2.5 font-mono text-xs uppercase tracking-[0.25em] text-amber backdrop-blur-md transition group-hover:bg-amber group-hover:text-[#120e0b] cursor-pointer"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>Click or press Space to enter</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`theme-${settings.theme} relative h-screen w-screen overflow-hidden`}>
      {/* Living Atmospheric Backdrop + Synced 60fps Canvas */}
      <div className="absolute inset-0 z-0 overflow-hidden bg-[oklch(0.08_0.012_50)]">
        <div className={`absolute inset-0 ${activeScene.video ? "" : "scene-breathe"}`}>
          {activeScene.video ? (
            <video
              key={activeScene.id}
              src={`${import.meta.env.BASE_URL}${activeScene.video}`}
              poster={`${import.meta.env.BASE_URL}${activeScene.image}`}
              autoPlay
              loop
              muted
              playsInline
              preload="auto"
              className="scene-image fade-in"
            />
          ) : (
            <img
              key={activeScene.id}
              src={`${import.meta.env.BASE_URL}${activeScene.image}`}
              alt={activeScene.name}
              className="scene-image fade-in"
            />
          )}
          {settings.effects.particles && (
            <canvas
              ref={canvasRef}
              className="pointer-events-none absolute inset-0 h-full w-full"
            />
          )}
        </div>
        <div className="bg-scrim" />
        {settings.effects.glow && <div className="warm-glow" />}
        {settings.effects.crt && <div className="crt-overlay" />}
      </div>

      {/* Top HUD */}
      <header
        className={`pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between px-5 pt-4 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          musicOpen ? "md:pr-[420px]" : ""
        } ${showControls ? "opacity-100" : "opacity-0"}`}
      >
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="glass-subtle flex items-center gap-2.5 rounded-full px-3.5 py-1.5 font-mono text-xs text-cream">
            <span
              className={`h-2 w-2 rounded-full ${
                phase === "work"
                  ? "bg-amber animate-pulse shadow-[0_0_8px_rgba(var(--amber-rgb),0.8)]"
                  : phase === "break"
                    ? "bg-fire animate-pulse"
                    : phase === "paused"
                      ? "bg-amber/50"
                      : "bg-cream/35"
              }`}
            />
            <span className="uppercase tracking-wider">{phase === "idle" ? "ready" : phase}</span>
            <span className="text-dim">·</span>
            <span className="text-cream/65">
              stage {stage + 1}/{STAGE_COUNT}
            </span>
          </div>

          <button
            onClick={() =>
              setSettings((s) => {
                const idx = SCENES.findIndex((sc) => sc.id === s.scene);
                const nextScene = SCENES[(idx + 1) % SCENES.length];
                return { ...s, scene: nextScene.id };
              })
            }
            className="glass-subtle hidden sm:inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-[11px] text-cream/75 transition hover:border-amber/30 hover:text-amber cursor-pointer"
            title="Switch lounge room"
          >
            <ImageIcon className="h-3 w-3 text-amber/80" />
            <span>{activeScene.name}</span>
          </button>

          {radioPlaying && radioTitle && (
            <button
              onClick={() => setMusicOpen(true)}
              className="glass-subtle hidden lg:inline-flex items-center gap-2 rounded-full px-3 py-1.5 font-mono text-[11px] text-amber transition hover:border-amber/35 cursor-pointer"
            >
              <span className="flex h-2.5 items-end gap-[2px]" aria-hidden="true">
                <span className="eq-bar w-[2px] h-full rounded-full bg-amber" />
                <span
                  className="eq-bar w-[2px] h-full rounded-full bg-amber"
                  style={{ animationDelay: "0.2s" }}
                />
                <span
                  className="eq-bar w-[2px] h-full rounded-full bg-amber"
                  style={{ animationDelay: "0.4s" }}
                />
              </span>
              <span className="max-w-[140px] truncate">{radioTitle}</span>
            </button>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            onClick={() => setStatsOpen(true)}
            className="glass-subtle inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono text-xs uppercase tracking-widest text-gold transition hover:border-amber/35 hover:text-amber cursor-pointer"
            title="View session receipt"
          >
            <Flame className="h-3.5 w-3.5 text-amber" />
            <span>groove · {groove}</span>
          </button>

          <button
            onClick={() => setZenMode(true)}
            className="glass-subtle hidden sm:inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-[11px] text-cream/70 transition hover:border-amber/30 hover:text-amber cursor-pointer"
            title="Enter Zen Mode (Z)"
          >
            <EyeOff className="h-3 w-3" />
            <span>zen</span>
          </button>
        </div>
      </header>

      {/* Center Hero Stage */}
      <main
        className={`relative z-10 flex h-full w-full flex-col items-center justify-center px-4 pb-24 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          musicOpen ? "md:pr-[400px]" : ""
        }`}
      >
        {/* Quote */}
        <div className="relative z-10 max-w-xl px-4 text-center">
          <p className="font-serif text-lg italic leading-snug text-cream/90 drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)] md:text-2xl">
            {typed}
            {!typingDone && (
              <span className="ml-1 inline-block w-1.5 animate-pulse text-amber/80">▍</span>
            )}
          </p>
        </div>

        {/* Hero Timer */}
        <div
          className={`${phase === "work" || phase === "break" ? "tick-pulse" : ""} relative z-10 mt-3 font-mono text-7xl font-semibold tracking-tight tabular-nums text-amber sm:text-8xl`}
          style={{
            textShadow: "0 0 36px rgba(var(--amber-rgb), 0.35), 0 4px 18px rgba(0,0,0,0.85)",
          }}
        >
          {formatTime(remaining)}
        </div>

        {/* Progress Track */}
        <div className="relative z-10 mt-3 h-1 w-64 overflow-hidden rounded-full bg-white/10 backdrop-blur-sm sm:w-72">
          <div
            className="h-full rounded-full bg-amber transition-all duration-300 shadow-[0_0_10px_rgba(var(--amber-rgb),0.6)]"
            style={{ width: `${Math.min(100, Math.max(0, progress * 100))}%` }}
          />
        </div>

        {/* Active Focus Task Chip (stays subtle in focus, fades in Zen) */}
        {activeFocusTask && phase !== "idle" && !zenMode && (
          <div className="relative z-10 mt-3 inline-flex items-center gap-2 rounded-full border border-amber/20 bg-black/45 px-3.5 py-1 font-sans text-xs text-cream/85 backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-amber" />
            <span className="text-dim">focusing on</span>
            <span className="font-medium text-cream">{activeFocusTask.text}</span>
          </div>
        )}

        {/* Focus Intent / Tasks Card */}
        <div
          className={`relative z-10 mt-5 w-full max-w-sm rounded-2xl glass p-3.5 transition-all duration-300 ${
            zenMode ? "opacity-0 pointer-events-none scale-95" : "opacity-100 pointer-events-auto"
          }`}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const text = newTaskText.trim();
              if (!text) return;
              const newId = Date.now().toString();
              setSettings((s) => ({
                ...s,
                tasks: [...s.tasks, { id: newId, text, done: false }],
                activeTaskId: s.activeTaskId ?? newId,
              }));
              setNewTaskText("");
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              placeholder="What are you working on tonight?"
              value={newTaskText}
              onChange={(e) => setNewTaskText(e.target.value)}
              className="flex-1 rounded-xl border border-amber/15 bg-black/35 px-3 py-1.5 font-sans text-sm text-cream outline-none transition placeholder:text-dim/80 hover:border-amber/35 focus:border-amber focus:bg-black/50"
              maxLength={60}
            />
            <button
              type="submit"
              disabled={!newTaskText.trim()}
              className="inline-flex items-center justify-center rounded-xl bg-amber/20 px-3 py-1.5 font-mono text-xs text-amber transition hover:bg-amber hover:text-[#120e0b] disabled:opacity-35 cursor-pointer"
              aria-label="Add task"
            >
              <Plus className="h-4 w-4" />
            </button>
          </form>

          {settings.tasks && settings.tasks.length > 0 && (
            <div className="mt-3">
              <div className="mb-1.5 flex items-center justify-between px-1 font-mono text-[10px] uppercase tracking-wider text-dim">
                <span>
                  {remainingTaskCount} of {settings.tasks.length} remaining
                </span>
                {settings.tasks.some((t) => t.done) && (
                  <button
                    onClick={() =>
                      setSettings((s) => ({
                        ...s,
                        tasks: s.tasks.filter((t) => !t.done),
                      }))
                    }
                    className="hover:text-amber transition-colors cursor-pointer"
                  >
                    clear done
                  </button>
                )}
              </div>

              <ul className="flex max-h-28 flex-col gap-1.5 overflow-y-auto pr-1">
                {settings.tasks.map((task) => {
                  const isFocused = activeFocusTask?.id === task.id;
                  return (
                    <li
                      key={task.id}
                      className={`flex items-center gap-2.5 rounded-lg px-2 py-1 group transition-colors ${
                        isFocused && !task.done ? "bg-amber/[0.07]" : "hover:bg-white/[0.03]"
                      }`}
                    >
                      <button
                        onClick={() => {
                          setSettings((s) => ({
                            ...s,
                            tasks: s.tasks.map((t) =>
                              t.id === task.id ? { ...t, done: !t.done } : t,
                            ),
                          }));
                        }}
                        aria-label={
                          task.done ? `Mark "${task.text}" undone` : `Mark "${task.text}" done`
                        }
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors cursor-pointer ${
                          task.done
                            ? "border-amber bg-amber text-[#120e0b]"
                            : "border-amber/40 bg-transparent hover:border-amber"
                        }`}
                      >
                        {task.done && <Check className="h-3 w-3 stroke-[3]" />}
                      </button>

                      <button
                        onClick={() => {
                          if (!task.done) {
                            setSettings((s) => ({ ...s, activeTaskId: task.id }));
                          }
                        }}
                        className={`flex-1 truncate text-left font-sans text-sm transition-all cursor-pointer ${
                          task.done
                            ? "text-dim line-through"
                            : isFocused
                              ? "text-cream font-medium"
                              : "text-cream/85 hover:text-cream"
                        }`}
                        title={!task.done ? "Click to set as active focus task" : undefined}
                      >
                        {task.text}
                      </button>

                      <button
                        onClick={() => {
                          setSettings((s) => ({
                            ...s,
                            tasks: s.tasks.filter((t) => t.id !== task.id),
                            activeTaskId: s.activeTaskId === task.id ? null : s.activeTaskId,
                          }));
                        }}
                        className="opacity-0 group-hover:opacity-100 rounded p-1 text-dim hover:text-fire transition-all cursor-pointer"
                        title="Delete task"
                        aria-label={`Delete "${task.text}"`}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </main>

      {/* Break & Paused Overlays */}
      {phase === "break" && (
        <div
          className={`pointer-events-none fixed inset-0 z-20 flex items-center justify-center bg-black/55 backdrop-blur-md transition-all duration-500 ${
            musicOpen ? "md:pr-[400px]" : ""
          }`}
        >
          <div className="text-center px-6">
            <div className="font-mono text-xs uppercase tracking-[0.5em] text-fire">
              intermission · break
            </div>
            <div className="mt-3 font-mono text-7xl font-semibold tabular-nums text-cream md:text-8xl">
              {formatTime(remaining)}
            </div>
            <p className="mt-3 font-serif text-xl italic text-cream/70">
              Stretch, breathe, sip something warm.
            </p>
          </div>
        </div>
      )}

      {phase === "paused" && (
        <div
          className={`pointer-events-none fixed inset-0 z-20 flex items-center justify-center bg-black/45 backdrop-blur-[3px] transition-all duration-500 ${
            musicOpen ? "md:pr-[400px]" : ""
          }`}
        >
          <div className="rounded-full border border-amber/30 bg-black/60 px-6 py-2 font-mono text-sm uppercase tracking-[0.45em] text-amber backdrop-blur-md">
            session paused
          </div>
        </div>
      )}

      {/* Floating Bottom Dock */}
      <footer
        className={`fixed bottom-0 left-0 right-0 z-30 flex flex-col items-center px-4 pb-5 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          musicOpen ? "md:right-[400px]" : ""
        } ${
          showControls
            ? "opacity-100 translate-y-0 pointer-events-auto"
            : "opacity-0 translate-y-2 pointer-events-none"
        }`}
      >
        {/* Custom Duration Popover */}
        {customPopoverOpen && phase === "idle" && (
          <div className="mb-3 flex items-center gap-3 rounded-2xl glass px-4 py-2.5 text-xs">
            <label className="flex items-center gap-2 font-mono text-cream/80">
              <span className="text-[10px] uppercase tracking-wider text-dim">focus</span>
              <input
                type="number"
                min={1}
                max={120}
                value={customPreset.work}
                onChange={(e) => {
                  const val = Math.min(120, Math.max(1, parseInt(e.target.value, 10) || 25));
                  setSettings((s) => ({
                    ...s,
                    customPreset: { ...(s.customPreset ?? { work: 25, rest: 5 }), work: val },
                  }));
                  selectPreset({ label: "Custom", work: val, rest: customPreset.rest });
                }}
                className="w-14 rounded-lg border border-amber/25 bg-black/45 py-1 text-center font-mono text-cream outline-none focus:border-amber"
              />
              <span className="text-dim">m</span>
            </label>
            <span className="h-4 w-px bg-white/10" />
            <label className="flex items-center gap-2 font-mono text-cream/80">
              <span className="text-[10px] uppercase tracking-wider text-dim">break</span>
              <input
                type="number"
                min={1}
                max={60}
                value={customPreset.rest}
                onChange={(e) => {
                  const val = Math.min(60, Math.max(1, parseInt(e.target.value, 10) || 5));
                  setSettings((s) => ({
                    ...s,
                    customPreset: { ...(s.customPreset ?? { work: 25, rest: 5 }), rest: val },
                  }));
                  selectPreset({ label: "Custom", work: customPreset.work, rest: val });
                }}
                className="w-14 rounded-lg border border-amber/25 bg-black/45 py-1 text-center font-mono text-cream outline-none focus:border-amber"
              />
              <span className="text-dim">m</span>
            </label>
          </div>
        )}

        <div className="glass flex flex-wrap items-center justify-center gap-1.5 rounded-2xl px-3.5 py-2.5 text-xs">
          {/* Presets */}
          <div className="flex items-center gap-1">
            {[...PRESETS, customPreset].map((p) => {
              const selected = preset.label === p.label;
              return (
                <button
                  key={p.label}
                  onClick={() => {
                    selectPreset(p);
                    if (p.label === "Custom" && phase === "idle") {
                      setCustomPopoverOpen((o) => !o);
                    } else {
                      setCustomPopoverOpen(false);
                    }
                  }}
                  className={`rounded-lg px-2.5 py-1.5 font-mono text-[11px] transition cursor-pointer ${
                    selected
                      ? "bg-amber/20 text-amber font-medium"
                      : "text-cream/70 hover:bg-white/[0.06] hover:text-cream"
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <span className="mx-1.5 h-5 w-px bg-white/10" />

          {/* Primary Play / Pause / Skip / End */}
          {phase === "idle" ? (
            <button
              onClick={() => {
                setCustomPopoverOpen(false);
                startSession();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber px-4 py-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-[#120e0b] transition hover:brightness-110 btn-glow cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>start</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                onClick={togglePause}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber/40 bg-amber/10 px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider text-amber hover:bg-amber/20 transition cursor-pointer"
              >
                {phase === "paused" ? (
                  <>
                    <Play className="h-3 w-3 fill-current" />
                    <span>resume</span>
                  </>
                ) : (
                  <>
                    <Pause className="h-3 w-3 fill-current" />
                    <span>pause</span>
                  </>
                )}
              </button>
              {phase === "break" && (
                <button
                  onClick={skipBreak}
                  className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 font-mono text-[11px] uppercase tracking-wider text-gold hover:bg-white/[0.06] transition cursor-pointer"
                  title="Skip break"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  <span>skip</span>
                </button>
              )}
              <button
                onClick={endSession}
                className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 font-mono text-[11px] uppercase tracking-wider text-cream/65 hover:bg-fire/10 hover:text-fire transition cursor-pointer"
                title="End session (Esc)"
              >
                <Square className="h-3 w-3 fill-current" />
                <span>end</span>
              </button>
            </div>
          )}

          <span className="mx-1.5 h-5 w-px bg-white/10" />

          {/* Secondary Tools */}
          <div className="flex items-center gap-1">
            <button
              onClick={() => setSettings((s) => ({ ...s, autoStart: !s.autoStart }))}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-mono text-[11px] transition cursor-pointer ${
                settings.autoStart
                  ? "bg-amber/20 text-amber"
                  : "text-cream/65 hover:bg-white/[0.06] hover:text-cream"
              }`}
              title="Auto-Flow: automatically start next interval"
            >
              <InfinityIcon className="h-3.5 w-3.5" />
              <span>flow</span>
            </button>

            <button
              onClick={() => setStatsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-mono text-[11px] text-cream/75 hover:bg-white/[0.06] hover:text-amber transition cursor-pointer"
              title="Session Receipt"
            >
              <Receipt className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">receipt</span>
            </button>

            <button
              onClick={() => setMusicOpen((o) => !o)}
              className={`relative inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-mono text-[11px] transition cursor-pointer ${
                musicOpen
                  ? "bg-amber/20 text-amber"
                  : "text-gold hover:bg-white/[0.06] hover:text-amber"
              }`}
              title="Open Lounge Panel (M)"
            >
              <Headphones className="h-3.5 w-3.5" />
              <span>lounge</span>
              {(radioPlaying || anyAmbienceActive) && (
                <span className="h-1.5 w-1.5 rounded-full bg-amber shadow-[0_0_6px_rgba(var(--amber-rgb),0.9)]" />
              )}
            </button>

            <button
              onClick={() => {
                ambience.resume();
                setSettings((s) => ({ ...s, ambientMuted: !s.ambientMuted }));
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-mono text-[11px] transition cursor-pointer ${
                settings.ambientMuted
                  ? "text-dim hover:bg-white/[0.05] hover:text-cream"
                  : "text-gold hover:bg-white/[0.06]"
              }`}
              title="Toggle Ambience (A)"
              aria-label="Toggle Ambience"
            >
              {settings.ambientMuted ? (
                <VolumeX className="h-3.5 w-3.5" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
            </button>

            <button
              onClick={toggleFullscreen}
              className={`inline-flex items-center justify-center rounded-lg p-1.5 transition cursor-pointer ${
                isFullscreen
                  ? "bg-amber/20 text-amber"
                  : "text-cream/65 hover:bg-white/[0.06] hover:text-amber"
              }`}
              title="Fullscreen (F)"
              aria-label="Toggle Fullscreen"
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>
      </footer>

      {/* Subtle Zen-Exit Hint */}
      {zenMode && (
        <div
          className={`pointer-events-none fixed bottom-4 right-5 z-30 font-mono text-[10px] uppercase tracking-[0.25em] text-cream/45 transition-opacity duration-300 ${
            controlsVisible ? "opacity-100" : "opacity-0"
          }`}
        >
          z / esc · exit zen
        </div>
      )}

      <MusicPicker
        open={musicOpen}
        onClose={() => setMusicOpen(false)}
        settings={settings}
        setSettings={setSettings}
        history={history}
        onOpenReceipt={() => setStatsOpen(true)}
        onPlaybackChange={handlePlaybackChange}
      />

      <ReceiptModal
        open={statsOpen}
        onClose={() => setStatsOpen(false)}
        history={history}
        groove={groove}
        onClearHistory={resetHistory}
      />
    </div>
  );
}
