import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';

export interface UpdateInfo {
  current: string;
  latest: string;
  minSupported: string;
  downloadUrl: string;
  notes: string;
  isMandatory: boolean;
}

/**
 * Length-aware semver-ish comparison.
 * Handles "1.1", "1.1.0", "1.10", "2.0", mixed forms.
 * Returns 1 if a > b, -1 if a < b, 0 if equal.
 */
const cmp = (a: string, b: string): number => {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x > y) return 1;
    if (x < y) return -1;
  }
  return 0;
};

export async function checkForAppUpdate(): Promise<UpdateInfo | null> {
  // Web build: no update mechanism needed
  if (!Capacitor.isNativePlatform()) return null;

  const { version: current } = await App.getInfo();

  let latest: any;
  try {
    const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/get-app-version`;
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return null;
    latest = await res.json();
  } catch {
    return null; // offline → don't block the app
  }

  if (!latest?.latest_version) return null;
  if (cmp(current, String(latest.latest_version)) >= 0) return null; // up to date

  return {
    current,
    latest: String(latest.latest_version),
    minSupported: String(latest.min_supported_version ?? latest.latest_version),
    downloadUrl: String(latest.download_url ?? ''),
    notes: String(latest.release_notes ?? ''),
    isMandatory: cmp(current, String(latest.min_supported_version ?? latest.latest_version)) < 0,
  };
}

export async function openDownload(url: string) {
  if (!url) return;
  // Opens the APKPure page in the system browser (or Play Store later).
  await Browser.open({ url });
}