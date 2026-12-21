/** SSR markup and a component's first client render must ignore stored motion prefs. */
export function reducedMotionForHydration(
  clientReady: boolean,
  reducedMotion: boolean,
): boolean {
  return clientReady && reducedMotion;
}
