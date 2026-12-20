import "server-only";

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
    android: httpsUrl(process.env.ANDROID_DOWNLOAD_URL),
    ios: httpsUrl(process.env.IOS_DOWNLOAD_URL),
  };
}
