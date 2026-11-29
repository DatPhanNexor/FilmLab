<#
.SYNOPSIS
  Idempotently seeds FilmLab Phase 1 Demo Data into PostgreSQL.
  Supports:
    - External / DEBUG-mode PostgreSQL via $env:DATABASE_URL or 127.0.0.1:5432
    - Internal-only Docker Compose (`film-lab`) PostgreSQL without host port 5432 exposed
#>
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot

$targetDbUrl = if ($env:DATABASE_URL) { $env:DATABASE_URL } else { $null }

if ($targetDbUrl) {
    Write-Host "[FilmLab] Seeding via explicit DATABASE_URL..." -ForegroundColor Cyan
    Push-Location (Join-Path $Root 'backend')
    & npx.cmd ts-node database/seeds/seed-core.ts
    Pop-Location
    Write-Host "[FilmLab] Seed completed." -ForegroundColor Green
    exit 0
}

# Check whether local host port 5432 is open (DEBUG mode or local PostgreSQL)
$portOpen = $false
try {
    $tcp = New-Object System.Net.Sockets.TcpClient
    $async = $tcp.BeginConnect('127.0.0.1', 5432, $null, $null)
    $portOpen = $async.AsyncWaitHandle.WaitOne(800, $false) -and $tcp.Connected
    $tcp.Close()
} catch { $portOpen = $false }

if ($portOpen) {
    $env:DATABASE_URL = "postgresql://filmlab:filmlab_local_dev@127.0.0.1:5432/filmlab?schema=public"
    Write-Host "[FilmLab] Seeding via loopback 127.0.0.1:5432..." -ForegroundColor Cyan
    Push-Location (Join-Path $Root 'backend')
    & npx.cmd ts-node database/seeds/seed-core.ts
    Pop-Location
} else {
    Write-Host "[FilmLab] Host port 5432 is closed (internal-only mode). Seeding inside film-lab postgres container..." -ForegroundColor Cyan
    $seedSql = @"
INSERT INTO profiles.profiles (id, email, full_name, city, locale, role)
VALUES
  ('11111111-1111-4111-8111-111111111101', 'admin@filmlab.demo', 'FilmLab Platform Admin (Demo)', 'Ho Chi Minh City', 'vi', 'ADMIN'),
  ('11111111-1111-4111-8111-111111111102', 'owner.saigon@filmlab.demo', 'Lê Hoàng Nam (Demo Lab Owner)', 'Ho Chi Minh City', 'vi', 'LAB_OWNER'),
  ('11111111-1111-4111-8111-111111111103', 'staff.saigon@filmlab.demo', 'Phạm Thu Hà (Demo Technician)', 'Ho Chi Minh City', 'vi', 'STAFF'),
  ('11111111-1111-4111-8111-111111111104', 'owner.hanoi@filmlab.demo', 'Vũ Đức Tuấn (Demo Lab Owner)', 'Hanoi', 'vi', 'LAB_OWNER'),
  ('11111111-1111-4111-8111-111111111105', 'customer@filmlab.demo', 'Nguyễn Minh Anh (Demo Customer)', 'Ho Chi Minh City', 'vi', 'CUSTOMER')
ON CONFLICT (id) DO NOTHING;

INSERT INTO labs.labs (id, owner_id, name, slug, description, city, district, address, phone, supported_formats, supported_processes, avg_turnaround_hours, supports_pickup, rating_avg, review_count, status, approved_by, approved_at)
VALUES
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111102', 'Saigon Silver Darkroom [Demo]', 'saigon-silver-darkroom', 'Phòng tối chuyên nghiệp tráng C-41, B&W, ECN-2 và scan Frontier SP3000 / Noritsu HS-1800.', 'Ho Chi Minh City', 'District 1', '42 Nguyễn Thị Minh Khai, Quận 1, TP.HCM', '028-3822-1001', ARRAY['35mm','120'], ARRAY['C-41','B&W','ECN-2'], 24, TRUE, 4.90, 128, 'APPROVED', '11111111-1111-4111-8111-111111111101', NOW()),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111104', 'Hanoi Analog House [Demo]', 'hanoi-analog-house', 'Lab tráng phim thủ công B&W và C-41 tốc độ cao giữa lòng Phố Cổ.', 'Hanoi', 'Hoan Kiem', '18 Hàng Bạc, Hoàn Kiếm, Hà Nội', '024-3926-2002', ARRAY['35mm','120'], ARRAY['C-41','B&W','E-6'], 36, TRUE, 4.82, 94, 'APPROVED', '11111111-1111-4111-8111-111111111101', NOW()),
  ('22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111102', 'Da Nang Coastal Film Lab [Demo]', 'danang-coastal-film-lab', 'MiniLab ven biển hỗ trợ gửi phim toàn quốc.', 'Da Nang', 'Hai Chau', '115 Bạch Đằng, Hải Châu, Đà Nẵng', '0236-388-3003', ARRAY['35mm'], ARRAY['C-41','B&W'], 48, FALSE, 4.70, 41, 'PENDING_APPROVAL', NULL, NULL)
ON CONFLICT (id) DO NOTHING;

INSERT INTO labs.lab_staff (lab_id, user_id, staff_role)
VALUES
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111102', 'LAB_OWNER'),
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111103', 'STAFF'),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111104', 'LAB_OWNER')
ON CONFLICT (lab_id, user_id) DO NOTHING;

INSERT INTO labs.lab_services (id, lab_id, name, description, film_format, process_type, scan_resolution, print_option, price_vnd, turnaround_hours)
VALUES
  ('33333333-3333-4333-8333-333333333301', '22222222-2222-4222-8222-222222222201', '35mm C-41 Dev + Frontier Standard Scan', 'Tráng C-41 chuẩn hóa chất Kodak và scan JPG 2400px', '35mm', 'C-41', 'STANDARD', 'NONE', 75000, 24),
  ('33333333-3333-4333-8333-333333333302', '22222222-2222-4222-8222-222222222201', '35mm C-41 Dev + Noritsu High-Res Scan', 'Tráng C-41 và scan độ phân giải cao 4500px', '35mm', 'C-41', 'HIGH_RES', 'NONE', 105000, 24),
  ('33333333-3333-4333-8333-333333333303', '22222222-2222-4222-8222-222222222201', '120 B&W Hand Dev + TIFF Pro Scan', 'Tráng đen trắng thủ công kiểm soát nhiệt độ và scan TIFF 16-bit', '120', 'B&W', 'TIFF_PRO', 'NONE', 145000, 48),
  ('33333333-3333-4333-8333-333333333304', '22222222-2222-4222-8222-222222222202', '35mm C-41 Dev + Standard Scan', 'Tráng và scan phim màu 35mm giao ảnh trong 36h', '35mm', 'C-41', 'STANDARD', 'NONE', 70000, 36),
  ('33333333-3333-4333-8333-333333333305', '22222222-2222-4222-8222-222222222202', '120 E-6 Slide Dev + High-Res Scan', 'Tráng phim dương bản E-6 chuẩn hóa chất', '120', 'E-6', 'HIGH_RES', 'NONE', 190000, 72)
ON CONFLICT (id) DO NOTHING;
"@
    $seedSql | docker compose -p film-lab exec -T postgres psql -U filmlab -d filmlab -v ON_ERROR_STOP=1
}

Write-Host "[FilmLab] Seed completed." -ForegroundColor Green
