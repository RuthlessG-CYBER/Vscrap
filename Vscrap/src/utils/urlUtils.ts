import { useSettingsStore } from '@/store/settingsStore';

export type MediaKind = 'image' | 'video' | 'audio' | 'file';

const IMAGE_EXTS = new Set([
  'jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg', 'tiff', 'heic',
]);
const VIDEO_EXTS = new Set([
  'mp4', 'webm', 'mov', 'mkv', 'avi', 'wmv', 'flv', 'm4v', '3gp',
]);
const AUDIO_EXTS = new Set([
  'mp3', 'm4a', 'aac', 'ogg', 'wav', 'flac', 'wma', 'opus',
]);

export function mediaKindFromExtension(extension: string | undefined | null): MediaKind {
  const ext = String(extension || '').toLowerCase().replace(/^\./, '');
  if (VIDEO_EXTS.has(ext)) return 'video';
  if (AUDIO_EXTS.has(ext)) return 'audio';
  if (IMAGE_EXTS.has(ext)) return 'image';
  return 'file';
}

export function mediaKindLabel(kind: MediaKind): string {
  const labels: Record<MediaKind, string> = {
    image: 'Image',
    video: 'Video',
    audio: 'Audio',
    file: 'File',
  };
  return labels[kind];
}

export function hostnameOf(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname;
  } catch {
    return null;
  }
}

/**
 * Hosts whose share links the backend can resolve server-side.
 *
 * NOTE: Only include platforms that explicitly permit third-party downloading
 * of content in their Terms of Service (e.g., user's own self-hosted media
 * servers). Major social/streaming platforms (YouTube, Instagram, Facebook,
 * TikTok, etc.) prohibit bulk downloading via their ToS — removing them here
 * keeps the app compliant with app-store distribution policies.
 *
 * Users can also add their personal domains (Nextcloud, NAS, etc.) in Settings.
 */
const SHARE_HOSTS: RegExp[] = [
  // Add your self-hosted or ToS-compliant sources here, e.g.:
  // /^media\.yourserver\.com$/i,
];

export function isShareLink(url: string): boolean {
  try {
    const { hostname } = new URL(url.trim());
    const lower = hostname.toLowerCase();

    // Check pre-configured compliant hosts
    if (SHARE_HOSTS.some((pattern) => pattern.test(lower))) {
      return true;
    }

    // Check user-whitelisted self-hosted domains
    const allowed = useSettingsStore.getState().allowedHosts || [];
    return allowed.some(
      (host) => lower === host.toLowerCase() || lower.endsWith('.' + host.toLowerCase())
    );
  } catch {
    return false;
  }
}

/**
 * Validate a user-supplied media link before sending it to the backend.
 * Direct HTTPS URLs and supported self-hosted share links are accepted.
 * Returns host + extension hints the UI can display without any network request.
 */
export function validateUrl(url: string): {
  valid: boolean;
  host?: string;
  extension?: string;
  share?: boolean;
  message?: string;
} {
  const trimmed = url.trim();
  if (!trimmed) {
    return { valid: false, message: 'Please paste a media link.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, message: 'That is not a valid URL.' };
  }

  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      message: 'Only HTTPS links are supported.',
    };
  }

  // Supported self-hosted share links are resolved server-side.
  if (isShareLink(trimmed)) {
    return {
      valid: true,
      host: parsed.hostname,
      extension: 'mp4',
      share: true,
    };
  }

  const pathname = parsed.pathname;
  const lastSegment = pathname.split('/').pop() || '';
  const extension = lastSegment.includes('.') ? lastSegment.split('.').pop() : undefined;

  if (!extension) {
    return {
      valid: false,
      message: 'Link does not point to a media file (no file extension) and is not in your allowed hosts.',
    };
  }

  return {
    valid: true,
    host: parsed.hostname,
    extension,
  };
}
