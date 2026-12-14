import { useState } from "react";
import { X, Trash2, Flame } from "lucide-react";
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
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  const formattedTotal = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4 pointer-events-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[85vh] w-full max-w-sm overflow-hidden rounded-2xl border border-amber/20 bg-background/95 shadow-[0_24px_64px_rgba(0,0,0,0.8)] flex flex-col"
      >
        <button
          onClick={onClose}
          className="absolute right-3.5 top-3.5 rounded-lg p-1.5 text-cream/50 hover:bg-amber/10 hover:text-amber transition-colors z-10 cursor-pointer"
          aria-label="Close receipt"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="border-b border-dashed border-amber/20 p-6 pb-4 text-center shrink-0">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber/15 bg-amber/5 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.25em] text-amber/80">
            <Flame className="h-3 w-3" />
            groove #{groove}
          </div>
          <h2
            id="receipt-title"
            className="mt-2 font-mono text-lg font-semibold text-amber tracking-[0.22em] uppercase"
          >
            Session Receipt
          </h2>
          <p className="mt-1 font-mono text-[11px] text-dim">
            {todayMinutes > 0
              ? `${todayMinutes}m focused today · keep the rhythm`
              : "Midnight lounge ledger"}
          </p>
        </div>

        <div className="overflow-y-auto p-6 font-mono text-sm text-cream/90 flex-1">
          {history.length === 0 ? (
            <div className="py-6 text-center">
              <p className="font-serif text-base italic text-cream/70">The tab is clean tonight.</p>
              <p className="mt-1 font-mono text-[11px] text-dim">
                Finish a focus block to print your first line.
              </p>
            </div>
          ) : (
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-amber/15 text-[10px] uppercase tracking-widest text-dim">
                  <th className="pb-2 font-normal">Date</th>
                  <th className="pb-2 font-normal">Item</th>
                  <th className="pb-2 text-right font-normal">Mins</th>
                </tr>
              </thead>
              <tbody>
                {history.map((log, i) => (
                  <tr
                    key={`${log.timestamp}-${i}`}
                    className="border-b border-dashed border-amber/10 last:border-0 group"
                  >
                    <td className="py-2.5 text-xs text-dim group-hover:text-cream/75 transition-colors whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                      })}
                    </td>
                    <td
                      className="py-2.5 pr-3 truncate max-w-[155px] text-xs group-hover:text-amber transition-colors"
                      title={log.task}
                    >
                      {log.task}
                    </td>
                    <td className="py-2.5 text-right text-xs text-amber tabular-nums">
                      {log.durationMinutes}m
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="bg-[#0a0806]/90 px-5 py-4 font-mono text-xs border-t border-dashed border-amber/20 flex justify-between items-center shrink-0">
          <div className="text-dim">
            <div className="text-[10px] uppercase tracking-wider">Sessions</div>
            <div className="text-cream text-sm font-medium mt-0.5 tabular-nums">
              {history.length}
            </div>
          </div>
          <div className="text-center text-dim">
            <div className="text-[10px] uppercase tracking-wider">Deep Work</div>
            <div className="text-amber text-sm font-medium mt-0.5 tabular-nums">
              {formattedTotal}
            </div>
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
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[10px] uppercase tracking-wider transition-colors cursor-pointer ${
                confirmClear
                  ? "bg-fire/15 text-fire border border-fire/30"
                  : "text-dim hover:text-fire"
              }`}
              title="Clear session log"
            >
              <Trash2 className="h-3 w-3" />
              {confirmClear ? "confirm?" : "clear"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
