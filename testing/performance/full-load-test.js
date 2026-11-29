/**
 * FilmLab Enterprise Burst & Rate-Limit Resilience Test (k6 — Directive V3 Section 18)
 * Drives up to 30 concurrent VUs from a single IP against API Gateway (`120 req/min/IP` @nestjs/throttler)
 * to verify high-RPS burst stability, strict 429 rate-limit enforcement, and 0% 5xx server failures.
 */
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter } from 'k6/metrics';

const status200 = new Counter('filmlab_status_200');
const status429 = new Counter('filmlab_status_429');
const status5xx = new Counter('filmlab_status_5xx');

export const options = {
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
  stages: [
    { duration: '10s', target: 10 },
    { duration: '20s', target: 30 },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    filmlab_status_5xx: ['count==0'],
    filmlab_status_429: ['count>0'],
    http_req_duration: ['p(95)<100', 'p(99)<250'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://api-gateway:3000';

export default function () {
  const r1 = http.get(`${BASE_URL}/health`, { tags: { endpoint: 'health' } });
  const r2 = http.get(`${BASE_URL}/api/v1/labs?filmFormat=35mm`, { tags: { endpoint: 'labs_list' } });

  for (const r of [r1, r2]) {
    if (r.status === 200) status200.add(1);
    else if (r.status === 429) status429.add(1);
    else if (r.status >= 500) status5xx.add(1);
    check(r, {
      'status is 200 or 429 (no 5xx)': (res) => res.status === 200 || res.status === 429,
    });
  }
  sleep(0.25);
}

export function handleSummary(data) {
  const m = data.metrics;
  const d = m.http_req_duration ? m.http_req_duration.values : {};
  const summary = {
    timestamp: new Date().toISOString(),
    testType: 'BURST_30VU_RATE_LIMIT_RESILIENCE',
    targetBaseUrl: BASE_URL,
    vusMax: m.vus_max ? m.vus_max.values.max : 0,
    totalRequests: m.http_reqs ? m.http_reqs.values.count : 0,
    throughputRps: m.http_reqs ? Number(m.http_reqs.values.rate.toFixed(2)) : 0,
    status200Count: m.filmlab_status_200 ? m.filmlab_status_200.values.count : 0,
    status429Count: m.filmlab_status_429 ? m.filmlab_status_429.values.count : 0,
    status5xxCount: m.filmlab_status_5xx ? m.filmlab_status_5xx.values.count : 0,
    latencyMs: {
      avg: Number((d.avg ?? 0).toFixed(2)),
      p50: Number((d.med ?? 0).toFixed(2)),
      p90: Number((d['p(90)'] ?? 0).toFixed(2)),
      p95: Number((d['p(95)'] ?? 0).toFixed(2)),
      p99: Number((d['p(99)'] ?? 0).toFixed(2)),
      max: Number((d.max ?? 0).toFixed(2)),
    },
    thresholdsPassed: Object.values(data.metrics).every((metric) =>
      !metric.thresholds || Object.values(metric.thresholds).every((t) => t.ok),
    ),
  };
  return {
    stdout: JSON.stringify(summary, null, 2) + '\n',
    '/results/k6-burst-ratelimit-summary.json': JSON.stringify(summary, null, 2),
  };
}
