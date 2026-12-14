import { useCallback, useEffect, useRef, useState } from "react";
import { stageForElapsed } from "@/lib/jazzbar/scene";
import { QUOTES, randomQuote as pickQuote } from "@/lib/jazzbar/quotes";

export type Quote = (typeof QUOTES)[number];
import {
  clearHistory,
  clearSession,
  loadGroove,
  loadHistory,
  loadSession,
  saveGroove,
  saveSession,
  saveSessionLog,
  type JazzbarSettings,
  type SessionLog,
} from "@/lib/jazzbar/storage";
import { sfx, unlockAudio } from "@/lib/jazzbar/sfx";

export type Phase = "idle" | "work" | "break" | "paused";

export interface Preset {
  label: string;
  work: number; // minutes
  rest: number;
}

export const PRESETS: Preset[] = [
  { label: "25 + 5", work: 25, rest: 5 },
  { label: "45 + 15", work: 45, rest: 15 },
  { label: "50 + 10", work: 50, rest: 10 },
  { label: "90 + 20", work: 90, rest: 20 },
];

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export function usePomodoroTimer(settings: JazzbarSettings) {
  const [groove, setGroove] = useState(0);
  const [phase, setPhase] = useState<Phase>("idle");
  const [preset, setPreset] = useState<Preset>(PRESETS[0]);
  const [remaining, setRemaining] = useState(PRESETS[0].work * 60);
  const [sessionElapsed, setSessionElapsed] = useState(0);
  const [stage, setStage] = useState(0);
  const [quote, setQuote] = useState<Quote>(QUOTES[0]);
  const [history, setHistory] = useState<SessionLog[]>([]);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const presetRef = useRef(preset);
  presetRef.current = preset;
  const phaseRef = useRef<Phase>(phase);
  phaseRef.current = phase;
  const pausedFromRef = useRef<"work" | "break">("work");
  const remainingRef = useRef(remaining);
  remainingRef.current = remaining;
  const sessionElapsedRef = useRef(sessionElapsed);
  sessionElapsedRef.current = sessionElapsed;
  const stageRef = useRef(stage);
  stageRef.current = stage;
  const grooveRef = useRef(groove);
  grooveRef.current = groove;
  const lastTickRef = useRef(0);

  const restoreFromStorage = useCallback((loadedSettings: JazzbarSettings) => {
    const initialGroove = loadGroove();
    setGroove(initialGroove);
    grooveRef.current = initialGroove;
    setQuote(pickQuote());
    setHistory(loadHistory());

    const saved = loadSession();
    if (saved) {
      const matchedPreset = PRESETS.find((p) => p.label === saved.presetLabel) || {
        label: "Custom",
        work: loadedSettings.customPreset?.work ?? 25,
        rest: loadedSettings.customPreset?.rest ?? 5,
      };
      setPreset(matchedPreset);
      presetRef.current = matchedPreset;
      setPhase(saved.phase);
      phaseRef.current = saved.phase;
      setRemaining(saved.remaining);
      remainingRef.current = saved.remaining;
      setSessionElapsed(saved.sessionElapsed);
      sessionElapsedRef.current = saved.sessionElapsed;
      setStage(saved.stage);
      stageRef.current = saved.stage;
    }
  }, []);

  // Persist active session every 2 seconds
  useEffect(() => {
    if (phase === "idle") {
      clearSession();
      return;
    }
    const id = window.setInterval(() => {
      saveSession({
        phase: phaseRef.current as "work" | "break" | "paused",
        remaining: remainingRef.current,
        sessionElapsed: sessionElapsedRef.current,
        presetLabel: presetRef.current.label,
        stage: stageRef.current,
        savedAt: Date.now(),
      });
    }, 2000);
    return () => window.clearInterval(id);
  }, [phase]);

  // Dynamic browser tab title
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (phase === "idle") {
      document.title = "Jazz Bar — A Cozy Focus Lounge";
    } else {
      const label = phase === "break" ? "break" : phase === "paused" ? "paused" : "focus";
      document.title = `${formatTime(remaining)} · ${label} — Jazz Bar`;
    }
  }, [phase, remaining]);

  // Main countdown loop (uses refs so settings changes take effect mid-session with zero stale closures)
  useEffect(() => {
    if (phase !== "work" && phase !== "break") return;
    lastTickRef.current = performance.now();

    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = now - lastTickRef.current;
      lastTickRef.current = now;

      const nextRemaining = remainingRef.current - dt / 1000;
      const currentPreset = presetRef.current;
      const currentSettings = settingsRef.current;

      if (nextRemaining <= 0) {
        sfx.alarm();

        if (phaseRef.current === "work") {
          const nextGroove = grooveRef.current + 1;
          grooveRef.current = nextGroove;
          setGroove(nextGroove);
          saveGroove(nextGroove);

          const activeTask =
            currentSettings.tasks.find((t) => !t.done && t.id === currentSettings.activeTaskId)
              ?.text ||
            currentSettings.tasks.find((t) => !t.done)?.text ||
            "Deep Work";
          saveSessionLog({
            timestamp: Date.now(),
            durationMinutes: currentPreset.work,
            task: activeTask,
          });
          setHistory(loadHistory());

          const breakSecs = currentPreset.rest * 60;
          phaseRef.current = "break";
          setPhase("break");
          remainingRef.current = breakSecs;
          setRemaining(breakSecs);
        } else {
          const workSecs = currentPreset.work * 60;
          remainingRef.current = workSecs;
          setRemaining(workSecs);
          sessionElapsedRef.current = 0;
          setSessionElapsed(0);
          stageRef.current = 0;
          setStage(0);

          if (currentSettings.autoStart) {
            phaseRef.current = "work";
            setPhase("work");
            setQuote((q) => pickQuote(q.text));
          } else {
            phaseRef.current = "idle";
            setPhase("idle");
            clearSession();
          }
        }
        return;
      }

      remainingRef.current = nextRemaining;
      setRemaining(nextRemaining);

      if (phaseRef.current === "work") {
        const nextElapsed = sessionElapsedRef.current + dt;
        sessionElapsedRef.current = nextElapsed;
        setSessionElapsed(nextElapsed);

        const nextStage = stageForElapsed(nextElapsed);
        if (nextStage !== stageRef.current) {
          stageRef.current = nextStage;
          setStage(nextStage);
          setQuote((q) => pickQuote(q.text));
        }
      }
    }, 1000);

    return () => window.clearInterval(id);
  }, [phase]);

  const selectPreset = useCallback((p: Preset) => {
    setPreset(p);
    presetRef.current = p;
    if (phaseRef.current === "idle") {
      const secs = p.work * 60;
      setRemaining(secs);
      remainingRef.current = secs;
    }
  }, []);

  const startSession = useCallback((p: Preset = presetRef.current) => {
    unlockAudio();
    setPreset(p);
    presetRef.current = p;
    const secs = p.work * 60;
    setRemaining(secs);
    remainingRef.current = secs;
    setSessionElapsed(0);
    sessionElapsedRef.current = 0;
    setStage(0);
    stageRef.current = 0;
    pausedFromRef.current = "work";
    setPhase("work");
    phaseRef.current = "work";
    sfx.start();
    setQuote(pickQuote());
  }, []);

  const endSession = useCallback(() => {
    setPhase("idle");
    phaseRef.current = "idle";
    const secs = presetRef.current.work * 60;
    setRemaining(secs);
    remainingRef.current = secs;
    setSessionElapsed(0);
    sessionElapsedRef.current = 0;
    setStage(0);
    stageRef.current = 0;
    clearSession();
  }, []);

  const togglePause = useCallback(() => {
    setPhase((p) => {
      if (p === "work" || p === "break") {
        pausedFromRef.current = p;
        phaseRef.current = "paused";
        return "paused";
      }
      if (p === "paused") {
        const nextPhase = pausedFromRef.current;
        phaseRef.current = nextPhase;
        return nextPhase;
      }
      return p;
    });
  }, []);

  const skipBreak = useCallback(() => {
    if (phaseRef.current !== "break") return;
    const workSecs = presetRef.current.work * 60;
    remainingRef.current = workSecs;
    setRemaining(workSecs);
    sessionElapsedRef.current = 0;
    setSessionElapsed(0);
    stageRef.current = 0;
    setStage(0);

    if (settingsRef.current.autoStart) {
      phaseRef.current = "work";
      setPhase("work");
      sfx.start();
      setQuote((q) => pickQuote(q.text));
    } else {
      phaseRef.current = "idle";
      setPhase("idle");
      clearSession();
    }
  }, []);

  const resetHistory = useCallback(() => {
    clearHistory();
    setHistory([]);
  }, []);

  const progress =
    phase === "break"
      ? 1 - remaining / (preset.rest * 60)
      : phase === "work" || phase === "paused"
        ? 1 - remaining / (preset.work * 60)
        : 0;

  return {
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
  };
}
