import { useEffect } from "react";
import type { JazzbarSettings } from "@/lib/jazzbar/storage";

export function useEnvironmentSync(
  setSettings: React.Dispatch<React.SetStateAction<JazzbarSettings>>,
) {
  useEffect(() => {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 5000);

    const syncEnvironment = async () => {
      try {
        const hour = new Date().getHours();
        const isNight = hour >= 19 || hour <= 5;

        if (isNight) {
          setSettings((s) => (s.theme === "classic" ? { ...s, theme: "midnight" } : s));
        }

        const ipRes = await fetch("https://ipapi.co/json/", { signal: controller.signal });
        if (!ipRes.ok) return;
        const loc = (await ipRes.json()) as { latitude?: number; longitude?: number };
        if (typeof loc.latitude !== "number" || typeof loc.longitude !== "number") return;

        const weatherRes = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}&current=precipitation`,
          { signal: controller.signal },
        );
        if (!weatherRes.ok) return;
        const weather = (await weatherRes.json()) as { current?: { precipitation?: number } };
        const isRaining = (weather.current?.precipitation ?? 0) > 0;

        if (isRaining) {
          setSettings((s) => {
            if (s.ambience.rain !== 0) return s;
            return {
              ...s,
              ambience: { ...s.ambience, rain: 60 },
              ambientMuted: false,
            };
          });
        }
      } catch {
        // Silent fallback if offline, blocked, or timed out
      } finally {
        window.clearTimeout(timeoutId);
      }
    };

    syncEnvironment();

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [setSettings]);
}
