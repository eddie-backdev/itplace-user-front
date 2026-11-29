import { redirect } from 'next/navigation';
import { getTechBlogReturnUrl } from '@/features/loginPage/utils/techBlogReturn.mjs';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function TechBlogReturnPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    for (const item of Array.isArray(value) ? value : value === undefined ? [] : [value]) {
      query.append(key, item);
    }
  }
  const marker = `/auth/tech/return${query.size ? `?${query.toString()}` : ''}`;
  redirect(getTechBlogReturnUrl(marker));
}
