'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import api from '@/apis/axiosInstance';
import { isReferenceData, type ReferenceData, type ReferenceDataState } from '@/utils/referenceData';

const ReferenceDataContext = createContext<ReferenceDataState | null>(null);

export default function ReferenceDataProvider({ children, initialData = null }: { children: ReactNode; initialData?: ReferenceData | null }) {
  const hasInitialData = isReferenceData(initialData);
  const [fetchedData, setFetchedData] = useState<ReferenceData | null>(null);
  const [fetchFailed, setFetchFailed] = useState(false);
  const data = hasInitialData ? initialData : fetchedData;
  const error = !data && fetchFailed;
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  useEffect(() => {
    if (data) return;
    let cancelled = false;
    api.get('/api/v1/reference-data').then(({ data: envelope }) => {
      if (!cancelled && isReferenceData(envelope?.data)) {
        setFetchedData(envelope.data);
        setFetchFailed(false);
      } else if (!cancelled) setFetchFailed(true);
    }).catch(() => { if (!cancelled) setFetchFailed(true); });
    return () => { cancelled = true; };
  }, [attempt, data]);

  return <ReferenceDataContext.Provider value={{ data, error, retry }}>{error ? <div role="alert" className="px-4 py-2 text-sm text-danger">참조 코드 정보를 불러오지 못했습니다. <button type="button" onClick={retry} className="inline-flex min-h-11 items-center px-2 font-semibold text-danger underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">다시 시도</button></div> : null}{children}</ReferenceDataContext.Provider>;
}

export const useReferenceData = () => {
  const value = useContext(ReferenceDataContext);
  if (!value) throw new Error('ReferenceDataProvider is missing');
  return value;
};
