// Chỉ đọc. Chạy trong thư mục app có .env.local:  node - < live-check.js
// In số trận đang đánh + giải đang mở, để biết có nên deploy / restart lúc này không.
const { Pool } = require('pg');
require('@next/env').loadEnvConfig(process.cwd());
(async () => {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 });
  try {
    await pool.query('BEGIN READ ONLY');
    const playing = await pool.query("SELECT count(*)::int AS n FROM matches WHERE status = 'playing'");
    const open = await pool.query(
      "SELECT left(id::text, 8) AS id, name, status FROM tournaments WHERE status IN ('draft', 'active') ORDER BY created_at DESC"
    );
    await pool.query('ROLLBACK');
    console.log('TRAN_DANG_DANH=' + playing.rows[0].n);
    for (const t of open.rows) console.log('GIAI_MO ' + t.id + ' ' + (t.status === 'draft' ? 'Đang ghi danh' : 'Đang diễn ra') + ' · ' + t.name);
    if (open.rows.length === 0) console.log('GIAI_MO (không có)');
  } catch (error) {
    console.error('LIVE_CHECK_LOI ' + error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();
