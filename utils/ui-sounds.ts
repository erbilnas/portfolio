export const UI_SOUND_NAMES = [
  "click",
  "theme",
  "palette",
  "key",
  "unlock",
] as const;

export type UiSoundName = (typeof UI_SOUND_NAMES)[number];

type AudioContextCtor = typeof AudioContext;

interface ToneStep {
  frequency: number;
  duration: number;
  gain: number;
  type?: OscillatorType;
  delay?: number;
}

const SOUND_TONES: Record<UiSoundName, ToneStep[]> = {
  click: [{ frequency: 1240, duration: 0.028, gain: 0.028, type: "triangle" }],
  theme: [
    { frequency: 523.25, duration: 0.07, gain: 0.03, type: "sine" },
    { frequency: 659.25, duration: 0.09, gain: 0.026, type: "sine", delay: 0.05 },
  ],
  palette: [
    { frequency: 392, duration: 0.05, gain: 0.024, type: "sine" },
    { frequency: 587.33, duration: 0.08, gain: 0.022, type: "sine", delay: 0.04 },
  ],
  key: [{ frequency: 1680, duration: 0.016, gain: 0.016, type: "square" }],
  unlock: [
    { frequency: 392, duration: 0.08, gain: 0.03, type: "sine" },
    { frequency: 523.25, duration: 0.09, gain: 0.028, type: "sine", delay: 0.07 },
    { frequency: 783.99, duration: 0.14, gain: 0.026, type: "sine", delay: 0.14 },
  ],
};

let audioContext: AudioContext | null = null;

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === "undefined") return null;
  const ctor =
    window.AudioContext ||
    (window as Window & { webkitAudioContext?: AudioContextCtor })
      .webkitAudioContext;
  return ctor ?? null;
}

export function canUseWebAudio(): boolean {
  return getAudioContextCtor() !== null;
}

/** Lazy AudioContext. Call only from a user gesture. */
export function getUiAudioContext(): AudioContext | null {
  const Ctor = getAudioContextCtor();
  if (!Ctor) return null;
  if (!audioContext) {
    audioContext = new Ctor();
  }
  return audioContext;
}

export function resetUiAudioContextForTests() {
  audioContext = null;
}

function playTone(ctx: AudioContext, step: ToneStep, startAt: number) {
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = step.type ?? "sine";
  oscillator.frequency.setValueAtTime(step.frequency, startAt);
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(step.gain, startAt + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + step.duration);
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(startAt);
  oscillator.stop(startAt + step.duration + 0.01);
}

export async function playUiSound(
  name: UiSoundName,
  enabled: boolean,
): Promise<boolean> {
  if (!enabled) return false;
  const ctx = getUiAudioContext();
  if (!ctx) return false;

  try {
    if (ctx.state === "suspended") {
      await ctx.resume();
    }
    const now = ctx.currentTime;
    for (const step of SOUND_TONES[name]) {
      playTone(ctx, step, now + (step.delay ?? 0));
    }
    return true;
  } catch {
    return false;
  }
}

export function uiSoundPlan(name: UiSoundName): ToneStep[] {
  return SOUND_TONES[name];
}
