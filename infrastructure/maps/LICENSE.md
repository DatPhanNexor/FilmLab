# FilmLab Local Geographic Map Assets — Attribution & Licensing

All regional map extracts, styles, sprites, and font glyphs provisioned by `scripts/setup-map-assets.ps1` derive exclusively from open-licensed geographic data:

1. **Map Data (Regional PMTiles Extract `filmlab-vn-metro.pmtiles`):**
   - **Source:** Protomaps Daily Build (`20261201.pmtiles`, Basemap schema `v4.15.2`), compiled via Planetiler from **OpenStreetMap** (`© OpenStreetMap contributors`) and Natural Earth.
   - **Data License:** **Open Database License (ODbL 1.0)** — https://opendatacommons.org/licenses/odbl/
   - **Protomaps Basemap Schema / Tooling:** **BSD 3-Clause License** — https://github.com/protomaps/basemaps
2. **Typography Glyphs (`Noto Sans Regular`, `Noto Sans Medium`, `Noto Sans Italic`):**
   - **Source:** Protomaps `basemaps-assets` (Google Noto Sans SDF glyphs covering Basic Latin, Latin Extended-A/B, and Vietnamese Extended Additional).
   - **License:** **SIL Open Font License 1.1 (OFL-1.1)** — see extracted `infrastructure/maps/fonts/OFL.txt`.
3. **Cartographic Sprites (`sprites/v4/light*`, `sprites/v4/dark*`):**
   - **Source:** Protomaps `basemaps-assets` v4 icon sprites (`CC0 1.0` / `BSD-3`).

**Compliance Guardrails:**
- FilmLab extracts ONLY compact regional metro corridors (`Ho Chi Minh City`, `Hanoi`, and `Da Nang`) directly via `go-pmtiles extract` HTTP Range requests.
- FilmLab does NOT scrape or bulk-download public Google Maps or `tile.openstreetmap.org` PNG tiles.
- Real-time traffic, Street View, satellite imagery, and proprietary Google routing are NOT claimed.
