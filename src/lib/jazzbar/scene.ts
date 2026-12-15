import type { SceneId } from "./storage";

export const STAGE_COUNT = 5;
export const STAGE_INTERVAL_MS = 8 * 60 * 1000; // advance every 8 min

export function stageForElapsed(elapsedMs: number): number {
  return Math.min(STAGE_COUNT - 1, Math.floor(elapsedMs / STAGE_INTERVAL_MS));
}

export interface ScenePreset {
  id: SceneId;
  name: string;
  subtitle: string;
  image: string;
  video?: string;
}

export const SCENES: ScenePreset[] = [
  {
    id: "live-bar",
    name: "Live Jazz Bar",
    subtitle: "Animated band, bartender, whiskey & cigars",
    image: "scenes/live-bar.jpg",
    video: "scenes/live-bar.mp4",
  },
  {
    id: "lounge",
    name: "After Hours",
    subtitle: "Quiet stage, fireplace & rain",
    image: "scenes/lounge.jpg",
  },
  {
    id: "rain-booth",
    name: "Rainy Window Booth",
    subtitle: "Corner booth, turntable & espresso",
    image: "scenes/rain-booth.jpg",
  },
];
