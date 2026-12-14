import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { STAGE_COUNT } from "@/lib/jazzbar/scene";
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
  const [newTaskText, setNewTaskText] = useState("");
  const [controlsVisible, setControlsVisible] = useState(true);
  const [musicOpen, setMusicOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);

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
    let i = 0;
    const full = `"${quote.text}" — ${quote.author}`;
    const id = window.setInterval(() => {
      i++;
      setTyped(full.slice(0, i));
      if (i >= full.length) window.clearInterval(id);
    }, 28);
    return () => window.clearInterval(id);
  }, [quote]);

  // Canvas particle system
  useEffect(() => {
    if (!canvasRef.current || !settings.effects.particles) return;
    const sys = createParticleSystem(canvasRef.current, () => ({
      stage,
      rainActive,
      reducedMotion: !!reducedMotion,
      visualizerEnabled: settings.effects.visualizer,
    }));
    return () => sys.stop();
  }, [settings.effects.particles, settings.effects.visualizer, stage, rainActive, reducedMotion]);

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

  // Idle controls fade
  const bumpActivity = useCallback(() => {
    setControlsVisible(true);
    if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
    idleTimerRef.current = window.setTimeout(() => setControlsVisible(false), 5000);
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

  const enterLounge = useCallback(() => {
    unlockAudio();
    ambience.resume();
    setEntered(true);
  }, [ambience]);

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
        if (statsOpen) setStatsOpen(false);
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
    statsOpen,
    musicOpen,
    zenMode,
    startSession,
    togglePause,
    endSession,
    toggleFullscreen,
    ambience,
  ]);

  if (!entered) {
    return (
      <button
        onClick={enterLounge}
        className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-background text-foreground transition hover:bg-[oklch(0.16_0.018_50)] cursor-pointer"
      >
        <div className="font-mono text-sm uppercase tracking-[0.4em] text-amber/70 float-up">
          jazz bar
        </div>
        <div className="font-mono text-2xl text-cream md:text-4xl float-up-delay-1">
          click to enter the lounge
        </div>
        <div className="max-w-md px-6 text-center text-sm text-dim float-up-delay-2">
          A cozy focus room. Press Space to start a session. The scene builds the longer you stay.
        </div>
        <div className="mt-6 text-xs uppercase tracking-widest text-amber neon-glow enter-breathe float-up-delay-3">
          ~ * jazz bar * ~
        </div>
      </button>
    );
  }

  const customPreset = {
    label: "Custom",
    work: settings.customPreset?.work ?? 25,
    rest: settings.customPreset?.rest ?? 5,
  };

  return (
    <div className={`theme-${settings.theme} relative h-screen w-screen overflow-hidden`}>
      {/* Top bar */}
      <header
        className={`pointer-events-none fixed inset-x-0 top-0 z-30 flex items-start justify-between px-6 pt-5 transition-opacity duration-300 ${
          controlsVisible && !zenMode ? "opacity-100" : "opacity-0"
        }`}
      >
        <div className="pointer-events-auto glass rounded-xl px-4 py-2 font-mono text-sm text-cream flex items-center gap-2">
          {phase === "idle"
            ? "ready"
            : phase === "paused"
              ? "paused"
              : phase === "break"
                ? "break"
                : "focus"}
          <span className="ml-3 text-amber">{formatTime(remaining)}</span>
        </div>
        <div className="pointer-events-auto glass rounded-xl px-4 py-2 text-xs uppercase tracking-widest text-gold">
          groove · {groove}
        </div>
      </header>

      {/* Full-bleed pixel-art looping video scene */}
      <div className="absolute inset-0 z-0 overflow-hidden bg-[oklch(0.08_0.012_50)]">
        <video
          src={`${import.meta.env.BASE_URL}bg-loop-smooth.mp4`}
          poster={`${import.meta.env.BASE_URL}bar-bg.jpeg`}
          autoPlay
          loop
          muted
          playsInline
          className="bg-video"
        />
        {settings.effects.glow && <div className="warm-glow" />}
        {settings.effects.crt && <div className="crt-overlay" />}
      </div>

      {/* Center scene */}
      <main className="relative z-10 flex h-full w-full flex-col items-center justify-end pb-32">
        <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />

        <div className="relative z-10 mt-6 max-w-2xl px-6 text-center">
          <p className="font-sans text-base italic text-cream/95 drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)] md:text-lg">
            {typed}
            <span className="ml-0.5 inline-block w-2 animate-pulse text-amber">▍</span>
          </p>
        </div>

        <div
          className={`${phase === "work" || phase === "break" ? "tick-pulse" : ""} mt-4 font-mono text-6xl font-bold text-amber md:text-7xl`}
          style={{
            textShadow: "0 0 24px rgba(var(--amber-rgb), 0.45), 0 2px 12px rgba(0,0,0,0.7)",
          }}
        >
          {formatTime(remaining)}
        </div>

        <div className="mt-3 h-1 w-64 overflow-hidden rounded-full bg-black/40 backdrop-blur-sm">
          <div
            className="h-full bg-amber transition-all duration-300"
            style={{ width: `${Math.min(100, Math.max(0, progress * 100))}%` }}
          />
        </div>

        <div
          className={`mt-5 min-h-[4rem] w-full max-w-sm rounded-lg bg-black/20 backdrop-blur-md p-3 border border-amber/10 shadow-lg transition-opacity duration-300 ${
            zenMode ? "opacity-0 pointer-events-none" : "opacity-100 pointer-events-auto"
          }`}
        >
          {phase === "idle" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newTaskText.trim()) return;
                setSettings((s) => ({
                  ...s,
                  tasks: [
                    ...s.tasks,
                    { id: Date.now().toString(), text: newTaskText.trim(), done: false },
                  ],
                }));
                setNewTaskText("");
              }}
              className="flex gap-2 mb-3"
            >
              <input
                type="text"
                placeholder="Add a task..."
                value={newTaskText}
                onChange={(e) => setNewTaskText(e.target.value)}
                className="flex-1 rounded border border-amber/20 bg-black/30 px-3 py-1 font-sans text-sm text-cream outline-none transition placeholder:text-dim hover:border-amber/40 focus:border-amber focus:bg-black/40"
                maxLength={60}
              />
              <button
                type="submit"
                disabled={!newTaskText.trim()}
                className="rounded bg-amber/20 px-3 py-1 font-mono text-xs text-amber transition hover:bg-amber hover:text-[oklch(0.12_0.012_50)] disabled:opacity-50"
              >
                add
              </button>
            </form>
          )}

          <ul className="flex max-h-32 flex-col gap-2 overflow-y-auto pr-1">
            {!settings.tasks || settings.tasks.length === 0 ? (
              <li className="text-center font-sans text-xs italic text-dim">No tasks added</li>
            ) : (
              settings.tasks.map((task) => (
                <li key={task.id} className="flex items-start gap-3 group">
                  <button
                    onClick={() => {
                      setSettings((s) => ({
                        ...s,
                        tasks: s.tasks.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t)),
                      }));
                    }}
                    aria-label={
                      task.done ? `Mark "${task.text}" undone` : `Mark "${task.text}" done`
                    }
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border ${
                      task.done
                        ? "border-amber bg-amber text-black"
                        : "border-amber/40 bg-transparent hover:border-amber"
                    } transition-colors`}
                  >
                    {task.done && <span className="text-[10px] leading-none">✓</span>}
                  </button>
                  <span
                    className={`flex-1 text-left font-sans text-sm transition-all ${
                      task.done ? "text-dim line-through" : "text-cream/90"
                    }`}
                  >
                    {task.text}
                  </span>
                  {phase === "idle" && (
                    <button
                      onClick={() => {
                        setSettings((s) => ({
                          ...s,
                          tasks: s.tasks.filter((t) => t.id !== task.id),
                        }));
                      }}
                      className="opacity-0 group-hover:opacity-100 px-1 text-dim hover:text-fire transition-colors"
                      title="Delete task"
                      aria-label={`Delete "${task.text}"`}
                    >
                      ✕
                    </button>
                  )}
                </li>
              ))
            )}
          </ul>
        </div>

        <div
          className={`mt-2 text-xs uppercase tracking-[0.3em] text-cream/70 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)] transition-opacity duration-300 ${
            zenMode ? "opacity-0 pointer-events-none" : "opacity-100"
          }`}
        >
          stage {stage + 1} / {STAGE_COUNT}
        </div>
      </main>

      {/* Break & Paused overlays */}
      {phase === "break" && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[oklch(0.1_0.012_50/0.55)] backdrop-blur-sm">
          <div className="text-center">
            <div className="font-mono text-sm uppercase tracking-[0.5em] text-fire">break</div>
            <div className="mt-3 font-mono text-7xl font-bold text-cream">
              {formatTime(remaining)}
            </div>
            <div className="mt-3 text-sm text-dim">stretch, breathe, sip something warm</div>
          </div>
        </div>
      )}
      {phase === "paused" && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[oklch(0.1_0.012_50/0.45)] backdrop-blur-sm">
          <div className="font-mono text-3xl uppercase tracking-[0.4em] text-amber">paused</div>
        </div>
      )}

      {/* Bottom controls */}
      <footer
        className={`fixed inset-x-0 bottom-0 z-30 flex justify-center px-6 pb-5 transition-opacity duration-300 ${
          controlsVisible && !zenMode
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        }`}
      >
        <div className="glass flex flex-wrap items-center justify-center gap-3 rounded-2xl px-5 py-3 text-xs uppercase tracking-widest">
          <span className="text-dim">jazz session</span>
          {[...PRESETS, customPreset].map((p) => (
            <button
              key={p.label}
              onClick={() => selectPreset(p)}
              className={`rounded-md px-3 py-1.5 font-mono transition ${
                preset.label === p.label
                  ? "bg-amber/20 text-amber"
                  : "text-cream/80 hover:bg-amber/10 hover:text-amber"
              }`}
            >
              {p.label}
            </button>
          ))}

          {preset.label === "Custom" && phase === "idle" && (
            <div className="flex items-center gap-2 border-l border-amber/20 pl-3">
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
                className="w-12 rounded border border-amber/20 bg-black/30 text-center font-mono text-cream outline-none focus:border-amber py-1"
                aria-label="Custom work minutes"
              />
              <span className="text-dim lowercase">work</span>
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
                className="w-12 rounded border border-amber/20 bg-black/30 text-center font-mono text-cream outline-none focus:border-amber py-1"
                aria-label="Custom rest minutes"
              />
              <span className="text-dim lowercase">rest</span>
            </div>
          )}

          <span className="mx-2 h-4 w-px bg-dim" />
          {phase === "idle" ? (
            <button
              onClick={() => startSession()}
              className="rounded-md bg-amber px-4 py-1.5 font-mono text-[oklch(0.12_0.012_50)] transition hover:brightness-110 btn-glow"
            >
              start
            </button>
          ) : (
            <>
              <button
                onClick={togglePause}
                className="rounded-md border border-amber/40 px-3 py-1.5 font-mono text-amber hover:bg-amber/10"
              >
                {phase === "paused" ? "resume" : "pause"}
              </button>
              {phase === "break" && (
                <button
                  onClick={skipBreak}
                  className="rounded-md px-3 py-1.5 font-mono text-gold hover:bg-amber/10"
                >
                  skip
                </button>
              )}
              <button
                onClick={endSession}
                className="rounded-md px-3 py-1.5 font-mono text-cream/70 hover:text-destructive"
              >
                end
              </button>
            </>
          )}

          <span className="mx-2 h-4 w-px bg-dim" />
          <button
            onClick={() => setSettings((s) => ({ ...s, autoStart: !s.autoStart }))}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-mono transition ${
              settings.autoStart
                ? "bg-amber/20 text-amber"
                : "text-cream/60 hover:bg-amber/10 hover:text-cream"
            }`}
            title="Auto-Flow: automatically start next phase"
          >
            <span className="text-lg leading-none">∞</span> flow
          </button>

          <span className="mx-2 h-4 w-px bg-dim" />
          <button
            onClick={() => setStatsOpen(true)}
            className="rounded-md border border-amber/40 px-3 py-1.5 font-mono text-amber hover:bg-amber/10 transition-colors"
          >
            receipt
          </button>

          <span className="mx-2 h-4 w-px bg-dim" />
          <button
            onClick={() => setMusicOpen((o) => !o)}
            className={`rounded-md px-3 py-1.5 font-mono ${musicOpen ? "bg-amber/20 text-amber" : "text-gold hover:bg-amber/10"}`}
            title="Open music picker (M)"
          >
            ♪ music
          </button>
          <button
            onClick={() => {
              ambience.resume();
              setSettings((s) => ({ ...s, ambientMuted: !s.ambientMuted }));
            }}
            className={`rounded-md px-3 py-1.5 font-mono ${settings.ambientMuted ? "text-dim" : "text-gold"}`}
            title="Toggle ambience (A)"
          >
            ambience {settings.ambientMuted ? "off" : "on"}
          </button>
          <button
            onClick={toggleFullscreen}
            className={`rounded-md px-3 py-1.5 font-mono ${isFullscreen ? "bg-amber/20 text-amber" : "text-gold hover:bg-amber/10"}`}
            title="Fullscreen (F)"
          >
            {isFullscreen ? "⊡ exit" : "⊞ full"}
          </button>
          {rainActive && <span className="font-mono text-rain">· rain tonight ·</span>}
        </div>
      </footer>

      <div
        className={`pointer-events-none fixed bottom-2 right-3 z-30 font-mono text-[10px] uppercase tracking-widest text-dim transition-opacity duration-300 ${
          controlsVisible ? "opacity-100" : "opacity-0"
        }`}
      >
        {zenMode
          ? "z / esc · exit zen"
          : "space · start/pause   m · music   a · ambience   z · zen   f · fullscreen   esc · end"}
      </div>

      <MusicPicker
        open={musicOpen}
        onClose={() => setMusicOpen(false)}
        settings={settings}
        setSettings={setSettings}
        history={history}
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
