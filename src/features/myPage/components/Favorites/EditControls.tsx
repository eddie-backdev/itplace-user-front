// src/features/myPage/components/EditControls.tsx
import { FavoriteItem } from '../../../../types/favorites';

interface EditControlsProps {
  isEditing: boolean;
  setIsEditing: (v: boolean) => void;
  currentItems: FavoriteItem[]; // ✅ currentItems 추가
  selectedItems: number[];
  setSelectedItems: (v: number[]) => void;
}

export default function EditControls({
  isEditing,
  setIsEditing,
  currentItems, // ✅ 추가
  selectedItems,
  setSelectedItems,
}: EditControlsProps) {
  return (
    <div className="flex min-h-11 items-center justify-end gap-2">
      {isEditing ? (
        <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-2 text-sm font-semibold text-grey05 focus-within:outline focus-within:outline-2 focus-within:outline-brand">
          <input
            type="checkbox"
            className="h-5 w-5 accent-purple04"
            // ✅ 체크 조건: 현재 페이지의 아이템이 전부 선택된 경우
            checked={
              currentItems.length > 0 &&
              currentItems.every((item) => selectedItems.includes(item.benefitId))
            }
            onChange={(e) => {
              if (e.target.checked) {
                // ✅ 현재 페이지의 아이템만 선택
                setSelectedItems([
                  ...new Set([...selectedItems, ...currentItems.map((item) => item.benefitId)]),
                ]);
              } else {
                // ✅ 현재 페이지의 아이템만 선택 해제
                setSelectedItems(
                  selectedItems.filter((id) => !currentItems.some((item) => item.benefitId === id))
                );
              }
            }}
          />
          <span>이 페이지 선택</span>
        </label>
      ) : (
        <button
          type="button"
          onClick={() => {
            setIsEditing(true);
            setSelectedItems([]);
          }}
          className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold text-grey05 transition-colors hover:bg-warmCanvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          편집
        </button>
      )}
      {isEditing && (
        <span className="text-sm text-warmMuted" aria-live="polite">
          {selectedItems.length}개 선택
        </span>
      )}
    </div>
  );
}
