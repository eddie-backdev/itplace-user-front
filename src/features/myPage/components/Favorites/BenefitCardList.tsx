import SafeImage from '../../../../components/SafeImage';
import { TbBookmark, TbBookmarkFilled, TbChevronRight } from 'react-icons/tb';
import { FavoriteItem } from '../../../../types/favorites';
import { getPartnerBenefitPreview } from '../../../../utils/benefitPreview';
import { getCarrierLabel, isCarrierCode } from '../../../../utils/membership';
import { useReferenceData } from '../../../../components/ReferenceDataProvider';

interface BenefitCardListProps {
  items: FavoriteItem[];
  userCarrier?: string | null;
  userGrade?: string | null;
  setSelectedId: (id: number) => void;
  onOpenDetails: (id: number, trigger: HTMLElement) => void;
  isEditing: boolean;
  selectedItems: number[];
  setSelectedItems: (ids: number[]) => void;
  pendingRemovalIds: number[];
  onSetRemovalPending: (id: number, pending: boolean) => void;
}

export default function BenefitCardList({
  items,
  userCarrier,
  userGrade,
  setSelectedId,
  onOpenDetails,
  isEditing,
  selectedItems,
  setSelectedItems,
  pendingRemovalIds,
  onSetRemovalPending,
}: BenefitCardListProps) {
  const { data: referenceData } = useReferenceData();

  return (
    <div className="overflow-hidden rounded-xl border border-warmBorder bg-warmSurface max-md:flex max-md:flex-col max-md:gap-3 max-md:overflow-visible max-md:rounded-none max-md:border-0 max-md:bg-transparent">
      {items.map((item) => {
        const preview = getPartnerBenefitPreview(
          { partnerName: item.partnerName, previews: item.previews },
          isCarrierCode(userCarrier) ? userCarrier : undefined,
          userGrade ?? undefined,
          referenceData
        );
        const isSelected = selectedItems.includes(item.benefitId);
        const isPendingRemoval = pendingRemovalIds.includes(item.benefitId);

        const BookmarkIcon = isPendingRemoval ? TbBookmark : TbBookmarkFilled;
        const checkboxId = `favorite-benefit-${item.benefitId}`;
        const partnerName = item.partnerName || item.benefitName;

        return (
          <article
            key={item.benefitId}
            className={`grid min-w-0 grid-cols-[minmax(180px,0.85fr)_minmax(0,1.5fr)_auto_auto] items-center gap-4 border-b border-warmBorder px-4 py-3 last:border-b-0 max-md:grid-cols-[minmax(0,1fr)_auto] max-md:gap-x-2 max-md:gap-y-2 max-md:rounded-2xl max-md:border max-md:border-warmBorder max-md:bg-warmSurface max-md:px-4 max-md:py-4 ${isEditing && isSelected ? 'bg-brandSoft' : ''} ${isPendingRemoval ? 'bg-warmCanvas' : ''}`}
          >
            <div className="flex min-w-0 items-center gap-3 max-md:col-span-1 max-md:gap-2">
              {isEditing ? (
                <input
                  id={checkboxId}
                  type="checkbox"
                  aria-label={`${item.benefitName} 선택`}
                  checked={isSelected}
                  onChange={(event) =>
                    setSelectedItems(
                      event.target.checked
                        ? [...selectedItems, item.benefitId]
                        : selectedItems.filter((id) => id !== item.benefitId)
                    )
                  }
                  className="h-5 w-5 shrink-0 accent-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                />
              ) : null}
              <SafeImage
                src={item.partnerImage}
                alt={`${partnerName} 로고`}
                fallbackLabel={partnerName}
                className="h-11 w-11 shrink-0 rounded-xl border border-warmBorder bg-[var(--itplace-color-logo-surface)] p-1 object-contain"
              />
              <div className="min-w-0">
                <button
                  type="button"
                  onClick={(event) => {
                    setSelectedId(item.benefitId);
                    onOpenDetails(item.benefitId, event.currentTarget);
                  }}
                  className="block min-h-6 max-w-full truncate text-left text-sm font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {partnerName}
                </button>
                <p className="mt-0.5 truncate text-xs leading-5 text-warmMuted">
                  {preview ? getCarrierLabel(preview.carrier) : '통신사 혜택'}
                  {preview?.grades ? ` · ${preview.grades}` : ''}
                </p>
              </div>
            </div>

            <div className="min-w-0 max-md:hidden">
              {preview ? (
                <>
                  <p className="truncate text-sm font-semibold leading-5 text-ink max-md:whitespace-normal max-md:line-clamp-2">
                    {preview.title}
                  </p>
                  {preview.condition && <p className="mt-1 truncate text-xs leading-5 text-warmMuted max-md:whitespace-normal max-md:line-clamp-2">
                    {preview.condition}
                  </p>}
                  {preview.limit || preview.usage ? (
                    <p className="mt-0.5 truncate text-xs leading-5 text-warmMuted max-md:whitespace-normal max-md:line-clamp-2">
                      {preview.limit || preview.usage}
                    </p>
                  ) : null}
                </>
              ) : (
                <p className="text-sm text-ink">{item.benefitName}</p>
              )}
            </div>

            {!isEditing ? (
              <button
                type="button"
                onClick={() => onSetRemovalPending(item.benefitId, !isPendingRemoval)}
                aria-label={`${partnerName} 관심 혜택 ${isPendingRemoval ? '저장 해제 취소' : '저장 해제'}`}
                aria-pressed={!isPendingRemoval}
                title={isPendingRemoval ? '저장 해제 취소' : '저장 해제'}
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-accent [@media(hover:hover)_and_(pointer:fine)]:hover:bg-brandSoft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent max-md:col-start-2 max-md:row-start-1 max-md:justify-self-end"
              >
                <BookmarkIcon size={19} aria-hidden="true" />
              </button>
            ) : null}

            <button
              type="button"
              onClick={(event) => {
                setSelectedId(item.benefitId);
                onOpenDetails(item.benefitId, event.currentTarget);
              }}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-warmBorder px-3 text-sm font-semibold text-accentStrong hover:bg-brandSoft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent gap-1 max-md:hidden"
            >
              자세히 <TbChevronRight aria-hidden="true" size={16} />
            </button>
          </article>
        );
      })}
    </div>
  );
}
