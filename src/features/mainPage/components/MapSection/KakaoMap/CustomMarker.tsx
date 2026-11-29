import React from 'react';
import { getImageFallbackText, normalizeImageSrc } from '../../../../../utils/image';
import { CUSTOM_MARKER_METRICS, type CustomMarkerMode } from './markerMetrics';
import type { Platform } from '../../../types';
import { formatDistance } from '../../../../../utils/formatDistance';

interface CustomMarkerProps {
  imageUrl?: string;
  name?: string;
  isSelected?: boolean;
  distance?: number; // 거리 추가 (미터 단위)
  mode?: CustomMarkerMode;
  offsetX?: number;
  offsetY?: number;
  overlapPlatforms?: Platform[];
}

const CustomMarker: React.FC<CustomMarkerProps> = ({
  imageUrl,
  name,
  isSelected = false,
  mode = 'full',
  offsetX = 0,
  offsetY = 0,
  overlapPlatforms = [],
}) => {
  const normalizedImageUrl = normalizeImageSrc(imageUrl);
  const displayName = name || '가맹점';
  const fallbackLabel = getImageFallbackText(displayName);
  const isCompact = mode === 'compact';
  const overlapCount = overlapPlatforms.length;
  const { width, height, imageSize } = CUSTOM_MARKER_METRICS[mode];
  const bubbleSize = width;
  const center = width / 2;
  const tipY = height - 1;
  const outerRadius = center - 2;
  const tailShoulderY = bubbleSize - Math.max(9, Math.round(bubbleSize * 0.18));
  const tailHalfWidth = Math.max(5, Math.round(bubbleSize * 0.12));
  const accentColor = isSelected ? '#6154D9' : '#A3ABB5';

  return (
    <div className="relative inline-block" data-marker-group="true">
      <button
        type="button"
        aria-label={
          overlapCount > 1
            ? `${overlapCount}개 매장 겹침, 눌러서 선택`
            : `${displayName} 혜택 위치${isSelected ? ', 선택됨' : ''}`
        }
        aria-expanded={overlapCount > 1 ? 'false' : undefined}
        title={overlapCount > 1 ? `${overlapCount}개 매장` : displayName}
        data-itplace-map-marker="true"
        data-marker-mode={mode}
        className="relative block cursor-pointer border-0 bg-transparent p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6154D9] focus-visible:ring-offset-2 focus-visible:ring-offset-white motion-safe:transition-[filter,transform] motion-safe:duration-200"
        style={{
          width,
          height,
          lineHeight: 0,
          zIndex: isSelected ? 1000 : 1,
          filter: isSelected ? 'drop-shadow(0 5px 9px rgba(97, 84, 217, 0.20))' : 'none',
          transform: `translate(${offsetX}px, ${offsetY}px)${isSelected ? ' scale(1.06)' : ''}`,
          transformOrigin: 'center bottom',
        }}
      >
        <svg
          aria-hidden="true"
          className="absolute inset-0"
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
        >
          <path
            data-marker-tail="true"
            d={`M${center - tailHalfWidth} ${tailShoulderY} Q${center - tailHalfWidth * 0.55} ${
              bubbleSize + 3
            } ${center} ${tipY} Q${center + tailHalfWidth * 0.55} ${bubbleSize + 3} ${
              center + tailHalfWidth
            } ${tailShoulderY} Z`}
            fill={accentColor}
          />
          <circle
            data-marker-outline="true"
            cx={center}
            cy={center}
            r={outerRadius}
            fill="white"
            stroke={accentColor}
            strokeWidth={isSelected ? 2.5 : 1.5}
          />
        </svg>

        <span
          className="absolute z-10 inline-flex items-center justify-center overflow-hidden rounded-full bg-white"
          style={{
            width: imageSize,
            height: imageSize,
            left: (bubbleSize - imageSize) / 2,
            top: (bubbleSize - imageSize) / 2,
          }}
          data-marker-image-wrap="true"
        >
          <span
            role="img"
            aria-label={`${displayName} 로고`}
            data-marker-fallback="true"
            className={`inline-flex h-full w-full items-center justify-center bg-white font-extrabold text-[#686B73] ${
              isCompact ? 'text-[10px]' : 'text-xs'
            } ${normalizedImageUrl ? 'hidden' : ''}`}
          >
            {fallbackLabel}
          </span>
          {normalizedImageUrl && (
            <img
              src={normalizedImageUrl}
              alt={`${displayName} 로고`}
              className="h-full w-full object-contain"
              data-marker-image="true"
            />
          )}
        </span>
        {overlapCount > 1 && (
          <span
            aria-hidden="true"
            className="absolute -right-2 -top-2 z-20 inline-flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-[#6154D9] px-1 text-[10px] font-bold leading-none text-white"
            data-marker-overlap-count="true"
          >
            {overlapCount}
          </span>
        )}
      </button>
      {overlapCount > 1 && (
        <div
          role="group"
          aria-label="겹친 매장 선택"
          data-marker-choice-list="true"
          hidden
          className="absolute bottom-full left-1/2 z-30 mb-2 max-h-56 w-56 -translate-x-1/2 overflow-y-auto rounded-xl border border-[var(--itplace-color-border)] bg-[var(--itplace-color-surface)] p-1 text-left text-[var(--itplace-color-text)] shadow-lg"
        >
          {overlapPlatforms.map((platform) => (
            <button
              key={`${platform.id}:${platform.partnerId}:${platform.carrier ?? 'ALL'}`}
              type="button"
              data-marker-choice-key={`${platform.id}:${platform.partnerId}:${platform.carrier ?? 'ALL'}`}
              aria-label={`${platform.name}, ${formatDistance(platform.distance) ?? '거리 정보 없음'}`}
              className="block w-full rounded-lg px-3 py-2 text-left text-xs leading-5 text-[var(--itplace-color-text)] hover:bg-[var(--itplace-color-surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--itplace-color-accent)]"
            >
              <span className="block truncate font-semibold">{platform.name}</span>
              <span className="text-[var(--itplace-color-text-secondary)]">
                {formatDistance(platform.distance) ?? '거리 정보 없음'}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default CustomMarker;
