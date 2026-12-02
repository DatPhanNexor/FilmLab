# FilmLab Photography Asset Licenses & Provenance

This document records the verified origin, copyright license, attribution terms, file size, dimensions, cryptographic digest (SHA-256), and perceptual fingerprint (64-bit dHash) for every photographic asset bundled in **FilmLab** (`frontend/src/assets/images/` and `mobile/assets/images/`).

Machine-readable manifest: [IMAGE_PROVENANCE.json](frontend/src/assets/images/IMAGE_PROVENANCE.json)
Automated verification script: [audit-image-assets.mjs](testing/scripts/audit-image-assets.mjs)

## Asset Governance & Non-Duplication Policy

1. **Verified Licensing & Transparent Provenance**: All 18 bundled assets (`17` Web + `1` Mobile) are either curated open-licensed human photography (`Pexels`, `Unsplash`, `CC0 1.0`, `CC BY 4.0`, `CC BY-SA 2.0`, `CC BY-SA 4.0`) or transparently labeled project-owned studio artwork (`HERO-03`, `SVC-01`, recorded with `aiGenerated: true`), with zero external runtime hotlinks or watermarks.
2. **Hero Slide Isolation**: Hero Slides `01–05` (`HERO-01` .. `HERO-05`) are dedicated exclusively to the Homepage Hero Carousel (`HeroCarousel.tsx`) and are never reused in service cards, featured labs, AI cards, banners, or mobile hero screens.
3. **One Slot — One Asset**: Every independent UI surface owns a strictly unique asset (`0` shared image keys across components, `0` duplicate SHA-256 digests, minimum pairwise 64-bit dHash Hamming distance = `17`).
4. **Honest Visual Representation**: Editorial and category photos illustrate darkroom workflows, film stocks, and analog equipment generally; they are never misrepresented as verified photos of a specific customer Film Lab interior, seller listing, or private scan.

## Verified Asset Inventory (`18` Assets, `2.051 MiB` Total)

| Asset ID | Scope | Local Path | Dimensions | Size (B) | Provider | Creator | License | Source |
| :--- | :--- | :--- | :--- | ---: | :--- | :--- | :--- | :--- |
| `HERO-01` | Hero Slide 01 (`analog`) | `frontend/src/assets/images/hero/slide-01-analog-story.webp` | `1440x960` | 55,548 | Pexels | Pexels Contributor | [Pexels License](https://www.pexels.com/license/) | [Pexels 31950665](https://www.pexels.com/photo/vintage-analog-camera-with-film-on-wooden-table-31950665/) |
| `HERO-02` | Hero Slide 02 (`discovery`) | `frontend/src/assets/images/hero/slide-02-lab-discovery.webp` | `1440x960` | 196,912 | Pexels | Pexels Contributor | [Pexels License](https://www.pexels.com/license/) | [Pexels 10276253](https://www.pexels.com/photo/10276253/) |
| `HERO-03` | Hero Slide 03 (`processing`) | `frontend/src/assets/images/hero/slide-03-darkroom-journey.webp` | `1440x960` | 112,052 | FilmLab Studio (`aiGenerated: true`) | FilmLab Engineering | Project-owned editorial asset | Generated darkroom rack & drying cabinet (`gemini-3.1-flash-image`) |
| `HERO-04` | Hero Slide 04 (`archive`) | `frontend/src/assets/images/hero/slide-04-digital-archive.webp` | `1440x960` | 233,866 | Pexels | Pexels Contributor | [Pexels License](https://www.pexels.com/license/) | [Pexels 10311958](https://www.pexels.com/photo/10311958/) |
| `HERO-05` | Hero Slide 05 (`ai`) | `frontend/src/assets/images/hero/slide-05-ai-studio.webp` | `1280x853` | 99,934 | Wikimedia Commons | `screaming_monkey` | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0) | [Leica M6 2.jpg](https://commons.wikimedia.org/wiki/File:Leica_M6_2.jpg) |
| `SVC-01` | Service Pillar — Developing | `frontend/src/assets/images/services/film-developing-darkroom.webp` | `960x640` | 65,182 | FilmLab Studio (`aiGenerated: true`) | FilmLab Engineering | Project-owned editorial asset | Generated developing counter (`gemini-3.1-flash-image`) |
| `SVC-02` | Service Pillar — Scanning | `frontend/src/assets/images/services/film-scanning-light-table.webp` | `1080x720` | 115,756 | Wikimedia Commons | `TaurusEmerald` | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | [Lasergraphics ScanStation 65.jpg](https://commons.wikimedia.org/wiki/File:Lasergraphics_ScanStation_65.jpg) |
| `SVC-03` | Service Pillar — Printing | `frontend/src/assets/images/services/photo-printing-color-film.webp` | `960x640` | 86,926 | Pexels | Pexels Contributor | [Pexels License](https://www.pexels.com/license/) | [Pexels 10276239](https://www.pexels.com/photo/man-developing-camera-film-on-light-table-10276239/) |
| `SVC-04` | Service Pillar — Digital Archive | `frontend/src/assets/images/archive/film-reels-wooden-surface.webp` | `1080x720` | 156,632 | Pexels | Pexels Contributor | [Pexels License](https://www.pexels.com/license/) | [Pexels 32759885](https://www.pexels.com/photo/vintage-camera-with-film-reels-on-wooden-surface-32759885/) |
| `LAB-01` | Featured Lab Cover 01 | `frontend/src/assets/images/labs/editorial-135-rolls.webp` | `1080x720` | 267,858 | Wikimedia Commons | `Petar Milošević` | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | [Used 135 film cartridges.jpg](https://commons.wikimedia.org/wiki/File:Used_135_film_cartridges.jpg) |
| `LAB-02` | Featured Lab Cover 02 | `frontend/src/assets/images/labs/editorial-gold-agfa.webp` | `1080x720` | 97,058 | Pexels | Pexels Contributor | [Pexels License](https://www.pexels.com/license/) | [Pexels 5395856](https://www.pexels.com/photo/5395856/) |
| `AI-01` | AI Editorial Frame | `frontend/src/assets/images/ai/editorial-leica-m6-studio.webp` | `1080x720` | 82,500 | Wikimedia Commons | `Noqqe` | [CC0 1.0](http://creativecommons.org/publicdomain/zero/1.0/deed.en) | [Leica M6.jpg](https://commons.wikimedia.org/wiki/File:Leica_M6.jpg) |
| `ARC-01` | Digital Archive Banner | `frontend/src/assets/images/services/digital-film-archive-negative.webp` | `960x640` | 162,542 | Unsplash | Unsplash Contributor | [Unsplash License](https://unsplash.com/license) | [Unsplash photo](https://unsplash.com/photos/photo-1653383195904-ec1ec92e1e0f) |
| `MKT-01` | Home Marketplace Card | `frontend/src/assets/images/marketplace/film-rolls-collection.webp` | `960x640` | 34,652 | Pexels | Pexels Contributor | [Pexels License](https://www.pexels.com/license/) | [Pexels 3653770](https://www.pexels.com/photo/3653770/) |
| `MKT-02` | Marketplace Page Banner | `frontend/src/assets/images/marketplace/retro-cameras-collection.webp` | `1080x720` | 129,316 | Pexels | Pexels Contributor | [Pexels License](https://www.pexels.com/license/) | [Pexels 4993237](https://www.pexels.com/photo/set-of-retro-cameras-on-wooden-table-4993237/) |
| `COM-01` | Home Community Card | `frontend/src/assets/images/community/darkroom-monochrome-workshop.webp` | `960x640` | 129,162 | Wikimedia Commons | `Pontte` | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0) | [Petri ES Auto and 35mm film cartridges.jpg](https://commons.wikimedia.org/wiki/File:Petri_ES_Auto_and_35mm_film_cartridges.jpg) |
| `COM-02` | Community Page Banner | `frontend/src/assets/images/community/analog-editorial-film.webp` | `960x640` | 44,784 | Pexels | Pexels Contributor | [Pexels License](https://www.pexels.com/license/) | [Pexels 16104735](https://www.pexels.com/photo/16104735/) |
| `MOB-01` | Flutter Mobile Hero | `mobile/assets/images/hero-film-camera.webp` | `960x640` | 79,940 | Wikimedia Commons | `Gaurav Dhwaj Khadka` | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | [Nikon FM2 camera.jpg](https://commons.wikimedia.org/wiki/File:Nikon_FM2_camera.jpg) |

## Attribution Notices for Creative Commons Assets

Where Creative Commons Attribution (`CC BY 4.0`) and Attribution-ShareAlike (`CC BY-SA 2.0` / `CC BY-SA 4.0`) photography is bundled and converted to `.webp` for web/mobile delivery (`HERO-05`, `SVC-02`, `LAB-01`, `COM-01`, `MOB-01`), original authors, source URLs, and license links are explicitly credited above.
