import heroCameraWoodenTable from './hero/analog-camera-wooden-table.webp';
import archiveFilmReelsWooden from './archive/film-reels-wooden-surface.webp';
import serviceDevelopingDarkroom from './services/film-developing-darkroom.webp';
import serviceScanningLightTable from './services/film-scanning-light-table.webp';
import servicePhotoPrinting from './services/photo-printing-color-film.webp';
import serviceDigitalArchive from './services/digital-film-archive-negative.webp';
import marketplaceRetroCameras from './marketplace/retro-cameras-collection.webp';
import marketplaceFilmRolls from './marketplace/film-rolls-collection.webp';
import communityAnalogEditorial from './community/analog-editorial-film.webp';
import communityWorkshopStudio from './community/darkroom-monochrome-workshop.webp';

export interface EditorialPhotoAsset {
  src: string;
  width: number;
  height: number;
}

/**
 * Centrally managed, locally bundled, license-verified photography assets.
 * Full provenance, source URLs, SHA-256 hashes, and license terms are recorded in
 * `frontend/src/assets/images/IMAGE_PROVENANCE.json`.
 *
 * Policy: These are curated editorial / category photographs only — never represented
 * as verified photos of specific Film Labs, seller products, or private customer scans.
 */
export const EDITORIAL_PHOTOS = {
  heroCamera: { src: heroCameraWoodenTable, width: 1440, height: 960 },
  archiveReels: { src: archiveFilmReelsWooden, width: 1080, height: 720 },
  serviceDeveloping: { src: serviceDevelopingDarkroom, width: 960, height: 640 },
  serviceScanning: { src: serviceScanningLightTable, width: 1080, height: 720 },
  servicePrinting: { src: servicePhotoPrinting, width: 960, height: 640 },
  serviceArchiveRolls: { src: serviceDigitalArchive, width: 960, height: 640 },
  marketplaceCameras: { src: marketplaceRetroCameras, width: 1080, height: 720 },
  marketplaceFilmRolls: { src: marketplaceFilmRolls, width: 960, height: 640 },
  communityEditorial: { src: communityAnalogEditorial, width: 960, height: 640 },
  communityWorkshops: { src: communityWorkshopStudio, width: 960, height: 640 },
} as const satisfies Record<string, EditorialPhotoAsset>;
