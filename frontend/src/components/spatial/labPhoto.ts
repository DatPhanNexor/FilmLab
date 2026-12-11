import { EDITORIAL_PHOTOS, type EditorialPhotoAsset } from '../../assets/images';

const LAB_CATEGORY_PHOTOS: readonly EditorialPhotoAsset[] = [
  EDITORIAL_PHOTOS.labRolls,
  EDITORIAL_PHOTOS.labGoldAgfa,
];

/**
 * Deterministic illustrative category photograph for a Film Lab.
 * The same lab id always maps to the same image so list, detail and compare views stay consistent.
 * These are neutral editorial photographs (never presented as a lab's physical premises).
 */
export function pickLabCategoryPhoto(labId: string): EditorialPhotoAsset {
  let hash = 0;
  for (let i = 0; i < labId.length; i += 1) {
    hash = (hash * 31 + labId.charCodeAt(i)) >>> 0;
  }
  return LAB_CATEGORY_PHOTOS[hash % LAB_CATEGORY_PHOTOS.length];
}
