import { supportsShareUrl } from './shareLinks';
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

export function isShareLink(url: string): boolean {
  return supportsShareUrl(url, useSettingsStore.getState().allowedHosts);
}

/**
 * Validate a user-supplied media link before sending it to the backend.
 * Direct HTTPS URLs and supported share links are accepted.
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

  if (/\s/.test(trimmed)) {
    return { valid: false, message: 'Paste one media link at a time.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, message: 'That is not a valid URL.' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, message: 'Remove the account details from the URL.' };
  }
  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      message: 'Only HTTPS links are supported.',
    };
  }

  // Supported share links are resolved server-side.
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
