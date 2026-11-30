'use client';

import { useState } from 'react';
import { TbChevronDown, TbSearch } from 'react-icons/tb';
import InfoPageShell from '@/components/InfoPageShell';
import groups from '@/content/membership-faq.json';

export default function FaqPage() {
  const [query, setQuery] = useState('');
  const keyword = query.trim().toLowerCase();
  const results = groups.map(({ title, items }) => ({
    title,
    items: items.filter(({ question, answer }) =>
      `${question} ${answer}`.toLowerCase().includes(keyword)
    ),
  }));
  const count = results.reduce((sum, group) => sum + group.items.length, 0);

  return (
    <InfoPageShell
      title="자주 묻는 질문"
      description="혜택 조건, 지도, 계정과 사용 기록에 관한 답변을 찾아보세요."
      relatedLinks={[
        { label: '혜택 이용 가이드', to: '/guide' },
        { label: '문의하기', to: '/contact' },
      ]}
    >
      <label className="flex min-h-12 items-center gap-3 rounded-xl border border-warmBorder bg-warmCanvas px-4 text-warmMuted focus-within:outline focus-within:outline-2 focus-within:outline-accent">
        <TbSearch size={20} aria-hidden="true" className="shrink-0" />
        <span className="sr-only">질문과 답변 검색</span>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="질문 검색 (예: 지도, 로그인, 사용 기록)"
          className="min-h-12 min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-warmMuted"
        />
      </label>
      <p role="status" className="sr-only">
        {keyword && `검색 결과 ${count}개`}
      </p>
      {count === 0 && (
        <div className="py-5">
          <h2 className="text-lg font-semibold">일치하는 질문이 없습니다</h2>
          <p className="mt-2 text-grey06">다른 단어로 검색하거나 문의를 남겨주세요.</p>
          <button
            type="button"
            className="min-h-11 font-semibold text-accentStrong underline underline-offset-4"
            onClick={() => setQuery('')}
          >
            모든 질문 보기
          </button>
        </div>
      )}
      {results.map(
        ({ title, items }) =>
          items.length > 0 && (
            <section key={title}>
              <h2 className="border-b border-warmBorder pb-3 text-lg font-semibold tracking-tight text-ink">
                {title}
              </h2>
              <div className="divide-y divide-warmBorder">
                {items.map(({ question, answer }) => (
                  <details key={question} className="group">
                    <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3.5 leading-6 text-ink hover:text-accentStrong focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
                      {question}
                      <TbChevronDown
                        className="h-4 w-4 shrink-0 text-warmMuted group-open:rotate-180"
                        aria-hidden="true"
                      />
                    </summary>
                    <p className="max-w-[72ch] pb-5 pr-6 leading-7 text-grey06">{answer}</p>
                  </details>
                ))}
              </div>
            </section>
          )
      )}
    </InfoPageShell>
  );
}
