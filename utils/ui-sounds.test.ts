import { describe, expect, test } from "bun:test";
import {
  UI_SOUND_NAMES,
  canUseWebAudio,
  playUiSound,
  uiSoundPlan,
} from "./ui-sounds";

describe("ui sounds", () => {
  test("defines a plan for every named cue", () => {
    for (const name of UI_SOUND_NAMES) {
      const plan = uiSoundPlan(name);
      expect(plan.length).toBeGreaterThan(0);
      for (const step of plan) {
        expect(step.gain).toBeLessThan(0.05);
        expect(step.duration).toBeLessThan(0.2);
      }
    }
  });

  test("stays silent when disabled or when Web Audio is unavailable", async () => {
    expect(await playUiSound("click", false)).toBe(false);
    if (!canUseWebAudio()) {
      expect(await playUiSound("click", true)).toBe(false);
    }
  });
});
