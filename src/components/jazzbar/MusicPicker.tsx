import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CloudRain,
  Coffee,
  Disc3,
  Flame,
  Image as ImageIcon,
  Monitor,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
  Square,
  Sun,
  Users,
  Volume1,
  Volume2,
  VolumeX,
  Waves,
  Wind,
  X,
} from "lucide-react";
import { TRACKS } from "@/lib/jazzbar/playlist";
import { getAmbience, type AmbienceKey } from "@/lib/jazzbar/ambience";
import { SCENES } from "@/lib/jazzbar/scene";
import { fadeVolume } from "@/lib/jazzbar/sfx";
import type {
  AmbienceLevels,
  EffectToggles,
  JazzbarSettings,
  SessionLog,
} from "@/lib/jazzbar/storage";
import VinylTurntable from "@/components/jazzbar/VinylTurntable";

type Playing = { kind: "none" } | { kind: "track"; trackIndex: number };

interface Props {
  open: boolean;
  onClose: () => void;
  settings: JazzbarSettings;
  setSettings: (updater: (s: JazzbarSettings) => JazzbarSettings) => void;
  history: SessionLog[];
  onOpenReceipt: () => void;
  onPlaybackChange?: (playing: boolean, stationTitle: string | null) => void;
}

type TabKey = "music" | "ambience" | "lounge" | "stats";

const AMBIENCE_ITEMS: { key: AmbienceKey; label: string; Icon: typeof CloudRain }[] = [
  { key: "rain", label: "Window Rain", Icon: CloudRain },
  { key: "fire", label: "Crackling Hearth", Icon: Flame },
  { key: "mumbling", label: "Crowd Murmur", Icon: Users },
  { key: "wind", label: "Midnight Wind", Icon: Wind },
  { key: "cafe", label: "Espresso Bar", Icon: Coffee },
  { key: "vinyl", label: "Vinyl Crackle", Icon: Disc3 },
];

const SOUNDSCAPE_PRESETS: { name: string; levels: AmbienceLevels }[] = [
  {
    name: "Rainy Night",
    levels: { rain: 65, fire: 0, mumbling: 0, wind: 25, vinyl: 20, cafe: 0 },
  },
  {
    name: "Fireside Study",
    levels: { rain: 20, fire: 65, mumbling: 0, wind: 0, vinyl: 30, cafe: 0 },
  },
  {
    name: "Late Café",
    levels: { rain: 25, fire: 0, mumbling: 35, wind: 0, vinyl: 15, cafe: 55 },
  },
];

const THEME_ITEMS: {
  id: JazzbarSettings["theme"];
  label: string;
  swatch: string;
}[] = [
  { id: "classic", label: "Classic Amber", swatch: "#d4a574" },
  { id: "midnight", label: "Midnight Rain", swatch: "#64a0c8" },
  { id: "matcha", label: "Matcha Study", swatch: "#8cbe8c" },
  { id: "neon", label: "Neon Club", swatch: "#ff3cb4" },
];

const EFFECT_ITEMS: {
  key: keyof EffectToggles;
  label: string;
  desc: string;
  Icon: typeof Monitor;
}[] = [
  { key: "glow", label: "Warm Vignette", desc: "Soft atmospheric light pool", Icon: Sun },
  { key: "crt", label: "Retro Grain", desc: "Subtle CRT scanlines & vignette", Icon: Monitor },
  {
    key: "particles",
    label: "Living Particles",
    desc: "Embers, dust motes, rain & notes",
    Icon: Sparkles,
  },
  { key: "visualizer", label: "Audio Reactive", desc: "Subtle pulse synced to audio", Icon: Waves },
];

export default function MusicPicker({
  open,
  onClose,
  settings,
  setSettings,
  history,
  onOpenReceipt,
  onPlaybackChange,
}: Props) {
  const [tab, setTab] = useState<TabKey>("music");
  const [playing, setPlaying] = useState<Playing>({ kind: "none" });
  const [streamError, setStreamError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [customFormOpen, setCustomFormOpen] = useState(false);
  const [newChannelName, setNewChannelName] = useState("");
  const [newChannelUrl, setNewChannelUrl] = useState("");
  const [channelFormError, setChannelFormError] = useState<string | null>(null);

  const allTracks = useMemo(() => {
    return [...TRACKS, ...(settings.customChannels || [])];
  }, [settings.customChannels]);

  const audioRef = useRef<HTMLAudioElement>(null);
  const restoredRef = useRef(false);
  const fadeRafRef = useRef(0);
  const ambience = useMemo(() => getAmbience(), []);

  // Restore last selection once on first drawer open
  useEffect(() => {
    if (!open || restoredRef.current) return;
    restoredRef.current = true;
    if (settings.lastTrackId) {
      const idx = allTracks.findIndex((t) => t.id === settings.lastTrackId);
      if (idx >= 0) setPlaying({ kind: "track", trackIndex: idx });
    }
  }, [open, settings.lastTrackId, allTracks]);

  // Persist last selected station
  useEffect(() => {
    if (playing.kind === "track" && playing.trackIndex < allTracks.length) {
      const id = allTracks[playing.trackIndex].id;
      setSettings((s) =>
        s.lastTrackId === id ? s : { ...s, lastTrackId: id, lastWasPlaylist: false },
      );
    }
  }, [playing, setSettings, allTracks]);

  const activeStation =
    playing.kind === "track" && playing.trackIndex < allTracks.length
      ? allTracks[playing.trackIndex]
      : null;

  useEffect(() => {
    onPlaybackChange?.(isPlaying, activeStation?.title ?? null);
  }, [isPlaying, activeStation, onPlaybackChange]);

  const goToTrack = useCallback((index: number) => {
    setStreamError(null);
    setPlaying({ kind: "track", trackIndex: index });
  }, []);

  const next = useCallback(() => {
    if (playing.kind !== "track") return;
    goToTrack((playing.trackIndex + 1) % allTracks.length);
  }, [playing, goToTrack, allTracks.length]);

  const prev = useCallback(() => {
    if (playing.kind !== "track") return;
    goToTrack((playing.trackIndex - 1 + allTracks.length) % allTracks.length);
  }, [playing, goToTrack, allTracks.length]);

  // Apply music volume / mute
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    a.volume = settings.musicVolume / 100;
    a.muted = settings.musicMuted;
  }, [settings.musicVolume, settings.musicMuted]);

  const stopMusic = () => {
    const a = audioRef.current;
    if (a) {
      cancelAnimationFrame(fadeRafRef.current);
      fadeRafRef.current = fadeVolume(a, 0, 350, () => {
        a.pause();
        a.currentTime = 0;
        a.volume = settings.musicVolume / 100;
      });
    }
    setPlaying({ kind: "none" });
    setIsPlaying(false);
    setStreamError(null);
  };

  const togglePlay = () => {
    const a = audioRef.current;
    if (!a) return;
    cancelAnimationFrame(fadeRafRef.current);
    if (isPlaying) {
      fadeRafRef.current = fadeVolume(a, 0, 400, () => {
        a.pause();
        a.volume = settings.musicVolume / 100;
      });
    } else {
      a.volume = 0;
      a.play().catch(() => {});
      fadeRafRef.current = fadeVolume(a, settings.musicVolume / 100, 450);
    }
  };

  // N shortcut to cycle station
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable
      ) {
        return;
      }
      if (e.key.toLowerCase() === "n" && playing.kind === "track") {
        next();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [playing, next]);

  const headerTitle = activeStation ? activeStation.title : "Pick a station";
  const todayStr = new Date().toDateString();
  const todayMinutes = history
    .filter((l) => new Date(l.timestamp).toDateString() === todayStr)
    .reduce((a, b) => a + b.durationMinutes, 0);
  const totalMinutes = history.reduce((a, b) => a + b.durationMinutes, 0);

  return (
    <aside
      className={`fixed right-0 top-0 z-40 flex h-full w-[400px] max-w-[94vw] flex-col border-l border-amber/15 bg-background/92 backdrop-blur-2xl shadow-[-20px_0_60px_rgba(0,0,0,0.65)] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        open ? "translate-x-0" : "translate-x-full"
      }`}
    >
      {/* Header */}
      <header className="flex items-start justify-between border-b border-amber/12 px-5 py-4">
        <div className="min-w-0 flex-1 pr-3">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.35em] text-amber/75">
            <Radio className="h-3 w-3" />
            <span>now streaming</span>
          </div>
          <div
            className="mt-1 truncate font-sans text-base font-medium text-cream"
            title={headerTitle}
          >
            {headerTitle}
          </div>
          {loading && (
            <div className="mt-0.5 font-mono text-[10px] uppercase tracking-widest text-dim">
              connecting stream…
            </div>
          )}
          {streamError && (
            <div className="mt-0.5 font-mono text-[10px] uppercase tracking-widest text-fire">
              {streamError}
            </div>
          )}
        </div>
        <button
          onClick={onClose}
          className="rounded-lg p-1.5 text-cream/60 transition-colors hover:bg-amber/10 hover:text-amber cursor-pointer"
          aria-label="Close lounge panel"
        >
          <X className="h-4 w-4" />
        </button>
      </header>

      <audio
        ref={audioRef}
        src={activeStation ? activeStation.url : undefined}
        autoPlay
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onWaiting={() => setLoading(true)}
        onPlaying={() => setLoading(false)}
        onError={(e) => {
          setLoading(false);
          const err = e.currentTarget.error;
          if (err && err.code !== 20) {
            setStreamError("Stream unavailable — try another station.");
          }
        }}
      />

      {/* Tabs */}
      <div className="flex border-b border-amber/12 px-3">
        {(
          [
            { id: "music", label: "radio" },
            { id: "ambience", label: "ambience" },
            { id: "lounge", label: "scene & fx" },
            { id: "stats", label: "stats" },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            className={`relative flex-1 py-2.5 font-mono text-[10px] uppercase tracking-[0.2em] transition-colors cursor-pointer ${
              tab === item.id ? "text-amber" : "text-dim hover:text-cream"
            }`}
          >
            {item.label}
            {tab === item.id && (
              <span className="absolute inset-x-3 -bottom-px h-[2px] rounded-full bg-amber" />
            )}
          </button>
        ))}
      </div>

      {/* Tab Body */}
      {tab === "music" ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <VinylTurntable playing={isPlaying} loading={loading} stationTitle={headerTitle} />

          {/* Transport controls */}
          <div className="mx-5 mt-4 space-y-3">
            <div className="flex items-center justify-center gap-2">
              <button
                onClick={prev}
                disabled={playing.kind !== "track"}
                className="rounded-lg p-2 text-cream/75 transition-colors hover:bg-amber/10 hover:text-amber disabled:opacity-30 cursor-pointer"
                aria-label="Previous station"
              >
                <SkipBack className="h-4 w-4" />
              </button>
              <button
                onClick={togglePlay}
                disabled={playing.kind === "none"}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-amber text-[#120e0b] shadow-md transition hover:brightness-110 disabled:opacity-30 cursor-pointer"
                aria-label={isPlaying ? "Pause" : "Play"}
              >
                {isPlaying ? (
                  <Pause className="h-4 w-4 fill-current" />
                ) : (
                  <Play className="h-4 w-4 fill-current ml-0.5" />
                )}
              </button>
              <button
                onClick={next}
                disabled={playing.kind !== "track"}
                className="rounded-lg p-2 text-cream/75 transition-colors hover:bg-amber/10 hover:text-amber disabled:opacity-30 cursor-pointer"
                aria-label="Next station (N)"
              >
                <SkipForward className="h-4 w-4" />
              </button>
              <button
                onClick={stopMusic}
                disabled={playing.kind === "none"}
                className="rounded-lg p-2 text-cream/60 transition-colors hover:bg-fire/10 hover:text-fire disabled:opacity-30 cursor-pointer"
                title="Stop radio"
                aria-label="Stop radio"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
              </button>
            </div>

            <div className="flex items-center gap-2.5 rounded-lg border border-amber/10 bg-black/25 px-3 py-2">
              <button
                onClick={() => setSettings((s) => ({ ...s, musicMuted: !s.musicMuted }))}
                className="text-cream/75 transition-colors hover:text-amber cursor-pointer"
                title={settings.musicMuted ? "Unmute" : "Mute"}
              >
                {settings.musicMuted || settings.musicVolume === 0 ? (
                  <VolumeX className="h-4 w-4 text-dim" />
                ) : settings.musicVolume < 45 ? (
                  <Volume1 className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={100}
                value={settings.musicVolume}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, musicVolume: parseInt(e.target.value, 10) }))
                }
                className="flex-1"
                aria-label="Music volume"
              />
              <span className="w-7 text-right font-mono text-[10px] tabular-nums text-dim">
                {settings.musicVolume}%
              </span>
            </div>
          </div>

          {/* Stations list */}
          <div className="mt-4 min-h-0 flex-1 overflow-y-auto px-4 pb-5">
            <div className="flex items-center justify-between px-1 pb-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.28em] text-dim">
                live stations
              </span>
              <button
                onClick={() => setCustomFormOpen((v) => !v)}
                className="inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-amber/80 hover:bg-amber/10 hover:text-amber transition-colors cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                custom
              </button>
            </div>

            {customFormOpen && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const trimmedUrl = newChannelUrl.trim();
                  if (!trimmedUrl) return;
                  try {
                    const parsed = new URL(trimmedUrl);
                    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
                      setChannelFormError("Use an http:// or https:// stream URL.");
                      return;
                    }
                    if (
                      typeof window !== "undefined" &&
                      window.location.protocol === "https:" &&
                      parsed.protocol === "http:"
                    ) {
                      setChannelFormError("HTTPS pages block http:// streams. Use https://.");
                      return;
                    }
                    const fallbackTitle = parsed.hostname.replace(/^www\./, "");
                    const newId = "custom-" + Date.now();
                    setSettings((s) => ({
                      ...s,
                      customChannels: [
                        ...(s.customChannels || []),
                        {
                          id: newId,
                          title: newChannelName.trim() || fallbackTitle,
                          artist: "User Stream",
                          url: trimmedUrl,
                        },
                      ],
                    }));
                    setNewChannelName("");
                    setNewChannelUrl("");
                    setChannelFormError(null);
                    setCustomFormOpen(false);
                  } catch {
                    setChannelFormError("Enter a valid audio stream URL.");
                  }
                }}
                className="mb-3 flex flex-col gap-2 rounded-xl border border-amber/15 bg-black/35 p-3"
              >
                <input
                  type="text"
                  placeholder="Station name (optional)"
                  value={newChannelName}
                  onChange={(e) => setNewChannelName(e.target.value)}
                  maxLength={40}
                  className="rounded-md border border-amber/15 bg-black/30 px-2.5 py-1.5 font-sans text-xs text-cream outline-none transition placeholder:text-dim focus:border-amber"
                />
                <div className="flex gap-2">
                  <input
                    type="url"
                    placeholder="https://... stream URL"
                    value={newChannelUrl}
                    onChange={(e) => {
                      setNewChannelUrl(e.target.value);
                      if (channelFormError) setChannelFormError(null);
                    }}
                    className="flex-1 rounded-md border border-amber/15 bg-black/30 px-2.5 py-1.5 font-sans text-xs text-cream outline-none transition placeholder:text-dim focus:border-amber"
                  />
                  <button
                    type="submit"
                    disabled={!newChannelUrl.trim()}
                    className="rounded-md bg-amber px-3 py-1.5 font-mono text-[11px] font-medium text-[#120e0b] transition hover:brightness-110 disabled:opacity-40 cursor-pointer"
                  >
                    Add
                  </button>
                </div>
                {channelFormError && (
                  <p className="font-mono text-[10px] text-fire">{channelFormError}</p>
                )}
              </form>
            )}

            <ul className="flex flex-col gap-1.5">
              {allTracks.map((t, i) => {
                const active = playing.kind === "track" && playing.trackIndex === i;
                const isCustom = i >= TRACKS.length;
                return (
                  <li key={t.id} className="relative group">
                    <button
                      onClick={() => goToTrack(i)}
                      className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer ${
                        active
                          ? "border-amber/30 bg-amber/12 text-amber"
                          : "border-transparent bg-white/[0.02] text-cream/85 hover:border-amber/15 hover:bg-white/[0.05] hover:text-cream"
                      }`}
                    >
                      <div
                        className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg border ${
                          active
                            ? "border-amber/30 bg-amber/15 text-amber"
                            : "border-white/5 bg-black/40 text-dim"
                        }`}
                      >
                        <Radio className="h-4 w-4" />
                      </div>
                      <span className="min-w-0 flex-1 pr-6">
                        <span className="block truncate font-sans text-sm font-medium">
                          {t.title}
                        </span>
                        <span className="block truncate font-mono text-[10px] uppercase tracking-widest text-dim">
                          {t.artist}
                        </span>
                      </span>
                      {active && isPlaying && (
                        <span className="flex h-3 items-end gap-[2px] pr-1" aria-hidden="true">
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
                      )}
                    </button>
                    {isCustom && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (playing.kind === "track" && playing.trackIndex === i) {
                            stopMusic();
                          } else if (playing.kind === "track" && playing.trackIndex > i) {
                            setPlaying({ kind: "track", trackIndex: playing.trackIndex - 1 });
                          }
                          setSettings((s) => ({
                            ...s,
                            customChannels: (s.customChannels || []).filter((c) => c.id !== t.id),
                          }));
                        }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 rounded p-1 text-dim hover:text-fire transition-all cursor-pointer"
                        title="Remove custom station"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      ) : tab === "ambience" ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex items-center justify-between px-5 pt-4">
            <div className="font-mono text-[10px] uppercase tracking-[0.28em] text-dim">
              soundscape mixer
            </div>
            <button
              onClick={() => {
                ambience.resume();
                setSettings((s) => ({ ...s, ambientMuted: !s.ambientMuted }));
              }}
              className={`rounded-md border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer ${
                settings.ambientMuted
                  ? "border-white/10 text-dim"
                  : "border-amber/30 bg-amber/10 text-amber"
              }`}
            >
              {settings.ambientMuted ? "muted" : "active"}
            </button>
          </div>

          {/* Quick Soundscape Presets */}
          <div className="px-5 pt-3">
            <div className="flex flex-wrap gap-1.5">
              {SOUNDSCAPE_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  onClick={() => {
                    ambience.resume();
                    setSettings((s) => ({
                      ...s,
                      ambientMuted: false,
                      ambience: preset.levels,
                    }));
                  }}
                  className="rounded-lg border border-amber/15 bg-white/[0.03] px-2.5 py-1 font-mono text-[10px] text-cream/80 transition hover:border-amber/35 hover:bg-amber/10 hover:text-amber cursor-pointer"
                >
                  {preset.name}
                </button>
              ))}
              <button
                onClick={() =>
                  setSettings((s) => ({
                    ...s,
                    ambience: { rain: 0, fire: 0, mumbling: 0, wind: 0, vinyl: 0, cafe: 0 },
                  }))
                }
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2 py-1 font-mono text-[10px] text-dim transition hover:text-cream cursor-pointer"
                title="Clear all ambience"
              >
                <RotateCcw className="h-2.5 w-2.5" />
                reset
              </button>
            </div>
          </div>

          <div className="mt-3 min-h-0 flex-1 overflow-y-auto px-5 pb-5">
            <ul className="flex flex-col gap-3">
              {AMBIENCE_ITEMS.map(({ key, label, Icon }) => {
                const level = settings.ambience[key];
                return (
                  <li
                    key={key}
                    className={`rounded-xl border px-3.5 py-3 transition-colors ${
                      level > 0 && !settings.ambientMuted
                        ? "border-amber/25 bg-amber/[0.06]"
                        : "border-amber/10 bg-black/25"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <button
                        onClick={() => {
                          ambience.resume();
                          setSettings((s) => ({
                            ...s,
                            ambientMuted: false,
                            ambience: { ...s.ambience, [key]: level > 0 ? 0 : 45 },
                          }));
                        }}
                        className="flex items-center gap-2.5 text-left cursor-pointer"
                      >
                        <Icon
                          className={`h-4 w-4 transition-colors ${
                            level > 0 ? "text-amber" : "text-dim"
                          }`}
                        />
                        <span className="font-sans text-sm text-cream">{label}</span>
                      </button>
                      <span className="font-mono text-[11px] tabular-nums text-dim">{level}%</span>
                    </div>
                    <div className="mt-2.5 flex items-center gap-2.5">
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={level}
                        onChange={(e) => {
                          ambience.resume();
                          setSettings((s) => ({
                            ...s,
                            ambientMuted: false,
                            ambience: { ...s.ambience, [key]: parseInt(e.target.value, 10) },
                          }));
                        }}
                        className="flex-1"
                        aria-label={`${label} volume`}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      ) : tab === "lounge" ? (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 py-4 space-y-5">
          {/* Scene selector */}
          <div>
            <div className="mb-2.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.28em] text-dim">
              <ImageIcon className="h-3 w-3" />
              <span>lounge room</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {SCENES.map((sc, idx) => {
                const selected = settings.scene === sc.id;
                return (
                  <button
                    key={sc.id}
                    onClick={() => setSettings((s) => ({ ...s, scene: sc.id }))}
                    className={`group overflow-hidden rounded-xl border text-left transition-all cursor-pointer ${
                      idx === 0 ? "col-span-2" : ""
                    } ${
                      selected
                        ? "border-amber/60 ring-1 ring-amber/30 bg-amber/10"
                        : "border-white/10 bg-black/30 hover:border-amber/30"
                    }`}
                  >
                    <div
                      className={`relative w-full overflow-hidden ${idx === 0 ? "h-24" : "h-16"}`}
                    >
                      <img
                        src={`${import.meta.env.BASE_URL}${sc.image}`}
                        alt={sc.name}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                    </div>
                    <div className="p-2">
                      <div className="font-sans text-xs font-medium text-cream">{sc.name}</div>
                      <div className="truncate font-mono text-[9px] text-dim">{sc.subtitle}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Color theme */}
          <div>
            <div className="mb-2.5 font-mono text-[10px] uppercase tracking-[0.28em] text-dim">
              atmosphere palette
            </div>
            <div className="grid grid-cols-2 gap-2">
              {THEME_ITEMS.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setSettings((s) => ({ ...s, theme: t.id }))}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left font-mono text-[11px] transition-colors cursor-pointer ${
                    settings.theme === t.id
                      ? "border-amber/40 bg-amber/12 text-amber"
                      : "border-white/5 bg-black/30 text-cream/70 hover:border-amber/20 hover:text-cream"
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/20"
                    style={{ backgroundColor: t.swatch }}
                  />
                  <span className="truncate">{t.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* FX toggles */}
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.28em] text-dim">
                visual layers
              </span>
              <button
                onClick={() => {
                  const allOn = Object.values(settings.effects).every(Boolean);
                  const val = !allOn;
                  setSettings((s) => ({
                    ...s,
                    effects: { crt: val, glow: val, particles: val, visualizer: val },
                  }));
                }}
                className="rounded px-2 py-0.5 font-mono text-[10px] text-amber/80 hover:bg-amber/10 cursor-pointer"
              >
                {Object.values(settings.effects).every(Boolean) ? "all on" : "enable all"}
              </button>
            </div>
            <ul className="flex flex-col gap-2">
              {EFFECT_ITEMS.map(({ key, label, desc, Icon }) => {
                const enabled = settings.effects[key];
                return (
                  <li key={key}>
                    <button
                      onClick={() =>
                        setSettings((s) => ({
                          ...s,
                          effects: { ...s.effects, [key]: !enabled },
                        }))
                      }
                      className="flex w-full items-center justify-between rounded-xl border border-amber/10 bg-black/25 px-3.5 py-2.5 text-left transition hover:border-amber/25 cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <Icon className={`h-4 w-4 ${enabled ? "text-amber" : "text-dim"}`} />
                        <div>
                          <div className="font-sans text-sm text-cream">{label}</div>
                          <div className="font-mono text-[10px] text-dim">{desc}</div>
                        </div>
                      </div>
                      <div
                        className={`relative h-5 w-9 rounded-full transition-colors ${
                          enabled ? "bg-amber/45" : "bg-white/10"
                        }`}
                      >
                        <div
                          className={`absolute top-0.5 h-4 w-4 rounded-full shadow transition-all ${
                            enabled ? "left-[18px] bg-amber" : "left-0.5 bg-cream/60"
                          }`}
                        />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Shortcuts cheat sheet */}
          <div className="rounded-xl border border-amber/10 bg-black/25 px-4 py-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.28em] text-dim">
              keyboard shortcuts
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-y-2 gap-x-3 font-mono text-[11px] text-cream/75">
              {[
                ["Space", "Start / Pause"],
                ["Z", "Zen mode"],
                ["M", "Lounge panel"],
                ["N", "Next radio"],
                ["A", "Mute ambience"],
                ["F", "Fullscreen"],
                ["Esc", "Back / End"],
              ].map(([k, label]) => (
                <div key={k} className="flex items-center gap-2">
                  <kbd className="rounded border border-amber/20 bg-black/40 px-1.5 py-0.5 text-[10px] text-amber">
                    {k}
                  </kbd>
                  <span className="truncate text-[10px] text-cream/70">{label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col px-5 py-4">
          <div className="flex items-center justify-between">
            <div className="font-mono text-[10px] uppercase tracking-[0.28em] text-dim">
              focus summary
            </div>
            <button
              onClick={onOpenReceipt}
              className="rounded-md border border-amber/25 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-amber hover:bg-amber/10 transition-colors cursor-pointer"
            >
              open receipt
            </button>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-amber/12 bg-black/25 p-3 text-center">
              <div className="font-mono text-xl font-bold tabular-nums text-cream">
                {history.length}
              </div>
              <div className="mt-0.5 font-mono text-[9px] uppercase tracking-widest text-dim">
                sessions
              </div>
            </div>
            <div className="rounded-xl border border-amber/12 bg-black/25 p-3 text-center">
              <div className="font-mono text-xl font-bold tabular-nums text-amber">
                {todayMinutes}m
              </div>
              <div className="mt-0.5 font-mono text-[9px] uppercase tracking-widest text-dim">
                today
              </div>
            </div>
            <div className="rounded-xl border border-amber/12 bg-black/25 p-3 text-center">
              <div className="font-mono text-xl font-bold tabular-nums text-amber">
                {Math.round((totalMinutes / 60) * 10) / 10}h
              </div>
              <div className="mt-0.5 font-mono text-[9px] uppercase tracking-widest text-dim">
                total
              </div>
            </div>
          </div>

          <div className="mt-5 font-mono text-[10px] uppercase tracking-[0.28em] text-dim">
            recent sessions
          </div>
          {history.length === 0 ? (
            <div className="mt-6 text-center font-serif text-base italic text-dim">
              Complete a focus block to start logging.
            </div>
          ) : (
            <ul className="mt-3 min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
              {history.slice(0, 25).map((log, i) => (
                <li
                  key={`${log.timestamp}-${i}`}
                  className="rounded-xl border border-amber/10 bg-black/20 px-3.5 py-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-sans text-sm text-cream">{log.task}</div>
                      <div className="font-mono text-[10px] text-dim">
                        {new Date(log.timestamp).toLocaleDateString()} ·{" "}
                        {new Date(log.timestamp).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </div>
                    </div>
                    <div className="font-mono text-xs tabular-nums text-amber">
                      {log.durationMinutes}m
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </aside>
  );
}
