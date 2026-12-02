# FilmLab Performance, Latency, Resource & Web Vitals Comparison Report

**Measurement Date:** 2026-12-02
**Load Tool:** Official `grafana/k6` container attached to `film-lab_filmlab-net`
**Web Browser Telemetry:** Headless Chromium `PerformanceNavigationTiming` & `PerformanceObserver` (`web-vitals-report.json`)

---

## 1. Messaging Architecture & Stack Footprint Comparison (RabbitMQ Baseline -> Apache Kafka KRaft)

| Metric | Previous Baseline (RabbitMQ 3.13 + V6/V11) | Current Architecture (Apache Kafka 4.4.0 KRaft + vNext) | Delta / Explanation |
|---|---|---|---|
| **Running Containers (`film-lab`)** | `17/17` (`13` Biz + Gateway + Web + PG + RMQ) | **`17/17`** (`13` Biz + Gateway + Web + PG + **Kafka KRaft**) | Same `17` container ceiling (`0` extra services/containers) |
| **Total Steady Stack RAM** | `1,095.3 MiB` (`1.07 GiB`) | **`1,200.5 MiB` (`1.17 GiB`)** | `+105.2 MiB` (`+9.6%`) due to JVM KRaft broker overhead (`413.3 MiB`) vs RabbitMQ Erlang (`125.1 MiB`), offset by `14` NestJS containers averaging `51.7 MiB` |
| **Broker RAM / CPU** | `125.1 MiB` (RabbitMQ) | **`413.3 MiB` / `1.44%` CPU** (Kafka 4.4.0 KRaft within `768 MiB` cap) | Predictable JVM heap ceiling cleanly within Docker memory bounds |
| **Broker Cold Restart & Group Rebalance** | `22.36 s` (`22,358 ms`, RabbitMQ) | **`63.38 s`** (`63,382 ms` final patched broker restart + session expiry + all `4` consumer groups rebalanced) | KRaft broker restart + consumer rebalance completes cleanly without message loss |
| **Live Kafka Round-Trip Throughput** | `59.01 RPS` / `p95=24.75 ms` (`verify-live-runtime`) | **`54.00 – 59.01 RPS`** (`p95=25.75–40.04 ms`, `0.00%` error) | Preserves low latency while adding partitioned key ordering & Kafka AI KB streaming |

---

## 2. Live API Gateway Load & Burst Resilience (`k6`)

Raw JSON summaries: [k6-baseline-summary.json](../../testing/reports/performance/k6-baseline-summary.json) · [k6-burst-ratelimit-summary.json](../../testing/reports/performance/k6-burst-ratelimit-summary.json)

| Scenario | Previous V6 Baseline | Current Kafka vNext Measurement | Thresholds |
|---|---|---|---|
| **A. Sustained E2E Baseline (`baseline-load-test.js`, `5–10` VUs, `45s`)** | `74` reqs, `1.64 RPS`, `0%` err, `avg=7.79 ms`, `p50=6.60 ms`, `p95=14.92 ms`, `p99=19.67 ms` | `74` reqs, `1.64 RPS`, **`0.00%` err**, `avg=9.28 ms`, `p50=6.19 ms`, **`p95=21.61 ms`**, `p99=57.12 ms`, `max=70.57 ms` | **PASS** |
| **B. 30-VU Single-IP Burst (`full-load-test.js`, `30` VUs, `40s`)** | `4,714` reqs, `117.77 RPS`, `0` 5xx (`166`×200, `4,548`×429), `p95=4.02 ms`, `p99=8.90 ms` | `4,686` reqs, **`116.45 RPS`**, **`0` 5xx** (`240`×200, `4,446`×429), `avg=2.46 ms`, `p50=1.16 ms`, **`p95=8.06 ms`**, **`p99=36.54 ms`** | **PASS** (`p95 < 100ms`, `p99 < 250ms`) |

---

## 3. Frontend Bundle Size, Asset Budget & Chromium Web Vitals

Raw Web Vitals artifact: [web-vitals-report.json](../../testing/reports/frontend/web-vitals-report.json)
*(Honest note: full Lighthouse CLI score breakdown was not run; real Chrome `PerformanceObserver` Web Vitals below are direct live measurements on `http://127.0.0.1:5173/`.)*

| Viewport | TTFB | FCP | LCP (Element) | CLS | DOMContentLoaded | Resources |
|---|---:|---:|---|---:|---:|---:|
| **Desktop (`1440×900`)** | `7 ms` | `600 ms` | **`621 ms`** (`IMG.fl-hero-img-reveal`) | **`0.0016`** | `331 ms` | `18` |
| **Mobile (`390×844`)** | `4 ms` | `619 ms` | **`647 ms`** (`IMG.fl-hero-img-reveal`) | **`0.0001`** | `331 ms` | `16` |

- **Bundled Visual Asset Payload (`18` total `.webp` files):** `1.547 MiB` total (`17` Web files + `1` Mobile hero `79.9 KB`), eagerly preloading only Slide 01 (`55.5 KB`) + lazily preloading only the immediate next slide (`n+1`).
