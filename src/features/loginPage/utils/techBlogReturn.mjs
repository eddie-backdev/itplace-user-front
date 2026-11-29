const MARKER_PATH = '/auth/tech/return';
const BLOG_ORIGIN_PRODUCTION = 'https://tech.itplace.click';
const BLOG_ORIGIN_DEVELOPMENT = 'http://localhost:4327';
const VALID_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function getMarkerParams(value) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')) return null;
  if (/[\\\u0000-\u001f\u007f]/.test(value) || /%(?:2f|5c|0[0-9a-f]|1[0-9a-f]|7f)/i.test(value)) return null;
  try {
    const url = new URL(value, 'https://itplace.invalid');
    if (url.origin !== 'https://itplace.invalid' || url.pathname !== MARKER_PATH) return null;
    const entries = [...url.searchParams.entries()];
    if (entries.length === 0) return url.searchParams;
    if (entries.some(([key]) => key !== 'from' && key !== 'post')) return null;
    if (url.searchParams.getAll('from').length !== 1) return null;
    const from = url.searchParams.get('from');
    if (from === 'bookmarks') return url.searchParams.has('post') ? null : url.searchParams;
    if (from !== 'comments' && from !== 'bookmark') return null;
    if (url.searchParams.getAll('post').length !== 1) return null;
    const post = url.searchParams.get('post');
    return post && post.length <= 180 && VALID_SLUG.test(post) ? url.searchParams : null;
  } catch {
    return null;
  }
}

export function isTechBlogReturn(value) {
  return getMarkerParams(value) !== null;
}

export function getTechBlogReturnUrl(
  value,
  { nodeEnv = process.env.NODE_ENV, configuredOrigin = process.env.TECH_BLOG_ORIGIN } = {}
) {
  const params = getMarkerParams(value);

  let origin = nodeEnv === 'production' ? BLOG_ORIGIN_PRODUCTION : BLOG_ORIGIN_DEVELOPMENT;
  if (configuredOrigin) {
    try {
      const configured = new URL(configuredOrigin);
      const isLoopback = ['localhost', '127.0.0.1', '[::1]'].includes(configured.hostname);
      if (
        (configured.protocol === 'https:' || (configured.protocol === 'http:' && isLoopback)) &&
        configured.origin === configuredOrigin.replace(/\/$/, '') &&
        !configured.username &&
        !configured.password
      ) {
        origin = configured.origin;
      }
    } catch {
      // Keep the environment default when configuration is malformed.
    }
  }

  const from = params?.get('from');
  const path = from === 'comments'
    ? `/blog/${params.get('post')}/#comments`
    : from === 'bookmark'
      ? `/blog/${params.get('post')}/#bookmark`
      : from === 'bookmarks'
        ? '/bookmarks/'
        : '/blog/';
  return `${origin}${path}`;
}
