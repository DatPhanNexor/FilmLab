# LOCAL SETUP & DEVELOPER GUIDE (WINDOWS POWERSHELL)

**Docker Compose Project:** `film-lab`
**Workspace Root:** `D:\Project\FilmLab`

## Prerequisites
- **Node.js 24 LTS** (`v24.18.0+`)
- **Docker Desktop** (`29.6+` / Compose `v5.x`)
- **Git** (`2.55+`)
- **Flutter 3.38.5** + **Android SDK 36.1.0** + **JDK 21** (for `mobile/`)

> **Windows ExecutionPolicy Note:** Invoke scripts via `powershell -ExecutionPolicy Bypass -File .\scripts\<script>.ps1`, and run `npm.cmd` / `npx.cmd` in automated PowerShell commands.

## Step-by-Step Setup & 4 Docker Operating Modes
1. **Check workstation health & port availability:**
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\scripts\doctor.ps1
   ```
2. **Install locked dependencies (`backend/`, `frontend/`, `mobile/`) & generate Prisma 7 clients:**
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\scripts\setup.ps1
   ```
3. **Choose an operating mode (`name: film-lab`):**
   - **Mode 1 — CORE (8 containers: Frontend, Gateway, Postgres, Apache Kafka KRaft, Profile, Lab, Order, Workflow):**
     ```powershell
     powershell -ExecutionPolicy Bypass -File .\scripts\start-core.ps1
     ```
   - **Mode 2 — FULL (17 containers — all 13 Business Microservices + Gateway + Web + Postgres + Apache Kafka KRaft):**
     ```powershell
     powershell -ExecutionPolicy Bypass -File .\scripts\start-full.ps1
     powershell -ExecutionPolicy Bypass -File .\scripts\migrate.ps1
     powershell -ExecutionPolicy Bypass -File .\scripts\seed.ps1
     powershell -ExecutionPolicy Bypass -File .\scripts\status.ps1
     ```
   - **Mode 3 — DEBUG (exposes `5432` Postgres & `9092` Kafka strictly on `127.0.0.1` loopback):**
     ```powershell
     docker compose --project-directory . -p film-lab -f docker-compose.yml -f infrastructure/compose/full.yml -f infrastructure/compose/debug.yml up -d --wait
     ```
   - **Mode 4 — CLOUD HYBRID:** See [CLOUD_DEPLOYMENT.md](CLOUD_DEPLOYMENT.md) and [SUPABASE_SETUP_GUIDE.md](SUPABASE_SETUP_GUIDE.md).
4. **Port Conflict Mitigation (Multi-Project Docker Host):**
   Override published host ports in `.env` without changing internal container ports:
   ```env
   GATEWAY_HOST_PORT=3100
   FRONTEND_HOST_PORT=5174
   POSTGRES_HOST_PORT=5433
   ```
5. **Run all quality gates, inspect logs, or stop safely (volumes & other Docker projects preserved):**
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\scripts\verify-all.ps1
   node testing\scripts\audit-image-assets.mjs
   node testing\scripts\verify-kafka-resilience.mjs
   powershell -ExecutionPolicy Bypass -File .\scripts\logs.ps1 api-gateway
   powershell -ExecutionPolicy Bypass -File .\scripts\stop.ps1
   ```
6. **Launch Flutter Mobile (`mobile/`):**
   - Android Emulator routes automatically to `http://10.0.2.2:3000/api/v1`:
     ```powershell
     powershell -ExecutionPolicy Bypass -File .\scripts\start-mobile.ps1
     ```
   - Physical Android device via USB (`adb reverse tcp:3000 tcp:3000`) or LAN IP:
     ```powershell
     Set-Location D:\Project\FilmLab\mobile
     flutter run --dart-define=API_BASE_URL=http://<YOUR_LAN_IP>:3000/api/v1
     ```
