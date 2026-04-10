import { STORAGE_KEY } from '@/constants/storageKeys';
import {
  defaultResumeTailorStorageV1,
  parseStoredV1,
  resumeTailorStorageV1Schema,
  type ResumeTailorStorageV1,
} from '@/storage/schema';

async function readRaw(): Promise<unknown> {
  const result = await browser.storage.local.get(STORAGE_KEY);
  const blob = result[STORAGE_KEY as keyof typeof result];
  return blob;
}

export async function loadStorage(): Promise<ResumeTailorStorageV1> {
  const raw = await readRaw();
  if (raw == null) return defaultResumeTailorStorageV1();
  return parseStoredV1(raw);
}

export async function saveStorage(
  next: ResumeTailorStorageV1,
): Promise<void> {
  const validated = resumeTailorStorageV1Schema.parse(next);
  await browser.storage.local.set({ [STORAGE_KEY]: validated });
}

export async function patchStorage(
  partial: Partial<ResumeTailorStorageV1>,
): Promise<ResumeTailorStorageV1> {
  const current = await loadStorage();
  const next: Record<string, unknown> = { ...current };
  for (const [key, val] of Object.entries(partial)) {
    if (val !== undefined) next[key] = val;
  }
  next.schemaVersion = 1;
  const merged = resumeTailorStorageV1Schema.parse(next);
  await saveStorage(merged);
  return merged;
}
