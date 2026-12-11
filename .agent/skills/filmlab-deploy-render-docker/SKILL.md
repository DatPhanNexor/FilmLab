---
name: filmlab-deploy-render-docker
description: Configure international-grade Docker Compose (13 microservices + API Gateway + Kafka + Frontend) and Render.com Blueprint (render.yaml) with multi-stage Node 24 LTS Dockerfiles and health checks.
---
# FilmLab Deployment Standard (Docker Compose + Render)
1. **Docker Compose (Full 13-Service + Kafka Demo)**:
   - Multi-stage Node 24 LTS Dockerfiles (uilder -> slim non-root unner).
   - Run **Kafka (KRaft mode — zero ZooKeeper overhead)**, pi-gateway, all 13 NestJS microservices, and rontend with health checks, depends_on: condition: service_healthy, and .env injection.
2. **Render Blueprint (ender.yaml)**:
   - Frontend as Render Static Site (rontend/dist, rewrite /* -> /index.html).
   - Backend API Gateway / online demo service as Render Web Service (healthCheckPath: /health, secrets marked sync: false: SUPABASE_URL, DATABASE_URL, KAFKA_BROKERS, GEMINI_API_KEY, VNP_TMN_CODE, VNP_HASH_SECRET).
3. **Free-Tier Transparency**: Document Render Free spin-down/RAM limits honestly; use Docker Compose to prove all 13 live services + Kafka during technical defense.
