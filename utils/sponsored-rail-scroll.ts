export const RAIL_ITEM_COMFORT_PX = 12;

export function railItemScrollDelta(
  railLeft: number,
  railRight: number,
  itemLeft: number,
  itemRight: number,
  comfortPx = RAIL_ITEM_COMFORT_PX,
): number {
  const visibleLeft = railLeft + comfortPx;
  const visibleRight = railRight - comfortPx;
  if (itemLeft >= visibleLeft && itemRight <= visibleRight) {
    return 0;
  }
  if (itemLeft < visibleLeft) {
    return itemLeft - visibleLeft;
  }
  if (itemRight > visibleRight) {
    return itemRight - visibleRight;
  }
  return 0;
}
