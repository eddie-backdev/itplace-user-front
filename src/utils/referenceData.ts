export type ReferenceGrade = {
  carrier: string;
  code: string;
  label: string;
  sortOrder: number;
  active: boolean;
  profileSelectable: boolean;
  benefitEnabled: boolean;
  allGradeMember: boolean;
};

export type ReferenceData = {
  grades: ReferenceGrade[];
  programs: Array<{ code: string; label: string; sortOrder: number; active: boolean }>;
  categories: Array<{ code: string; label: string; sortOrder: number; active: boolean }>;
  gradeMatches: Array<{ carrier: string; profileGrade: string; benefitGrade: string }>;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isReferenceOption = (item: unknown): item is Record<string, unknown> =>
  isRecord(item) && typeof item.code === 'string' && typeof item.label === 'string'
    && Number.isFinite(item.sortOrder) && typeof item.active === 'boolean';

/** Runtime validation for data received over the network or from server props. */
export const isReferenceData = (value: unknown): value is ReferenceData => {
  if (!isRecord(value)) return false;
  const { grades, categories, programs, gradeMatches } = value;
  return Array.isArray(grades)
    && grades.every((item) => isReferenceOption(item) && typeof item.carrier === 'string'
      && typeof item.profileSelectable === 'boolean' && typeof item.benefitEnabled === 'boolean'
      && typeof item.allGradeMember === 'boolean')
    && Array.isArray(categories) && categories.every(isReferenceOption)
    && Array.isArray(programs) && programs.every(isReferenceOption)
    && Array.isArray(gradeMatches)
    && gradeMatches.every((item) => isRecord(item)
      && typeof item.carrier === 'string'
      && typeof item.profileGrade === 'string'
      && typeof item.benefitGrade === 'string');
};

export type ReferenceDataState = { data: ReferenceData | null; error: boolean; retry: () => void };

export const getCategoryLabel = (code?: string | null, data?: ReferenceData | null) =>
  code ? data?.categories.find((item) => item.code === code)?.label ?? code : '';

export const getProgramLabel = (code?: string | null, data?: ReferenceData | null) =>
  code ? data?.programs.find((item) => item.code === code)?.label ?? code : '';

export const getBenefitGradeOptions = (carrier?: string | null, data?: ReferenceData | null) =>
  data?.grades.filter((grade) => grade.carrier === carrier && grade.active && grade.benefitEnabled && grade.allGradeMember)
    .sort((a, b) => a.sortOrder - b.sortOrder).map(({ code, label }) => ({ code, label })) ?? [];

export const toCategoryOptions = (data: ReferenceData | null) => [
  { id: '전체', name: '전체' },
  ...(data?.categories
    .filter((item) => item.active)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(({ code, label }) => ({ id: code, name: label })) ?? []),
];
