interface ScreenPoint {
  x: number;
  y: number;
}

interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export const getMarkerChoicePlacement = (
  anchor: Rect,
  mapBounds: Rect,
  viewportWidth: number,
  viewportHeight: number,
  sheetBottomInset: number,
  menuWidth: number,
  menuHeight: number
) => {
  const margin = 8;
  const leftBound = Math.max(mapBounds.left + margin, margin);
  const rightBound = Math.min(mapBounds.right - margin, viewportWidth - margin);
  const topBound = Math.max(mapBounds.top + margin, margin);
  const bottomBound = Math.min(mapBounds.bottom, viewportHeight - sheetBottomInset - margin);
  const width = Math.max(1, Math.min(menuWidth, rightBound - leftBound));
  const height = Math.max(1, Math.min(menuHeight, bottomBound - topBound));
  const left = Math.max(
    leftBound,
    Math.min(anchor.left + anchor.width / 2 - width / 2, rightBound - width)
  );
  const top = Math.max(topBound, Math.min(anchor.top - height - margin, bottomBound - height));
  return { left, top, width, height };
};

export const groupPlatformsByScreenOverlap = <T>(
  items: T[],
  pointFor: (item: T) => ScreenPoint | null,
  width: number,
  height: number,
  clearance = 2
): T[][] => {
  const points = items.map(pointFor);
  const cellSize = Math.max(width, height) + clearance;
  const groups: { point: ScreenPoint | null; items: T[] }[] = [];
  const buckets = new Map<string, number[]>();
  const ordered = items
    .map((item, index) => ({ item, index, point: points[index] }))
    .sort(
      (first, second) =>
        (first.point?.x ?? Infinity) - (second.point?.x ?? Infinity) ||
        (first.point?.y ?? Infinity) - (second.point?.y ?? Infinity) ||
        first.index - second.index
    );

  ordered.forEach(({ item, point }) => {
    if (!point) {
      groups.push({ point: null, items: [item] });
      return;
    }
    const cellX = Math.floor(point.x / cellSize);
    const cellY = Math.floor(point.y / cellSize);
    let nearestIndex = -1;
    let nearestDistance = Infinity;
    for (let x = cellX - 1; x <= cellX + 1; x += 1) {
      for (let y = cellY - 1; y <= cellY + 1; y += 1) {
        buckets.get(`${x}:${y}`)?.forEach((groupIndex) => {
          const leader = groups[groupIndex].point;
          if (
            !leader ||
            Math.abs(point.x - leader.x) >= width + clearance ||
            Math.abs(point.y - leader.y) >= height + clearance
          )
            return;
          const distance = (point.x - leader.x) ** 2 + (point.y - leader.y) ** 2;
          if (distance < nearestDistance) {
            nearestIndex = groupIndex;
            nearestDistance = distance;
          }
        });
      }
    }
    if (nearestIndex >= 0) {
      groups[nearestIndex].items.push(item);
      return;
    }
    const groupIndex = groups.push({ point, items: [item] }) - 1;
    const key = `${cellX}:${cellY}`;
    const bucket = buckets.get(key);
    if (bucket) bucket.push(groupIndex);
    else buckets.set(key, [groupIndex]);
  });
  return groups.map(({ items: groupItems }) => groupItems);
};
