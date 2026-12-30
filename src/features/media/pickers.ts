/**
 * Camera, gallery and file pickers — thin wrappers over expo-image-picker and
 * expo-document-picker that return plain `LocalFile`s and never throw: a
 * refused permission or a closed picker is just "nothing picked" (with a toast
 * for the refusal).
 */
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Linking } from 'react-native';

import { showToast } from '@/ui';

import type { LocalFile } from './image-upload';
import { imageMimeOf, videoMimeOf } from './limits';

export interface PickedVideo extends LocalFile {
  durationMs: number | null;
}

/** JPEG at this quality: a 12 MP photo lands around 1–3 MB; the API resizes to ≤ 2400 px and strips EXIF / GPS. */
const PHOTO_QUALITY = 0.8;

const nameOf = (asset: { fileName?: string | null; uri: string }, fallback: string): string => asset.fileName || asset.uri.split('/').pop() || fallback;

const imageFile = (asset: ImagePicker.ImagePickerAsset): LocalFile => {
  const name = nameOf(asset, 'photo.jpg');
  return { uri: asset.uri, name, mimeType: imageMimeOf({ mimeType: asset.mimeType, fileName: name }) ?? 'image/jpeg', bytes: asset.fileSize ?? null };
};

const videoFile = (asset: ImagePicker.ImagePickerAsset): PickedVideo => {
  const name = nameOf(asset, 'video.mp4');
  return {
    uri: asset.uri,
    name,
    mimeType: videoMimeOf({ mimeType: asset.mimeType, fileName: name }) ?? 'video/mp4',
    bytes: asset.fileSize ?? null,
    durationMs: typeof asset.duration === 'number' && asset.duration > 0 ? asset.duration : null,
  };
};

const cameraAllowed = async (): Promise<boolean> => {
  const current = await ImagePicker.getCameraPermissionsAsync();
  const result = current.granted ? current : await ImagePicker.requestCameraPermissionsAsync();
  if (result.granted) return true;
  showToast({
    kind: 'error',
    message: 'StoneMarket needs the camera for this. Allow it in Settings.',
    actionLabel: result.canAskAgain ? undefined : 'Settings',
    onAction: result.canAskAgain ? undefined : () => void Linking.openSettings(),
  });
  return false;
};

/** Gallery, several at once (`limit` = free photo slots). Uses the system photo picker — no storage permission. */
export const pickPhotos = async (limit: number): Promise<LocalFile[]> => {
  if (limit <= 0) return [];
  try {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: limit > 1,
      selectionLimit: limit,
      orderedSelection: true,
      quality: PHOTO_QUALITY,
      exif: false,
    });
    return result.canceled ? [] : result.assets.slice(0, limit).map(imageFile);
  } catch {
    showToast({ kind: 'error', message: 'Could not open your photos.' });
    return [];
  }
};

export const takePhoto = async (): Promise<LocalFile | null> => {
  if (!(await cameraAllowed())) return null;
  try {
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: PHOTO_QUALITY, exif: false });
    return result.canceled || !result.assets[0] ? null : imageFile(result.assets[0]);
  } catch {
    showToast({ kind: 'error', message: 'Could not open the camera.' });
    return null;
  }
};

export const pickVideo = async (): Promise<PickedVideo | null> => {
  try {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['videos'], allowsMultipleSelection: false, quality: 1 });
    return result.canceled || !result.assets[0] ? null : videoFile(result.assets[0]);
  } catch {
    showToast({ kind: 'error', message: 'Could not open your videos.' });
    return null;
  }
};

/** Films with the system camera, stopping at the section's limit. */
export const recordVideo = async (maxSeconds: number): Promise<PickedVideo | null> => {
  if (!(await cameraAllowed())) return null;
  try {
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['videos'], videoMaxDuration: maxSeconds, quality: 1 });
    return result.canceled || !result.assets[0] ? null : videoFile(result.assets[0]);
  } catch {
    showToast({ kind: 'error', message: 'Could not open the camera.' });
    return null;
  }
};

/** A PDF or an image from Files (seller documents). Copied to the app cache so it can be uploaded. */
export const pickDocument = async (types: readonly string[] = ['application/pdf', 'image/*']): Promise<LocalFile | null> => {
  try {
    const result = await DocumentPicker.getDocumentAsync({ type: [...types], copyToCacheDirectory: true, multiple: false });
    const asset = result.canceled ? null : result.assets[0];
    if (!asset) return null;
    const mime = asset.mimeType || (asset.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : (imageMimeOf({ fileName: asset.name }) ?? 'application/octet-stream'));
    return { uri: asset.uri, name: asset.name, mimeType: mime === 'image/jpg' ? 'image/jpeg' : mime, bytes: asset.size ?? null };
  } catch {
    showToast({ kind: 'error', message: 'Could not open your files.' });
    return null;
  }
};
