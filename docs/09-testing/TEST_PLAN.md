# TEST PLAN & QUALITY GATES — FILMLAB

## 1. Test Pyramid
1. **Backend Unit Tests (`backend/test/unit/*.spec.ts`)**: Integer VND pricing, Order & FilmJob state machines, HMAC internal trust tokens, sensitive log redaction.
2. **Backend E2E & Security Negative Suite (`backend/test/e2e/phase1-core-lifecycle.spec.ts`)**: Boots all 5 Phase 1 NestJS apps (`api-gateway`, `profile`, `lab`, `order`, `workflow`) over real HTTP and verifies:
   - Gateway health aggregation
   - Expired & forged JWT rejection (`401`)
   - Profile default `CUSTOMER`, blocked self-elevation (`400`), blocked BFLA (`403`), blocked BOLA (`403`), Admin role governance
   - Lab registration (`PENDING_APPROVAL`), hidden from public discovery until Admin approval, filtered discovery
   - Multi-roll order creation with server-side price snapshot immunity to subsequent price edits
   - Blocked client price tampering (`400`), blocked BOLA order read (`403`), blocked cross-tenant Lab B access (`403`)
   - Order confirmation -> `order.confirmed.v1` -> 2 `film_jobs` created -> duplicate confirm blocked (`409`) -> duplicate event replay deduplicated
   - Illegal stage skip blocked (`409`), sequential 8-stage progression on both rolls -> `workflow.completed.v1` -> Order transitions to `COMPLETED`
3. **Frontend Automated Tests (`frontend/tests/*.test.{ts,tsx}`)**:
   - 100% VI | EN translation key parity across all 8 namespaces
   - Instant `VI | EN` switch preserving live React Hook Form input without reload
   - Light / Dark / System theme toggling, DOM attribute update, and `localStorage` persistence
   - Role guard rendering Permission Denied for unauthorized routes
4. **API / Postman Collections (`testing/postman/`)**: Core E2E & Security Negative collections ready for Postman / Newman.
5. **Performance Testing (`testing/performance/{baseline,full}-load-test.js`)**: k6 load profiles executed via `grafana/k6:0.54.0` measuring throughput, p50/p95/p99 latency, and rate-limit resilience (`PERFORMANCE_REPORT.md`).
