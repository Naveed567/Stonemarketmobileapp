/**
 * Small JSON files in the app's document folder: the open upload jobs and the
 * TUS resume URLs. Never throws — a storage failure only costs the resume.
 */
import { File, Paths } from 'expo-file-system';
import type { PreviousUpload } from 'tus-js-client';

import { logger } from '@/lib/logger';

const fileOf = (name: string): File => new File(Paths.document, name);

export const readText = async (name: string): Promise<string | null> => {
  try {
    const file = fileOf(name);
    return file.exists ? await file.text() : null;
  } catch (e) {
    logger.debug(`uploads: could not read ${name}`, { error: String(e) });
    return null;
  }
};

export const writeText = (name: string, text: string): void => {
  try {
    const file = fileOf(name);
    if (!file.exists) file.create({ overwrite: true, intermediates: true });
    file.write(text);
  } catch (e) {
    logger.debug(`uploads: could not write ${name}`, { error: String(e) });
  }
};

/* tus-js-client's UrlStorage, on one JSON file (React Native has no localStorage). */

type StoredUpload = PreviousUpload;

const TUS_FILE = 'sm-tus-urls.json';
let cache: Record<string, StoredUpload> | null = null;

const load = async (): Promise<Record<string, StoredUpload>> => {
  if (cache) return cache;
  const raw = await readText(TUS_FILE);
  try {
    const data: unknown = raw ? JSON.parse(raw) : {};
    cache = typeof data === 'object' && data !== null && !Array.isArray(data) ? (data as Record<string, StoredUpload>) : {};
  } catch {
    cache = {};
  }
  return cache;
};

const persist = (): void => writeText(TUS_FILE, JSON.stringify(cache ?? {}));

export const tusUrlStorage = {
  async findAllUploads(): Promise<StoredUpload[]> {
    return Object.values(await load());
  },
  async findUploadsByFingerprint(fingerprint: string): Promise<StoredUpload[]> {
    const all = await load();
    return Object.entries(all)
      .filter(([key]) => key.startsWith(`${fingerprint}::`))
      .map(([key, value]) => ({ ...value, urlStorageKey: key }));
  },
  async removeUpload(urlStorageKey: string): Promise<void> {
    const all = await load();
    delete all[urlStorageKey];
    persist();
  },
  async addUpload(fingerprint: string, upload: StoredUpload): Promise<string> {
    const all = await load();
    const key = `${fingerprint}::${Date.now()}`;
    all[key] = upload;
    persist();
    return key;
  },
  /** Forget every resume URL of one fingerprint (the upload finished or was cancelled). */
  async removeFingerprint(fingerprint: string): Promise<void> {
    const all = await load();
    let changed = false;
    for (const key of Object.keys(all)) {
      if (key.startsWith(`${fingerprint}::`)) {
        delete all[key];
        changed = true;
      }
    }
    if (changed) persist();
  },
};
