/**
 * Multipart upload of ONE local file (photo, document) with progress, through
 * expo-file-system's native upload task — `fetch` gives no upload progress.
 * Same headers as `@/api` (bearer, `x-client: mobile`), same `ApiError`s.
 */
import { File } from 'expo-file-system';

import { ApiError, apiBaseUrl, joinUrl, parseApiError } from '@/api';
import { buildHeaders } from '@/api/client';
import { forgetSession, sessionState } from '@/session';

/** A file on the device (expo-image-picker / expo-document-picker asset). */
export interface LocalFile {
  uri: string;
  name: string;
  mimeType: string;
  bytes?: number | null;
}

export type UploadProgressHandler = (percent: number) => void;

export interface UploadFileOptions {
  /** Form field name (the API reads `file` everywhere). */
  fieldName?: string;
  /** Extra text fields of the form (`kind` on seller documents). */
  fields?: Record<string, string>;
  onProgress?: UploadProgressHandler;
  signal?: AbortSignal;
}

const UPLOAD_TYPE_MULTIPART = 1; // expo-file-system `UploadType.MULTIPART` (a const enum cannot be imported under isolatedModules)

const parse = (text: string): unknown => {
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
};

export async function uploadImageFile<T = unknown>(path: string, file: LocalFile, options: UploadFileOptions = {}): Promise<T> {
  const session = sessionState().sessions.seller ?? sessionState().sessions[sessionState().mode];
  const headers = buildHeaders({ token: session?.token ?? null, json: false });
  let result: { body: string; status: number };
  try {
    result = await new File(file.uri).upload(joinUrl(apiBaseUrl(), path), {
      httpMethod: 'POST',
      uploadType: UPLOAD_TYPE_MULTIPART,
      fieldName: options.fieldName ?? 'file',
      mimeType: file.mimeType,
      parameters: options.fields,
      headers,
      signal: options.signal,
      onProgress: options.onProgress
        ? ({ bytesSent, totalBytes }) => options.onProgress?.(totalBytes > 0 ? Math.min(100, Math.round((bytesSent / totalBytes) * 100)) : 0)
        : undefined,
    });
  } catch {
    if (options.signal?.aborted) throw new ApiError({ kind: 'aborted', message: 'Cancelled' });
    throw new ApiError({ kind: 'network', message: 'No connection. Check your internet and try again.' });
  }
  const data = parse(result.body);
  if (result.status < 200 || result.status >= 300) {
    // Oversized files surface as a bare 500 from multer — say what happened.
    if (result.status === 401 && session) forgetSession(session.user.role === 'buyer' ? 'buyer' : 'seller');
    throw parseApiError(result.status, data);
  }
  return data as T;
}
