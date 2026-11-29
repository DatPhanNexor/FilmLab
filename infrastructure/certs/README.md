# FilmLab TLS Certificates Directory

Do **NOT** commit private keys or self-generated dummy CAs here.

For Supabase Cloud Hybrid (`Mode 4`) strict `verify-full` TLS verification against Supabase Session Pooler (`*.pooler.supabase.com:5432`):

1. Download your official `prod-ca-2021.crt` directly from **Supabase Dashboard -> Project Settings -> Database -> SSL Configuration**.
2. Save it to `infrastructure/certs/prod-ca-2021.crt` (already ignored by `.gitignore` for `*.crt` / `*.pem` — confirm before commit).
3. Verify its SHA-256 fingerprint matches Supabase's official Root 2021 CA (`80:70:25:AD:50:D4:ED:21:9D:2C:9C:7D:29:9C:00:4F:82:4E:B0:0C:F7:F6:5A:FE:F6:07:D0:7B:72:E6:CA:FA`).
4. Set `PG_SSL_CA_PATH=./infrastructure/certs/prod-ca-2021.crt` locally or `/app/certs/prod-ca-2021.crt` inside Cloud Hybrid Docker containers.
