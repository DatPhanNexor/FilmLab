<p align="center">
  <img src=".github/assets/filmlab-logo.png" alt="FilmLab Logo" width="260" />
</p>

<h1 align="center">
  AI-powered Platform Connecting Film Photography Enthusiasts with Film Processing Labs
</h1>

<p align="center">
  <a href="https://github.com/DatPhanNexor/FilmLab/actions/workflows/ci.yml"><img src="https://github.com/DatPhanNexor/FilmLab/actions/workflows/ci.yml/badge.svg" alt="CI Pipeline" /></a>
  <a href="https://github.com/DatPhanNexor/FilmLab/actions/workflows/devsecops-2026.yml"><img src="https://github.com/DatPhanNexor/FilmLab/actions/workflows/devsecops-2026.yml/badge.svg" alt="DevSecOps 2026" /></a>
</p>

> **Nền tảng kết nối cộng đồng nhiếp ảnh phim và các Film Lab (MiniLab) tích hợp AI**

`FilmLab` là nền tảng kết nối người yêu nhiếp ảnh phim với các phòng lab tráng rửa và số hóa phim, hỗ trợ quản lý dịch vụ, theo dõi đơn hàng, lưu trữ ảnh và phát triển cộng đồng nhiếp ảnh.

Hệ thống được thiết kế theo kiến trúc **Microservices** gồm **1 API Gateway** và **13 business services** xây dựng bằng **NestJS (TypeScript)**, cô lập dữ liệu theo **13 schema PostgreSQL (`pgvector`)**, đồng bộ bất đồng bộ qua **Apache Kafka (KRaft)** với mô hình **Transactional Outbox / Idempotent Consumer Inbox**, kết hợp giao diện Web (**React + Vite**), ứng dụng di động (**Flutter**) và **5 module AI** (RAG, gợi ý lab, tìm kiếm ngữ nghĩa, Knowledge Graph và đánh giá ảnh scan có kiểm soát đồng thuận).

---

## 1. Tính năng chính

| Nhóm nghiệp vụ | Vai trò chính | Tính năng đã triển khai & phạm vi thực tế |
|---|---|---|
| **Tìm & so sánh Film Lab** | `CUSTOMER`, Khách | Tìm kiếm, lọc theo thành phố/khổ phim (`35mm`, `120`)/quy trình (`C-41`, `B&W`, `ECN-2`, `E-6`), so sánh lab và xem bản đồ vector tự lưu trữ MapLibre + Protomaps PMTiles (TP.HCM, Hà Nội, Đà Nẵng). |
| **Đặt dịch vụ & vận hành phòng tối** | `CUSTOMER`, `LAB_OWNER`, `STAFF` | Tạo đơn nhiều cuộn phim với đơn giá VND đối chiếu trực tiếp từ `lab` service; quản lý vòng đời xử lý **8 công đoạn** (`WAITING_FOR_FILM` → `COMPLETED`) cho từng cuộn phim. |
| **Lưu trữ ảnh số (Digital Film Archive)** | `CUSTOMER`, `LAB_OWNER`, `STAFF` | Lab tải ảnh scan (kiểm tra magic bytes), cấp signed URL riêng tư theo chủ sở hữu, quản lý album và bật/tắt `aiConsent` cho từng ảnh; hỗ trợ lưu trữ cục bộ hoặc Supabase Storage (Cloud Hybrid). |
| **Thanh toán, giao nhận & thông báo** | `CUSTOMER`, `DELIVERY_PARTNER`, `ADMIN` | Thanh toán **VNPay Sandbox v2.1.0** (ký HMAC-SHA512, IPN chống trùng lặp, phí nền tảng 5%) và theo dõi giao nhận 6 bước ở chế độ **Sandbox/mô phỏng**; thông báo sự kiện bất đồng bộ qua Kafka. |
| **Chợ thiết bị & Cộng đồng** | `CUSTOMER`, `EXPERT`, `ADMIN` | Rao bán/trao đổi máy ảnh, ống kính, cuộn phim (**Sandbox**), đánh giá lab/người bán có kiểm tra trùng; bài viết hướng dẫn, hỏi đáp, đăng ký workshop/photowalk và duyệt tri thức đưa vào kho AI. |
| **AI Studio (5 module)** | `CUSTOMER`, `ADMIN` | Trợ lý RAG, gợi ý Film Lab theo ràng buộc cứng, tìm kiếm ngữ nghĩa lai, Knowledge Graph nhiếp ảnh phim và kiểm tra chất lượng ảnh scan bằng heuristic (Deep Learning ONNX thuộc phạm vi nghiên cứu). |

---

## 2. Kiến trúc hệ thống

Hệ thống tổ chức theo mô hình **1 API Gateway (`:3000`) + 13 Business Microservices (`:3001`–`:3013`)** độc lập build/deploy trong monorepo `backend/`. Mỗi service chỉ sử dụng tài khoản PostgreSQL quyền tối thiểu (`svc_*`) truy cập schema riêng, không join chéo schema. Giao tiếp nội bộ được ký HMAC giữa Gateway và các service; luồng nghiệp vụ dài và thông báo dùng **Apache Kafka 4.4.0 (KRaft)** với 7 domain topics (3 partition/topic) và 7 Dead-Letter Topics (`.dlq`).

```mermaid
flowchart TD
    Web["Web Portal (React + Vite :5173)"] --> GW["API Gateway (NestJS :3000)"]
    Mobile["Mobile App (Flutter)"] --> GW
    GW -.->|JWKS Cloud / Dev JWT| Auth["Supabase Auth (Tùy chọn)"]
    GW --> Core["Core Services: profile :3001 · lab :3002 · order :3003 · workflow :3004"]
    GW --> Biz["Extended Services: media · payment · logistics · marketplace · community · review · notification · platform-ops (:3005-:3013)"]
    GW --> AI["AI Service (:3011): RAG · RecSys · Semantic · KG · CV"]
    Core & Biz & AI --> PG[("PostgreSQL 16 + pgvector (13 isolated schemas)")]
    Core & Biz & AI <--> Kafka[["Apache Kafka 4.4.0 KRaft (7 Domain Topics + 7 DLQ)"]]
    Biz -.->|Signed Upload| Storage["Supabase Storage (Tùy chọn)"]
    AI -.->|Free Tier / Fallback| Gemini["Gemini API (Tùy chọn)"]
```

**Luồng nghiệp vụ xuyên suốt (Đặt dịch vụ → Nhận ảnh scan):**
1. **Đồng bộ (REST):** `Web/Mobile` gọi `POST /api/v1/orders` qua API Gateway → `order` gọi nội bộ `lab` (`POST /internal/labs/:labId/services/validate`) để lấy giá VND chính thức, lưu `price_snapshot` và ghi `orders.outbox_events`.
2. **Bất đồng bộ (Kafka Outbox/Inbox):** Khi lab xác nhận đơn (`PENDING → CONFIRMED`), Outbox Relay phát `order.confirmed.v1` lên `filmlab.order.events.v1` (partition key `orderId`, `acks=-1`). Nhóm consumer `filmlab.workflow.cg` khử trùng qua `workflows.processed_events`, tự tạo `film_job` cho từng cuộn phim rồi mới commit offset thủ công.
3. **Cập nhật tiến độ & trả ảnh:** Lab chuyển dần 8 trạng thái trên `workflow` (`workflow.stage-changed.v1`, `workflow.completed.v1` cập nhật đơn `COMPLETED`) và tải ảnh scan lên `media` (`media.uploaded.v1`). `notification` tiêu thụ các sự kiện để tạo thông báo cho khách hàng xem ảnh tại Digital Film Archive.

---

## 3. Công nghệ sử dụng

| Thành phần | Công nghệ | Vai trò |
|---|---|---|
| **Backend & API** | NestJS, TypeScript, Prisma ORM, Swagger (OpenAPI) | 1 API Gateway + 13 microservices, validate DTO, tài liệu API hợp nhất tại `/docs`. |
| **Cơ sở dữ liệu** | PostgreSQL 16, `pgvector` | Lưu trữ cô lập theo 13 schema nghiệp vụ, tài khoản `svc_*` và vector tìm kiếm ngữ nghĩa. |
| **Message Broker** | Apache Kafka 4.4.0 (KRaft), KafkaJS | Truyền sự kiện bất đồng bộ qua 7 domain topics + 7 DLQ, hỗ trợ Outbox/Inbox và retry giới hạn. |
| **Web Frontend** | React, Vite, TypeScript, Tailwind CSS, MapLibre GL JS, Protomaps PMTiles | Cổng Web đa vai trò, hỗ trợ song ngữ `VI \| EN`, giao diện `Light \| Dark \| System` và bản đồ vector tự lưu trữ. |
| **Mobile App** | Flutter, Riverpod, Dio, GoRouter, Flutter Secure Storage | Ứng dụng đồng hành cho người chụp phim (khám phá lab, đặt dịch vụ, theo dõi đơn, archive, AI). |
| **AI & Xử lý ảnh** | Gemini API (tùy chọn), `pgvector`, thuật toán cục bộ & heuristic | RAG có trích dẫn, gợi ý theo ràng buộc cứng, tìm kiếm ngữ nghĩa lai, Knowledge Graph và chấm ảnh heuristic. |
| **Xác thực & Hạ tầng** | Supabase Auth/Storage (tùy chọn), Docker Compose, Nginx, GitHub Actions | Xác thực JWT/RBAC 6 vai trò, đóng gói container hardening và pipeline CI/DevSecOps. |

---

## 4. Hướng dẫn chạy và demo nhanh

Quy trình mặc định dưới đây chạy **Full Mode (`start-full.ps1`)** gồm đủ 17 container (13 microservices, API Gateway, Web, PostgreSQL và Kafka) trên **Windows PowerShell**, không yêu cầu API key bên ngoài. *(Khác biệt: `scripts\start-core.ps1` chỉ bật 8 container gồm Gateway, Web, PostgreSQL, Kafka và 4 service lõi `profile`, `lab`, `order`, `workflow`.)*

**Điều kiện cài đặt:** Docker Desktop (đang chạy), Git và Node.js 24 LTS *(cần thêm Flutter SDK nếu muốn chạy ứng dụng `mobile/`)*.

```powershell
# 1. Tạo file môi trường cục bộ từ mẫu (đặt ALLOW_DEV_JWT_FALLBACK=true để dùng Demo Switcher không cần Supabase)
Copy-Item .env.example .env

# 2. (Tùy chọn, chạy 1 lần) Tải dữ liệu bản đồ vector PMTiles & font cục bộ
powershell -ExecutionPolicy Bypass -File .\scripts\setup-map-assets.ps1

# 3. Khởi động toàn bộ hệ thống (17 containers), chạy migration 001-008 & nạp dữ liệu mẫu
powershell -ExecutionPolicy Bypass -File .\scripts\start-full.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\migrate.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\seed.ps1

# 4. Kiểm tra trạng thái container và endpoint
powershell -ExecutionPolicy Bypass -File .\scripts\health-check.ps1
```

**Địa chỉ truy cập mặc định:**
- **Web Portal:** `http://localhost:5173` (các trang chính: `/labs`, `/labs/compare`, `/customer/orders`, `/customer/archive`, `/lab-portal`, `/marketplace`, `/community`, `/ai`, `/login`)
- **API Gateway Health:** `http://localhost:3000/health`
- **OpenAPI / Swagger:** `http://localhost:3000/docs`

**Đăng nhập demo an toàn:** Khi giữ giá trị mẫu của Supabase trong `.env` và đặt `ALLOW_DEV_JWT_FALLBACK=true`, mở `http://localhost:5173/login` để dùng **Demo Role Switcher** chuyển nhanh giữa 6 vai trò (`CUSTOMER`, `LAB_OWNER`, `STAFF`, `EXPERT`, `DELIVERY_PARTNER`, `ADMIN`) mà không cần mật khẩu cứng. Nếu cấu hình Supabase thật, người dùng đăng ký/đăng nhập qua `/register` và `/auth/callback`.

**Kịch bản demo 5 bước:**
1. **Tìm Film Lab (`/labs`, `/labs/compare`):** Khám phá các lab mẫu (`Saigon Silver Darkroom [Demo]`, `Hanoi Analog House [Demo]`), lọc theo `35mm`/`C-41` và so sánh giá.
2. **Đặt dịch vụ (`/customer/orders/new`):** Đăng nhập vai trò `CUSTOMER`, chọn gói tráng/scan (giá lấy trực tiếp từ `lab` service), tạo đơn `PENDING`; thanh toán VNPay và giao nhận chạy ở chế độ **Sandbox**.
3. **Lab tiếp nhận & xử lý (`/lab-portal`):** Chuyển vai trò `LAB_OWNER` hoặc `STAFF`, xác nhận đơn (`order.confirmed.v1` qua Kafka tạo `film_jobs`) và cập nhật tiến độ xử lý từng cuộn phim.
4. **Trả ảnh scan (`/lab-portal`):** Tải ảnh scan mẫu cho đơn hàng qua `media` service (gắn quyền sở hữu khách hàng và tùy chọn `aiConsent`).
5. **Xem kết quả & AI (`/customer/archive`, `/ai`):** Quay lại `CUSTOMER` để xem ảnh qua signed URL trong Digital Film Archive; thử gợi ý lab, Knowledge Graph, trợ lý RAG (dùng trích xuất cục bộ nếu chưa cấu hình `GEMINI_API_KEY`) và đánh giá heuristic chất lượng ảnh scan khi đã cấp `aiConsent`.

```powershell
# Dừng hệ thống an toàn (giữ nguyên Docker volumes và các project khác)
powershell -ExecutionPolicy Bypass -File .\scripts\stop.ps1
```

---

## 5. Cấu trúc dự án

- `backend/` — Monorepo NestJS chứa 1 API Gateway, 13 microservices (`apps/`), thư viện hạ tầng dùng chung (`libs/`), schema Prisma, SQL migrations và seed.
- `frontend/` — Ứng dụng Web React + Vite + TypeScript đa vai trò, tích hợp i18n `VI | EN`, hệ thống theme và bản đồ MapLibre GL JS.
- `mobile/` — Ứng dụng Flutter Android/iOS độc lập kết nối API Gateway cho luồng khách hàng nhiếp ảnh phim.
- `infrastructure/` — Multi-stage Dockerfiles hardening (`docker/`), tệp Docker Compose mở rộng (`compose/`) và tài nguyên bản đồ cục bộ (`maps/`).
- `research/` — Bộ kịch bản đánh giá AI (`evaluation/run-eval.mjs`), manifest dữ liệu và model cards nghiên cứu.
- `scripts/` — Tập script PowerShell tự động hóa cài đặt, khởi động, migration, seed, kiểm tra sức khỏe, bảo mật và dừng hệ thống.
- `testing/` — Bộ kiểm thử tự động: Playwright E2E, Postman/Newman, k6 hiệu năng, kiểm thử chịu lỗi Kafka và kiểm tra bản quyền/provenance ảnh.
- `security/` — Cấu hình tập trung cho các công cụ quét bảo mật (`.gitguardian.yaml`, `.semgrepignore`, `.snyk`, `.pre-commit-config.yaml`).
- `docs/` — Tài liệu kiến trúc (ADR, Event Catalog, AsyncAPI), đặc tả API, cơ sở dữ liệu, thiết kế UI/UX, vận hành, bảo mật và nghiên cứu AI.

---

## 6. AI và nghiên cứu

Dịch vụ `ai` (`:3011`) triển khai **5 module**, tách bạch rõ giữa thuật toán thực thi cục bộ, tích hợp API tùy chọn và hạng mục nghiên cứu:

| Module AI | Đầu vào | Đầu ra | Cơ chế thực tế & giới hạn |
|---|---|---|---|
| **RAG Photography Assistant** | Câu hỏi (`vi`/`en`), tri thức đã duyệt | Câu trả lời kèm trích dẫn nguồn | Đọc tri thức đã duyệt (`community.knowledge-published.v1`), chống prompt injection; dùng Gemini Free Tier khi có `GEMINI_API_KEY`, tự động fallback trích xuất cục bộ khi offline. |
| **Lab Recommender** | Khổ phim, quy trình, thành phố, ngân sách | Danh sách lab xếp hạng & giải thích | Lọc cứng các lab không hỗ trợ khổ phim/hóa chất trước khi chấm điểm theo 4 chiến lược (`popularity`, `rule`, `content`, `hybrid`). |
| **Hybrid Semantic Search** | Truy vấn văn bản, danh mục | Đoạn tri thức liên quan nhất | Tìm kiếm vector `768d` trên `pgvector` (`gemini-embedding-2`) kết hợp fallback cosine `64d` cục bộ + độ phủ từ khóa. |
| **Photography Knowledge Graph** | Tên thực thể (film stock, hóa chất, máy scan) | Đồ thị quan hệ & thực thể lân cận | Truy vấn thực thể/quan hệ từ `ai.kg_entities` và `ai.kg_relations` (16 thực thể, 25 quan hệ chuẩn từ datasheet hãng phim). |
| **Scan Quality Assessment (CV)** | `assetId`, `aiConsent`, giá trị độ sáng/ảnh | Đánh giá độ sáng, tương phản, sắc nét | Chặn `403` nếu `aiConsent=false`; thực thi **heuristic xử lý ảnh cổ điển** (`HEURISTIC_IMAGE_PROCESSING`). Suy luận Deep Learning **ONNX** và đánh giá trên tập nhãn người dùng thực tế ở trạng thái **chưa đánh giá (`NOT_EVALUATED`)**. |

Bộ kịch bản đánh giá tổng hợp nằm tại `research/ai/evaluation/run-eval.mjs`, dùng dữ liệu tổng hợp (synthetic) để kiểm chứng hành vi pipeline, không công bố độ chính xác thực tế chưa đo đạc.

---

## 7. Kiểm thử, bảo mật và tài liệu

- **Xác thực, phân quyền & bảo mật:** Hỗ trợ JWT từ Supabase (`ES256` JWKS) hoặc Dev JWT cục bộ khi bật `ALLOW_DEV_JWT_FALLBACK=true`; áp dụng RBAC 6 vai trò (`CUSTOMER`, `LAB_OWNER`, `STAFF`, `EXPERT`, `DELIVERY_PARTNER`, `ADMIN`), mặc định tài khoản mới là `CUSTOMER`, làm mới cache vai trò tại Gateway khi có thay đổi quyền, ký HMAC header nội bộ, cô lập quyền DB (`svc_*`) và xác thực webhook/IPN có chống replay.
- **Kiểm thử:** Hệ thống có các bộ kiểm thử độc lập gồm Jest (unit & E2E backend), Vitest (frontend), `flutter test` (mobile), Playwright E2E, Newman/Postman, k6, kiểm thử chịu lỗi Kafka (`verify-kafka-resilience.mjs`) và kiểm tra nguồn gốc ảnh (`audit-image-assets.mjs`).
- **GitHub Actions & CI/CD:**
  - [ci.yml](.github/workflows/ci.yml): `backend`, `frontend` + `audit-image-assets.mjs`, `mobile`, `docker-validate`.
  - [devsecops-2026.yml](.github/workflows/devsecops-2026.yml): `secrets-audit`, `sast-semgrep`, `sca-and-sbom`, `iac-and-container-security` (`api-gateway`, `frontend`, `kafka`), `security-regression-tests`.
- **Tài liệu kỹ thuật chính:**
  - Kiến trúc & Sự kiện: [SYSTEM_ARCHITECTURE.md](docs/02-architecture/SYSTEM_ARCHITECTURE.md) · [ARCHITECTURE_DECISIONS.md](docs/02-architecture/ARCHITECTURE_DECISIONS.md) · [EVENT_CATALOG.md](docs/02-architecture/EVENT_CATALOG.md) · [asyncapi-filmlab.yaml](docs/02-architecture/asyncapi-filmlab.yaml)
  - API & Cơ sở dữ liệu: [API_REFERENCE.md](docs/03-api/API_REFERENCE.md) · [DATABASE_DESIGN.md](docs/04-database/DATABASE_DESIGN.md) · [ROLE_PERMISSION_MATRIX.md](docs/03-system-design/ROLE_PERMISSION_MATRIX.md)
  - Vận hành & Kiểm thử: [LOCAL_SETUP.md](docs/07-devops/LOCAL_SETUP.md) · [CLOUD_DEPLOYMENT.md](docs/07-devops/CLOUD_DEPLOYMENT.md) · [RELEASE_READINESS_REPORT.md](docs/09-testing/RELEASE_READINESS_REPORT.md)
  - AI & Bảo mật: [AI_VALIDATION_REPORT.md](docs/10-ai-research/AI_VALIDATION_REPORT.md) · [RESEARCH_METHODOLOGY.md](docs/10-ai-research/RESEARCH_METHODOLOGY.md) · [SECURITY.md](.github/SECURITY.md) · [SECURITY_VALIDATION_REPORT.md](docs/08-security/SECURITY_VALIDATION_REPORT.md)
- **Quản trị & Giấy phép:** Xem [CONTRIBUTING.md](.github/CONTRIBUTING.md), [CODE_OF_CONDUCT.md](.github/CODE_OF_CONDUCT.md) và [ASSET_LICENSES.md](docs/ASSET_LICENSES.md). Điều khoản giấy phép mã nguồn của repository do chủ sở hữu dự án (`DatPhanNexor`) chỉ định chính thức.
