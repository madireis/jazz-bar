import { useState } from "react";
import type { SessionLog } from "@/lib/jazzbar/storage";

interface ReceiptModalProps {
  open: boolean;
  onClose: () => void;
  history: SessionLog[];
  groove: number;
  onClearHistory: () => void;
}

export default function ReceiptModal({
  open,
  onClose,
  history,
  groove,
  onClearHistory,
}: ReceiptModalProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  if (!open) return null;

  const todayStr = new Date().toDateString();
  const todayMinutes = history
    .filter((l) => new Date(l.timestamp).toDateString() === todayStr)
    .reduce((a, b) => a + b.durationMinutes, 0);
  const totalMinutes = history.reduce((a, b) => a + b.durationMinutes, 0);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4 pointer-events-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[85vh] w-full max-w-sm overflow-hidden rounded-xl border border-amber/20 bg-[#120e0b] shadow-2xl flex flex-col"
      >
        <button
          onClick={onClose}
          className="absolute right-4 top-4 text-cream/50 hover:text-amber transition-colors z-10"
          aria-label="Close receipt"
        >
          ✕
        </button>

        <div className="border-b border-dashed border-amber/20 p-6 pb-4 text-center shrink-0">
          <div className="font-mono text-[10px] uppercase tracking-[0.35em] text-dim">
            ~ jazz bar lounge ~
          </div>
          <h2 className="mt-1 font-mono text-xl text-amber tracking-[0.2em] uppercase">
            Session Receipt
          </h2>
          <p className="mt-1 text-xs text-dim">
            {todayMinutes > 0
              ? `${todayMinutes}m focused today · ${groove} groove`
              : "Thank you for visiting"}
          </p>
        </div>

        <div className="overflow-y-auto p-6 font-mono text-sm text-cream/90 flex-1">
          {history.length === 0 ? (
            <p className="text-center italic text-dim">No sessions on record yet.</p>
          ) : (
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-amber/10 text-xs text-dim">
                  <th className="pb-2 font-normal">Date</th>
                  <th className="pb-2 font-normal">Task</th>
                  <th className="pb-2 text-right font-normal">Time</th>
                </tr>
              </thead>
              <tbody>
                {history.map((log, i) => (
                  <tr
                    key={`${log.timestamp}-${i}`}
                    className="border-b border-amber/5 last:border-0 group"
                  >
                    <td className="py-3 text-xs text-dim group-hover:text-cream/70 transition-colors whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                      })}
                    </td>
                    <td
                      className="py-3 pr-4 truncate max-w-[140px] group-hover:text-amber transition-colors"
                      title={log.task}
                    >
                      {log.task}
                    </td>
                    <td className="py-3 text-right text-amber group-hover:brightness-125 transition-colors">
                      {log.durationMinutes}m
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="bg-[#0a0806] p-4 font-mono text-xs border-t border-dashed border-amber/20 flex justify-between items-center shrink-0">
          <div className="text-dim">
            <div className="uppercase tracking-wider">Sessions</div>
            <div className="text-cream text-sm mt-0.5">{history.length}</div>
          </div>
          <div className="text-center text-dim">
            <div className="uppercase tracking-wider">Deep Work</div>
            <div className="text-amber text-sm mt-0.5">{totalMinutes}m</div>
          </div>
          {history.length > 0 && (
            <button
              onClick={() => {
                if (!confirmClear) {
                  setConfirmClear(true);
                  window.setTimeout(() => setConfirmClear(false), 3000);
                } else {
                  onClearHistory();
                  setConfirmClear(false);
                }
              }}
              className="rounded px-2 py-1 text-[10px] uppercase tracking-wider text-dim hover:text-fire transition-colors"
              title="Clear session log"
            >
              {confirmClear ? "confirm?" : "clear"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
