import heroAnalogStory from './hero/slide-01-analog-story.webp';
import heroLabDiscovery from './hero/slide-02-lab-discovery.webp';
import heroDarkroomJourney from './hero/slide-03-darkroom-journey.webp';
import heroDigitalArchive from './hero/slide-04-digital-archive.webp';
import heroAiStudio from './hero/slide-05-ai-studio.webp';
import archiveFilmReelsWooden from './archive/film-reels-wooden-surface.webp';
import serviceDevelopingDarkroom from './services/film-developing-darkroom.webp';
import serviceScanningLightTable from './services/film-scanning-light-table.webp';
import servicePhotoPrinting from './services/photo-printing-color-film.webp';
import serviceDigitalArchive from './services/digital-film-archive-negative.webp';
import lab135Rolls from './labs/editorial-135-rolls.webp';
import labGoldAgfa from './labs/editorial-gold-agfa.webp';
import aiLeicaM6Studio from './ai/editorial-leica-m6-studio.webp';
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
 * Full provenance, source URLs, SHA-256 hashes, perceptual dHashes, and license terms are
 * recorded in `frontend/src/assets/images/IMAGE_PROVENANCE.json` and `docs/ASSET_LICENSES.md`.
 *
 * Asset Uniqueness Policy:
 * - Hero Slide assets (`hero*`) are reserved exclusively for `HeroCarousel.tsx` and are NEVER reused.
 * - Every homepage card, featured lab cover, AI showcase, and internal editorial banner owns a distinct asset.
 * - Curated editorial / category photographs are never presented as verified photos of specific labs, sellers, or customer scans.
 */
export const EDITORIAL_PHOTOS = {
  heroAnalogStory: { src: heroAnalogStory, width: 1440, height: 960 },
  heroLabDiscovery: { src: heroLabDiscovery, width: 1440, height: 960 },
  heroDarkroomJourney: { src: heroDarkroomJourney, width: 1440, height: 960 },
  heroDigitalArchive: { src: heroDigitalArchive, width: 1440, height: 960 },
  heroAiStudio: { src: heroAiStudio, width: 1280, height: 853 },
  archiveReels: { src: archiveFilmReelsWooden, width: 1080, height: 720 },
  serviceDeveloping: { src: serviceDevelopingDarkroom, width: 960, height: 640 },
  serviceScanning: { src: serviceScanningLightTable, width: 1080, height: 720 },
  servicePrinting: { src: servicePhotoPrinting, width: 960, height: 640 },
  serviceArchiveRolls: { src: serviceDigitalArchive, width: 960, height: 640 },
  labRolls: { src: lab135Rolls, width: 1080, height: 720 },
  labGoldAgfa: { src: labGoldAgfa, width: 1080, height: 720 },
  aiStudioCamera: { src: aiLeicaM6Studio, width: 1080, height: 720 },
  marketplaceCameras: { src: marketplaceRetroCameras, width: 1080, height: 720 },
  marketplaceFilmRolls: { src: marketplaceFilmRolls, width: 960, height: 640 },
  communityEditorial: { src: communityAnalogEditorial, width: 960, height: 640 },
  communityWorkshops: { src: communityWorkshopStudio, width: 960, height: 640 },
} as const satisfies Record<string, EditorialPhotoAsset>;
