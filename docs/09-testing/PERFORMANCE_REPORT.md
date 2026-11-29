# FilmLab — Live Performance & Load Test Report (k6)

**Execution Date:** 2026-11-26
**Load Generator:** Official `grafana/k6:0.54.0` container attached to `film-lab_filmlab-net`
**Target:** Live `film-lab-api-gateway-1` (`http://api-gateway:3000`) backed by all 13 NestJS Microservices + PostgreSQL 16 + RabbitMQ 3.13
**Raw Summary Artifacts:**
- `testing/reports/performance/k6-baseline-summary.json`
- `testing/reports/performance/k6-burst-ratelimit-summary.json`

---

## 1. Benchmark Summary

| Scenario | Script | VUs | Duration | Requests | Throughput | Error / 5xx Rate | Avg | p50 | p95 | p99 | Thresholds |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **A. Sustained End-to-End Baseline** (Gateway → Profile, Lab, AI + PostgreSQL + JWT, within `120 req/min/IP` quota) | `testing/performance/baseline-load-test.js` | 5–10 | 45s | 74 | 1.64 RPS | **0.00% (`0` errors)** | **7.79 ms** | **6.60 ms** | **14.92 ms** | **19.67 ms** | **PASS** |
| **B. 30-VU Single-IP Burst & Rate-Limit Resilience** (Verifies `@nestjs/throttler` `429` enforcement & zero crashes) | `testing/performance/full-load-test.js` | 30 | 40s | 4,714 | **117.77 RPS** | **`0` 5xx** (`166` × `200`, `4,548` × `429`) | **1.56 ms** | **1.13 ms** | **4.02 ms** | **8.90 ms** | **PASS** |

*(Also recorded earlier during initial 65s 30-VU burst run: `15,052` requests at `230.80 RPS`, `p95 = 3.40 ms`, `0` 5xx errors.)*

---

## 2. Resource Footprint Under / Post-Load (`scripts/status.ps1`)

- **Running Containers:** `17/17` (`13/13` Business Services + `1` API Gateway + `1` Frontend + `2` Infra) — **0 restarts, 0 OOM kills, 100% HEALTHY**
- **Total RAM (Post-Load Steady State):** **`1,095.3 MiB` (`1.07 GiB`)** across all 17 containers
  - API Gateway: `94.03 MiB`
  - Core Services (`profile`, `lab`, `order`, `workflow`): `70.4–83.2 MiB` each
  - Extended & Intelligence Services (`media`..`platform-operations`): `47.7–54.1 MiB` each
  - Frontend Nginx: `16.62 MiB`
  - PostgreSQL 16: `93.78 MiB` (`PG_POOL_MAX=5` per service)
  - RabbitMQ 3.13: `125.1 MiB`
- **Total CPU (Post-Load):** `16.20%` (settling to `0.36%` idle)

---

## 3. Production Scaling Notes

- The API Gateway's default `120 req/min/IP` rate limiter (`@nestjs/throttler`) successfully protected downstream services and PostgreSQL during single-IP 30-VU floods.
- In production behind a reverse proxy/CDN (Cloudflare, ALB, Nginx Ingress), configure `trust proxy` on Express and deploy Redis-backed rate limiting if horizontally scaling multiple `api-gateway` replicas.

---

## 4. Reproducibility Commands

```powershell
# Scenario A — Sustained End-to-End DB/Auth Baseline
docker run --rm --network film-lab_filmlab-net `
  -v D:\Project\FilmLab\testing\performance:/scripts:ro `
  -v D:\Project\FilmLab\testing\reports\performance:/results `
  grafana/k6:0.54.0 run -e BASE_URL=http://api-gateway:3000 /scripts/baseline-load-test.js

# Scenario B — 30-VU Burst & Rate-Limit Resilience
docker run --rm --network film-lab_filmlab-net `
  -v D:\Project\FilmLab\testing\performance:/scripts:ro `
  -v D:\Project\FilmLab\testing\reports\performance:/results `
  grafana/k6:0.54.0 run -e BASE_URL=http://api-gateway:3000 /scripts/full-load-test.js
```
