/**
 * Demo Data Seed Script (Phase 1 Core PostgreSQL)
 * Clearly labeled DEMO DATA — safe to run idempotently against local Docker or Supabase PostgreSQL.
 * Usage: npx ts-node database/seeds/seed-core.ts
 */
import { Pool } from 'pg';

const DEMO_USERS = {
  admin: '11111111-1111-4111-8111-111111111101',
  labOwnerSaigon: '11111111-1111-4111-8111-111111111102',
  staffSaigon: '11111111-1111-4111-8111-111111111103',
  labOwnerHanoi: '11111111-1111-4111-8111-111111111104',
  customerDemo: '11111111-1111-4111-8111-111111111105',
};

const DEMO_LABS = {
  saigon: '22222222-2222-4222-8222-222222222201',
  hanoi: '22222222-2222-4222-8222-222222222202',
  danang: '22222222-2222-4222-8222-222222222203',
};

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString || connectionString.includes('CHANGE_ME')) {
    console.error('[Seed] DATABASE_URL is missing or placeholder. Set DATABASE_URL in .env first.');
    process.exit(1);
  }

  const pool = new Pool({ connectionString });
  try {
    console.log('[Seed] Seeding FilmLab Phase 1 Demo Data...');

    await pool.query(
      `INSERT INTO profiles.profiles (id, email, full_name, city, locale, role)
       VALUES
         ($1, 'admin@filmlab.demo', 'FilmLab Platform Admin (Demo)', 'Ho Chi Minh City', 'vi', 'ADMIN'),
         ($2, 'owner.saigon@filmlab.demo', 'Lê Hoàng Nam (Demo Lab Owner)', 'Ho Chi Minh City', 'vi', 'LAB_OWNER'),
         ($3, 'staff.saigon@filmlab.demo', 'Phạm Thu Hà (Demo Technician)', 'Ho Chi Minh City', 'vi', 'STAFF'),
         ($4, 'owner.hanoi@filmlab.demo', 'Vũ Đức Tuấn (Demo Lab Owner)', 'Hanoi', 'vi', 'LAB_OWNER'),
         ($5, 'customer@filmlab.demo', 'Nguyễn Minh Anh (Demo Customer)', 'Ho Chi Minh City', 'vi', 'CUSTOMER')
       ON CONFLICT (id) DO NOTHING`,
      [
        DEMO_USERS.admin,
        DEMO_USERS.labOwnerSaigon,
        DEMO_USERS.staffSaigon,
        DEMO_USERS.labOwnerHanoi,
        DEMO_USERS.customerDemo,
      ],
    );

    await pool.query(
      `INSERT INTO labs.labs (id, owner_id, name, slug, description, city, district, address, phone, supported_formats, supported_processes, avg_turnaround_hours, supports_pickup, rating_avg, review_count, status, approved_by, approved_at)
       VALUES
         ($1, $4, 'Saigon Silver Darkroom [Demo]', 'saigon-silver-darkroom', 'Phòng tối chuyên nghiệp tráng C-41, B&W, ECN-2 và scan Frontier SP3000 / Noritsu HS-1800.', 'Ho Chi Minh City', 'District 1', '42 Nguyễn Thị Minh Khai, Quận 1, TP.HCM', '028-3822-1001', ARRAY['35mm','120'], ARRAY['C-41','B&W','ECN-2'], 24, TRUE, 4.90, 128, 'APPROVED', $6, NOW()),
         ($2, $5, 'Hanoi Analog House [Demo]', 'hanoi-analog-house', 'Lab tráng phim thủ công B&W và C-41 tốc độ cao giữa lòng Phố Cổ.', 'Hanoi', 'Hoan Kiem', '18 Hàng Bạc, Hoàn Kiếm, Hà Nội', '024-3926-2002', ARRAY['35mm','120'], ARRAY['C-41','B&W','E-6'], 36, TRUE, 4.82, 94, 'APPROVED', $6, NOW()),
         ($3, $4, 'Da Nang Coastal Film Lab [Demo]', 'danang-coastal-film-lab', 'MiniLab ven biển hỗ trợ gửi phim toàn quốc.', 'Da Nang', 'Hai Chau', '115 Bạch Đằng, Hải Châu, Đà Nẵng', '0236-388-3003', ARRAY['35mm'], ARRAY['C-41','B&W'], 48, FALSE, 4.70, 41, 'PENDING_APPROVAL', NULL, NULL)
       ON CONFLICT (id) DO NOTHING`,
      [
        DEMO_LABS.saigon,
        DEMO_LABS.hanoi,
        DEMO_LABS.danang,
        DEMO_USERS.labOwnerSaigon,
        DEMO_USERS.labOwnerHanoi,
        DEMO_USERS.admin,
      ],
    );

    await pool.query(
      `INSERT INTO labs.lab_staff (lab_id, user_id, staff_role)
       VALUES
         ($1, $2, 'LAB_OWNER'),
         ($1, $3, 'STAFF'),
         ($4, $5, 'LAB_OWNER')
       ON CONFLICT (lab_id, user_id) DO NOTHING`,
      [
        DEMO_LABS.saigon,
        DEMO_USERS.labOwnerSaigon,
        DEMO_USERS.staffSaigon,
        DEMO_LABS.hanoi,
        DEMO_USERS.labOwnerHanoi,
      ],
    );

    await pool.query(
      `INSERT INTO labs.lab_services (id, lab_id, name, description, film_format, process_type, scan_resolution, print_option, price_vnd, turnaround_hours)
       VALUES
         ('33333333-3333-4333-8333-333333333301', $1, '35mm C-41 Dev + Frontier Standard Scan', 'Tráng C-41 chuẩn hóa chất Kodak và scan JPG 2400px', '35mm', 'C-41', 'STANDARD', 'NONE', 75000, 24),
         ('33333333-3333-4333-8333-333333333302', $1, '35mm C-41 Dev + Noritsu High-Res Scan', 'Tráng C-41 và scan độ phân giải cao 4500px', '35mm', 'C-41', 'HIGH_RES', 'NONE', 105000, 24),
         ('33333333-3333-4333-8333-333333333303', $1, '120 B&W Hand Dev + TIFF Pro Scan', 'Tráng đen trắng thủ công kiểm soát nhiệt độ và scan TIFF 16-bit', '120', 'B&W', 'TIFF_PRO', 'NONE', 145000, 48),
         ('33333333-3333-4333-8333-333333333304', $2, '35mm C-41 Dev + Standard Scan', 'Tráng và scan phim màu 35mm giao ảnh trong 36h', '35mm', 'C-41', 'STANDARD', 'NONE', 70000, 36),
         ('33333333-3333-4333-8333-333333333305', $2, '120 E-6 Slide Dev + High-Res Scan', 'Tráng phim dương bản E-6 chuẩn hóa chất', '120', 'E-6', 'HIGH_RES', 'NONE', 190000, 72)
       ON CONFLICT (id) DO NOTHING`,
      [DEMO_LABS.saigon, DEMO_LABS.hanoi],
    );

    console.log('[Seed] Completed successfully.');
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('[Seed] Failed:', err);
  process.exit(1);
});
