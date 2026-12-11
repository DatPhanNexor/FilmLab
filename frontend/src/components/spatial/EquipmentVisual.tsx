import { EDITORIAL_PHOTOS, type EditorialPhotoAsset } from '../../assets/images';
import type { MarketplaceCategory } from '../../types/domain';
import { CinematicImage } from './CinematicImage';

interface EquipmentVisualProps {
  category: MarketplaceCategory | string;
  categoryLabel: string;
  conditionLabel: string;
  typeLabel: string;
  referenceLabel: string;
  title?: string;
}

function pickCatalogPhoto(category: string, title = ''): EditorialPhotoAsset {
  const lower = title.toLowerCase();
  if (/leica|m6|rangefinder/.test(lower)) return EDITORIAL_PHOTOS.aiStudioCamera;
  if (category === 'FILM_ROLL' || /film|portra|gold|kodak|roll/.test(lower)) {
    return EDITORIAL_PHOTOS.marketplaceFilmRolls;
  }
  if (category === 'DARKROOM' || /paterson|tank|enlarger|darkroom/.test(lower)) {
    return EDITORIAL_PHOTOS.serviceDeveloping;
  }
  if (category === 'LENS' || /lens|nikkor|50mm|35mm/.test(lower)) {
    return EDITORIAL_PHOTOS.archiveReels;
  }
  if (category === 'ACCESSORY') return EDITORIAL_PHOTOS.serviceArchiveRolls;
  return EDITORIAL_PHOTOS.marketplaceCameras;
}

/**
 * Reference photographic catalog header per equipment category with 16:10 crop,
 * smooth zoom-on-hover, dark scrim, and condition badge.
 */
export function EquipmentVisual({
  category,
  categoryLabel,
  conditionLabel,
  typeLabel,
  referenceLabel,
  title,
}: EquipmentVisualProps) {
  const photo = pickCatalogPhoto(category, title);

  return (
    <div className="fl-mkt-equip-photo-wrap">
      <CinematicImage
        src={photo.src}
        alt={`${categoryLabel} — ${conditionLabel}`}
        width={photo.width}
        height={photo.height}
        aspectRatio="16 / 10"
        loading="lazy"
      />
      <div className="fl-mkt-equip-scrim" aria-hidden="true" />
      <div className="fl-mkt-equip-overlay">
        <span className="fl-mkt-equip-chip">
          {categoryLabel} • {typeLabel}
        </span>
        <span className="fl-mkt-equip-cond" aria-label={referenceLabel}>
          {conditionLabel}
        </span>
      </div>
    </div>
  );
}
