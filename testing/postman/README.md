# FilmLab Postman Testing Guide

## Collections
1. `FilmLab.Core.postman_collection.json` — Phase 1 End-to-End API suite (Gateway -> Profile -> Lab -> Order -> Workflow).
2. `FilmLab.Full.postman_collection.json` — Full 13-Microservice live suite via Gateway (`:3000`) covering Auth/Dev Token, Profile, Lab, Order, Kafka Event Workflow, Payment HMAC, Marketplace, Community, Review, AI (RAG/KG/Search), Notifications, and Platform Ops.
3. `FilmLab.Security.postman_collection.json` — OWASP API Security Top 10 negative checks.

## Environments
- `FilmLab.Local.postman_environment.json` (`base_url = http://localhost:3000`)
- `FilmLab.Demo.postman_environment.json` (cloud template — never commit real tokens)

## Running Live with Newman CLI
```powershell
npx.cmd -y newman run .\testing\postman\FilmLab.Full.postman_collection.json -e .\testing\postman\FilmLab.Local.postman_environment.json
```
