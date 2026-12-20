import "server-only";
import { existsSync } from "node:fs";
import path from "node:path";

function httpsUrl(value: string | undefined): string | null {
  if (!value?.trim()) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

export function getDownloads() {
  return {
    android:
      httpsUrl(process.env.ANDROID_DOWNLOAD_URL) ??
      (existsSync(path.join(process.cwd(), "public/downloads/vscrap.apk"))
        ? "/downloads/vscrap.apk"
        : null),
    ios: httpsUrl(process.env.IOS_DOWNLOAD_URL),
  };
}
