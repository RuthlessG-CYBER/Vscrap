// Keep the built-in domains in sync with backend/app/core/security.py.
const SHARE_HOSTS = [
  'youtube.com', 'youtu.be', 'facebook.com', 'fb.watch',
  'instagram.com', 'tiktok.com', 'twitter.com', 'x.com',
];

export function supportsShareUrl(url: string, additionalHosts: string[] = []): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return false;
    const hostname = parsed.hostname.toLowerCase();
    return [...SHARE_HOSTS, ...additionalHosts].some((domain) => {
      const host = domain.toLowerCase();
      return hostname === host || hostname.endsWith('.' + host);
    });
  } catch {
    return false;
  }
}

// Some apps copy a caption and the share link together. Leave standalone
// URLs intact so punctuation in signed query parameters is preserved.
export function extractSharedUrl(text: string): string {
  const trimmed = text.trim();
  if (!/\s/.test(trimmed)) return trimmed;
  const links = trimmed.match(/https?:\/\/[^\s<>"']+/gi);
  if (links?.length !== 1) return trimmed;
  return links[0].replace(/[.,!?;)\]]+$/, '');
}
