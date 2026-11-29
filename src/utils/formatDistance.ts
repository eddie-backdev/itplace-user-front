export const formatDistance = (distance: number): string | null => {
  if (!Number.isFinite(distance) || distance < 0) return null;
  return distance < 1 ? `${Math.round(distance * 1000)}m` : `${distance.toFixed(1)}km`;
};
