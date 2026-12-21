/** Geometry helpers for a clockwise rounded-rect stroke that starts at top center. */

export function clampRadius(width: number, height: number, radius: number) {
  return Math.max(0, Math.min(radius, width / 2, height / 2));
}

export function roundedRectPerimeter(
  width: number,
  height: number,
  radius: number,
) {
  if (width <= 0 || height <= 0) return 0;
  const r = clampRadius(width, height, radius);
  return 2 * (width + height - 2 * r) + 2 * Math.PI * r;
}

export function roundedRectProgressPath(
  width: number,
  height: number,
  radius: number,
  inset = 1,
) {
  const w = Math.max(0, width - inset * 2);
  const h = Math.max(0, height - inset * 2);
  if (w <= 0 || h <= 0) return "";

  const r = clampRadius(w, h, radius);
  const x = inset;
  const y = inset;
  const right = x + w;
  const bottom = y + h;
  const cx = x + w / 2;

  return [
    `M ${cx} ${y}`,
    `H ${right - r}`,
    `A ${r} ${r} 0 0 1 ${right} ${y + r}`,
    `V ${bottom - r}`,
    `A ${r} ${r} 0 0 1 ${right - r} ${bottom}`,
    `H ${x + r}`,
    `A ${r} ${r} 0 0 1 ${x} ${bottom - r}`,
    `V ${y + r}`,
    `A ${r} ${r} 0 0 1 ${x + r} ${y}`,
    `H ${cx}`,
  ].join(" ");
}

export function strokeDashOffset(perimeter: number, progress: number) {
  const clamped = Math.min(1, Math.max(0, progress));
  return perimeter * (1 - clamped);
}
