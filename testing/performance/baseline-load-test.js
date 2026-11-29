/**
 * FilmLab Sustained End-to-End Baseline Load Test (k6 — Within 120 req/min/IP Gateway Rate Limit)
 * Measures true PostgreSQL + JWT + Proxy latency across API Gateway, Profile, Lab, and AI services with 0% 429 throttling.
 */
import http from 'k6/http';
import { check } from 'k6';

export const options = {
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
  scenarios: {
    sustained_within_quota: {
      executor: 'constant-arrival-rate',
      rate: 95,
      timeUnit: '1m',
      duration: '45s',
      preAllocatedVUs: 5,
      maxVUs: 10,
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<250', 'p(99)<500'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://api-gateway:3000';

export function setup() {
  const loginRes = http.post(
    `${BASE_URL}/api/v1/auth/dev-token`,
    JSON.stringify({ email: 'customer@filmlab.demo' }),
    { headers: { 'Content-Type': 'application/json' } },
  );
  const token = loginRes.status === 201 ? loginRes.json('accessToken') : '';
  const labsRes = http.get(`${BASE_URL}/api/v1/labs`);
  const labs = labsRes.status === 200 ? labsRes.json('data') : [];
  const labId = labs && labs.length > 0 ? labs[0].id : '';
  return { token, labId };
}

export default function (data) {
  const step = __ITER % 5;
  if (step === 0) {
    const r = http.get(`${BASE_URL}/health`, { tags: { endpoint: 'health' } });
    check(r, { 'health 200': (res) => res.status === 200 });
  } else if (step === 1) {
    const r = http.get(`${BASE_URL}/api/v1/labs?filmFormat=35mm`, { tags: { endpoint: 'labs_list' } });
    check(r, { 'labs list 200': (res) => res.status === 200 });
  } else if (step === 2 && data.labId) {
    const r = http.get(`${BASE_URL}/api/v1/labs/${data.labId}/services`, { tags: { endpoint: 'lab_services' } });
    check(r, { 'lab services 200': (res) => res.status === 200 });
  } else if (step === 3 && data.token) {
    const r = http.get(`${BASE_URL}/api/v1/profiles/me`, {
      headers: { Authorization: `Bearer ${data.token}` },
      tags: { endpoint: 'profile_me' },
    });
    check(r, { 'profile me 200': (res) => res.status === 200 });
  } else if (data.token) {
    const r = http.get(`${BASE_URL}/api/v1/ai/knowledge-graph/neighbors?entity=Portra`, {
      headers: { Authorization: `Bearer ${data.token}` },
      tags: { endpoint: 'ai_kg' },
    });
    check(r, { 'ai kg 200': (res) => res.status === 200 });
  }
}

export function handleSummary(data) {
  const m = data.metrics;
  const d = m.http_req_duration ? m.http_req_duration.values : {};
  const summary = {
    timestamp: new Date().toISOString(),
    testType: 'SUSTAINED_END_TO_END_BASELINE_WITHIN_GATEWAY_QUOTA',
    targetBaseUrl: BASE_URL,
    vusMax: m.vus_max ? m.vus_max.values.max : 0,
    totalRequests: m.http_reqs ? m.http_reqs.values.count : 0,
    throughputRps: m.http_reqs ? Number(m.http_reqs.values.rate.toFixed(2)) : 0,
    errorRate: m.http_req_failed ? Number(m.http_req_failed.values.rate.toFixed(5)) : 0,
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
    '/results/k6-baseline-summary.json': JSON.stringify(summary, null, 2),
  };
}
