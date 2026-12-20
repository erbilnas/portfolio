export const SNOW_DPR_CAP = 1.5;
export const SNOW_MOBILE_MAX_WIDTH = 768;
export const SNOW_DESKTOP_FLAKE_COUNT = 26;
export const SNOW_MOBILE_FLAKE_COUNT = 14;
export const SNOW_MOBILE_FRAME_MS = 1000 / 30;
export const SNOW_FRAME_BASE_MS = 1000 / 60;

export function snowDevicePixelRatio(devicePixelRatio: number) {
  return Math.min(devicePixelRatio || 1, SNOW_DPR_CAP);
}

export function snowFlakeCount(viewportWidth: number) {
  return viewportWidth < SNOW_MOBILE_MAX_WIDTH
    ? SNOW_MOBILE_FLAKE_COUNT
    : SNOW_DESKTOP_FLAKE_COUNT;
}

export function snowUsesMobileThrottle(viewportWidth: number) {
  return viewportWidth < SNOW_MOBILE_MAX_WIDTH;
}

export function snowMotionStep(elapsedMs: number) {
  if (elapsedMs <= 0) {
    return 1;
  }
  return Math.min(elapsedMs / SNOW_FRAME_BASE_MS, 3);
}
