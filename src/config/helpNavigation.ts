const guides = [
  { label: '혜택 이용 가이드', to: '/guide' },
  { label: '자주 묻는 질문', to: '/faq' },
];

const policies = [
  { label: '이용약관', to: '/terms' },
  { label: '개인정보처리방침', to: '/privacy' },
];

export const footerLinks = [{ label: '서비스 소개', to: '/about' }, ...policies, ...guides];

export const helpNavigationSections = [
  { label: '서비스 안내', links: [...guides, { label: '문의', to: '/contact' }] },
  { label: '정책', links: [...policies, { label: '계정 삭제 안내', to: '/account-deletion' }] },
];
