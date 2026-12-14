interface VinylTurntableProps {
  playing: boolean;
  loading: boolean;
  stationTitle: string;
}

export default function VinylTurntable({ playing, loading, stationTitle }: VinylTurntableProps) {
  return (
    <div className="relative mx-auto mt-3 flex h-44 w-56 items-center justify-center rounded-2xl border border-amber/15 bg-black/35 p-3 shadow-inner select-none">
      {/* Subtle plinth wood/brass highlight */}
      <div className="relative flex h-36 w-36 items-center justify-center rounded-full bg-black/70 shadow-[0_12px_32px_rgba(0,0,0,0.8)] ring-1 ring-amber/15">
        {/* Spinning Vinyl Disc */}
        <div
          className={`turntable-disc ${playing ? "playing" : ""} relative flex h-[138px] w-[138px] items-center justify-center rounded-full`}
          style={{
            background:
              "conic-gradient(from 30deg, #111 0deg, #1f1c19 42deg, #0d0c0b 90deg, #221e1b 135deg, #100f0e 190deg, #1f1b18 245deg, #0e0d0c 310deg, #111 360deg)",
          }}
        >
          {/* Grooves */}
          <div className="pointer-events-none absolute inset-[6px] rounded-full border border-white/[0.04]" />
          <div className="pointer-events-none absolute inset-[14px] rounded-full border border-white/[0.05]" />
          <div className="pointer-events-none absolute inset-[22px] rounded-full border border-white/[0.04]" />
          <div className="pointer-events-none absolute inset-[30px] rounded-full border border-white/[0.05]" />
          <div className="pointer-events-none absolute inset-[38px] rounded-full border border-white/[0.04]" />

          {/* Center Label */}
          <div className="relative flex h-14 w-14 flex-col items-center justify-center rounded-full border border-amber/40 bg-gradient-to-br from-amber/90 via-gold/85 to-amber/70 px-1.5 text-center shadow-md">
            <span className="truncate max-w-[44px] font-mono text-[7px] font-bold uppercase tracking-wider text-black/85">
              {stationTitle === "Pick a station" ? "JAZZ" : stationTitle}
            </span>
            <span className="mt-0.5 font-mono text-[6px] uppercase tracking-widest text-black/60">
              33⅓ rpm
            </span>
            {/* Spindle hole */}
            <div className="mt-1 h-2 w-2 rounded-full bg-[#120e0b] ring-1 ring-black/40" />
          </div>
        </div>

        {loading && (
          <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/45 backdrop-blur-[2px]">
            <div className="h-7 w-7 animate-spin rounded-full border-2 border-amber/25 border-t-amber" />
          </div>
        )}
      </div>

      {/* Articulated Tonearm */}
      <div
        className={`pointer-events-none absolute right-4 top-3 origin-[22px_10px] transition-transform duration-700 ease-out ${
          playing ? "rotate-[22deg]" : "rotate-[-4deg]"
        }`}
      >
        {/* Pivot base */}
        <div className="ml-3 h-5 w-5 rounded-full border border-amber/35 bg-gradient-to-b from-zinc-600 to-zinc-900 shadow-md" />
        {/* Arm wand */}
        <div className="mx-auto -mt-1 h-20 w-[3px] rounded-full bg-gradient-to-b from-zinc-300 via-zinc-400 to-zinc-500 shadow" />
        {/* Headshell */}
        <div className="mx-auto -mt-0.5 h-4 w-2.5 -rotate-12 rounded-sm border border-amber/40 bg-zinc-800 shadow" />
      </div>

      {/* Status LED */}
      <div className="absolute bottom-2.5 left-3 flex items-center gap-1.5">
        <span
          className={`h-1.5 w-1.5 rounded-full transition-colors ${
            playing ? "bg-amber shadow-[0_0_8px_rgba(var(--amber-rgb),0.9)]" : "bg-cream/20"
          }`}
        />
        <span className="font-mono text-[9px] uppercase tracking-widest text-dim">
          {loading ? "sync" : playing ? "live" : "idle"}
        </span>
      </div>
    </div>
  );
}
