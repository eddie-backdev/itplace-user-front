import type { Platform } from '../../../types';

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

export const getBuildingAddressKey = (platform: Platform): string | null => {
  const normalize = (value: string) => value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('ko-KR').replace(/(^|\s)경기(?=\s|$)/g, '$1경기도');
  const roadAddress = platform.roadAddress ? normalize(platform.roadAddress) : '';
  if (!roadAddress) return null;
  const match = roadAddress.match(/^(.*?)([가-힣a-z0-9·.-]+(?:대로|로|길)(?:\s+\d+번길)?)\s+(?:(지하)\s*)?(\d+(?:-\d+)?)(?=$|\s|,)/i);
  if (!match) return null;
  const structuredLocality = [platform.city, platform.town, platform.legalDong]
    .map((part) => part ? normalize(part) : '')
    .filter(Boolean);
  const locality = normalize(match[1]) || (structuredLocality.length >= 2 ? structuredLocality.join(' ') : '');
  if (!locality) return null;
  const remainder = roadAddress.slice(match[0].length);
  const basement = Boolean(match[3]) || /^\s*지하(?=$|[\s,])/i.test(remainder);
  const buildingBlock = remainder.match(/(?:^|[\s,])((?:\d{1,4}|[a-z가-힣])동)(?=$|[\s,])/i)?.[1] ?? '';
  return JSON.stringify([locality, normalize(match[2]), match[4], basement, buildingBlock]);
};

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
