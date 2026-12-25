import { MAX_PHOTO_BYTES } from '@pointme/shared';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { RequestError } from './api';

export interface Photo { uri: string; blob: Blob }
/** Uses the system photo picker, which needs no storage permission. Writing a new JPEG makes it small and drops the GPS data. */
export async function pickPhoto(): Promise<Photo | null> {
  const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], exif: false });
  const asset = picked.assets?.[0];
  if (!asset) return null;
  for (const [side, compress] of [[1280, 0.75], [1024, 0.65], [800, 0.55]] as const) {
    const context = ImageManipulator.manipulate(asset.uri);
    if (Math.max(asset.width, asset.height) > side) context.resize(asset.width >= asset.height ? { width: side } : { height: side });
    const { uri } = await (await context.renderAsync()).saveAsync({ compress, format: SaveFormat.JPEG });
    const blob = await (await fetch(uri)).blob();
    if (blob.size <= MAX_PHOTO_BYTES) return { uri, blob };
  }
  throw new RequestError('PHOTO_INVALID', 0);
}
