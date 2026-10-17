#!/usr/bin/env node
// Kiểm tra HÀNH VI NGHIỆP VỤ – CHỈ ĐỌC (GET không đăng nhập + SELECT trên DB ở chế độ read-only).
// Không nạp src/lib/db.ts (tránh chạy migration). Xem docs/project/04_NGHIEP-VU.md.
//
// Dùng:  node scripts/business-check.js <URL> [--json ket-qua.json]
//        node scripts/business-check.js --compare truoc.json sau.json   (báo mục PASS→FAIL, exit 1 nếu có)
// URL và DATABASE_URL (.env.local) phải cùng một hệ thống: local ↔ app local, VPS ↔ http://127.0.0.1:3005.
const fs = require('node:fs');
const path = require('node:path');

const args = process.argv.slice(2);

if (args[0] === '--compare') {
  const [before, after] = [args[1], args[2]].map(f => JSON.parse(fs.readFileSync(f, 'utf8')));
  const prev = new Map(before.results.map(r => [r.id, r]));
  const regressions = after.results.filter(r => !r.pass && prev.get(r.id)?.pass);
  const fixed = after.results.filter(r => r.pass && prev.has(r.id) && !prev.get(r.id).pass);
  const missing = before.results.filter(r => !after.results.some(a => a.id === r.id));
  console.log(`Trước: ${before.passed}/${before.total} PASS · Sau: ${after.passed}/${after.total} PASS`);
  for (const r of regressions) console.log(`❌ PASS→FAIL: ${r.id} — ${r.detail}`);
  for (const r of fixed) console.log(`✅ FAIL→PASS: ${r.id}`);
  for (const r of missing) console.log(`⚠️ Mục có trước nhưng mất sau: ${r.id}`);
  console.log(regressions.length ? `KẾT LUẬN: ${regressions.length} mục xấu đi → ROLLBACK` : 'KẾT LUẬN: không mục nào xấu đi');
  process.exit(regressions.length ? 1 : 0);
}

const BASE = (args[0] || '').replace(/\/$/, '');
const jsonOut = args.includes('--json') ? args[args.indexOf('--json') + 1] : null;
if (!/^https?:\/\//.test(BASE)) {
  console.error('Thiếu URL. Ví dụ: node scripts/business-check.js http://127.0.0.1:3005 --json out.json');
  process.exit(2);
}

require('@next/env').loadEnvConfig(process.cwd());
const { Client } = require('pg');

// Biên chữ/số hai đầu: không bắt nhầm chuỗi số nằm trong mã UUID (vd "...-0912345678ab")
const PHONE = /(?<![0-9A-Za-z])0[35789]\d{8}(?![0-9A-Za-z])/g;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const IMAGE_EXT = /\.(png|jpe?g|svg|webp|gif|ico)$/i;
const LABEL = { draft: 'Đang ghi danh', active: 'Đang diễn ra', completed: 'Đã kết thúc' };
// Nhãn nội dung thi đấu – PHẢI giống src/lib/tournament-meta.ts (viết lại ở đây để script không phụ thuộc TypeScript)
const GAME = { pool_9: '9 Bi', pool_10: '10 Bi', pool_8: '8 Ball', carom_3c: 'Carom 3 Băng', carom_libre: 'Carom Libre', snooker: 'Snooker' };
const BREAK = { alternate: 'Phá luân phiên', winner: 'Thắng phá', loser: 'Thua phá' };
const FORMAT = { single_elimination: 'Loại trực tiếp - 1 mạng', double_elimination: 'Loại trực tiếp kép - 2 mạng', double_to_single_top4: '2 mạng đến Top 8', double_to_single_top16: '2 mạng đến Top 16' };
function competitionParts(t) {
  const hasRank = Boolean(t.rank_from || t.rank_to || GAME[t.game_type]);
  const rank = !hasRank ? null : !t.rank_from && !t.rank_to ? 'Mở rộng' : t.rank_from === t.rank_to ? `Hạng ${t.rank_from}` : `Hạng ${t.rank_from}, ${t.rank_to}`;
  return [GAME[t.game_type], rank, FORMAT[t.format], BREAK[t.break_rule], t.race_to ? `Chạm ${t.race_to}` : null].filter(Boolean);
}

const results = [];
const check = (id, pass, detail) => {
  results.push({ id, pass: !!pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${id}${detail ? ' — ' + detail : ''}`);
};

async function get(url) {
  const res = await fetch(BASE + url, { redirect: 'manual', headers: { 'user-agent': 'bicup-business-check' } });
  return { status: res.status, html: await res.text() };
}

// Chữ người dùng nhìn thấy: bỏ <script>/<style>/thẻ HTML (class "is-draft", payload RSC… không tính)
function visibleText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, '') // React chèn <!-- --> giữa chữ và số
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ');
}

function privacy(id, html) {
  const phones = (html.match(PHONE) || []).length;
  const emails = (html.match(EMAIL) || []).filter(e => !IMAGE_EXT.test(e)).length;
  const owners = (html.match(/owner_id/g) || []).length;
  check(`riêng tư ${id}`, phones === 0 && emails === 0 && owners === 0, `SĐT=${phones} email=${emails} owner_id=${owners}`);
  const draftWords = (visibleText(html).match(/\bdraft\b/gi) || []).length;
  check(`không hiện chữ "draft" ${id}`, draftWords === 0, `số lần=${draftWords}`);
}

(async () => {
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  await db.query('SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY'); // chặn mọi lệnh ghi
  try {
    // 1. Trang chính + API
    for (const [url, want] of [['/', 200], ['/login', 200], ['/register', 200], ['/api/test-telegram', 401], ['/api/setup-webhook', 405]]) {
      const { status } = await get(url);
      check(`HTTP ${url}`, status === want, `mong ${want}, nhận ${status}`);
    }

    // 2. Trang chủ: 8 giải mới nhất (MỌI trạng thái, kể cả draft = Đang ghi danh)
    const expected = (await db.query('SELECT id, status FROM tournaments ORDER BY created_at DESC LIMIT 8')).rows;
    const home = await get('/');
    const linked = new Set([...home.html.matchAll(/\/tournament\/([^/"'\\?#]+)\/view/g)].map(m => decodeURIComponent(m[1])));
    const byStatus = s => expected.filter(t => t.status === s).length;
    const shownByStatus = s => expected.filter(t => t.status === s && linked.has(t.id)).length;
    const summary = Object.keys(LABEL).map(s => `${LABEL[s]} ${shownByStatus(s)}/${byStatus(s)}`).join(' · ');
    check('trang chủ hiện đủ 8 giải mới nhất theo từng trạng thái', expected.every(t => linked.has(t.id)), summary);
    const wrongLabel = [];
    const homeText = visibleText(home.html);
    for (const t of expected) {
      // nhãn trạng thái nằm ngay trước tên giải trên thẻ
      const rawName = (await db.query('SELECT name FROM tournaments WHERE id = $1', [t.id])).rows[0]?.name || '';
      const name = rawName.replace(/\s+/g, ' ').trim();
      const i = homeText.indexOf(name);
      const before = i >= 0 ? homeText.slice(Math.max(0, i - 80), i) : '';
      if (!before.includes(LABEL[t.status])) wrongLabel.push(`${t.id.slice(0, 8)}(${t.status})`);
    }
    check('trang chủ: nhãn trạng thái đúng từng thẻ', wrongLabel.length === 0, wrongLabel.length ? `sai: ${wrongLabel.join(', ')}` : `${expected.length}/${expected.length} thẻ đúng`);
    privacy('trang chủ', home.html);

    // 3. Mọi trang khán giả
    const tournaments = (await db.query(`
      SELECT t.id, t.status, t.format, t.max_players, t.game_type, t.rank_from, t.rank_to, t.break_rule, t.race_to, u.club_name,
        (SELECT COUNT(*) FROM players p WHERE p.tournament_id = t.id AND p.id NOT LIKE 'BYE_%')::int AS players
      FROM tournaments t LEFT JOIN users u ON u.id = t.owner_id ORDER BY t.created_at DESC`)).rows;
    for (const t of tournaments) {
      const short = t.id.slice(0, 12);
      const { status, html } = await get(`/tournament/${encodeURIComponent(t.id)}/view`);
      check(`HTTP khán giả ${short}`, status === 200, `nhận ${status}`);
      if (status !== 200) continue;
      const text = visibleText(html);
      const m = text.match(/Cơ thủ \((\d+)\)/);
      check(`khán giả ${short}: số cơ thủ = DB`, m && Number(m[1]) === t.players, `trang ${m ? m[1] : '?'} · DB ${t.players}`);
      check(`khán giả ${short}: có cột Hạng`, /STT\s+Cơ thủ \(\d+\)\s+Hạng/.test(text), '');
      check(`khán giả ${short}: nhãn trạng thái`, text.includes(LABEL[t.status]), LABEL[t.status]);
      if (t.club_name) check(`khán giả ${short}: đơn vị tổ chức`, text.includes('Đơn vị tổ chức') && text.includes(t.club_name), t.club_name);
      if (t.status === 'draft' && t.max_players) {
        check(`khán giả ${short}: đã đăng ký X/Y`, new RegExp(`Đã đăng ký\\s+${t.players}/${t.max_players}\\b`).test(text), `${t.players}/${t.max_players}`);
      } else {
        check(`khán giả ${short}: hiện "N cơ thủ"`, text.includes(`${t.players} cơ thủ`), `${t.players} cơ thủ`);
      }
      const comp = competitionParts(t);
      const missingCompetitionParts = comp.filter(part => !text.includes(part));
      check(`khán giả ${short}: nội dung + hạng + thể lệ = DB`, missingCompetitionParts.length === 0,
        missingCompetitionParts.length ? `thiếu: ${missingCompetitionParts.join(', ')}` : comp.join(' · '));
      privacy(`khán giả ${short}`, html);
    }

    // 4. Trang CLB /c/<slug>
    const clubs = (await db.query(`
      SELECT u.club_slug,
        COUNT(t.id) FILTER (WHERE t.status = 'draft')::int AS draft,
        COUNT(t.id) FILTER (WHERE t.status = 'active')::int AS active,
        COUNT(t.id) FILTER (WHERE t.status = 'completed')::int AS completed
      FROM users u LEFT JOIN tournaments t ON t.owner_id = u.id
      WHERE u.club_slug IS NOT NULL GROUP BY u.club_slug ORDER BY u.club_slug`)).rows;
    for (const c of clubs) {
      const { status, html } = await get(`/c/${encodeURIComponent(c.club_slug)}`);
      check(`HTTP CLB ${c.club_slug}`, status === 200, `nhận ${status}`);
      if (status !== 200) continue;
      const text = visibleText(html);
      const stat = label => { const m = text.match(new RegExp(`(\\d+)\\s+${label}`, 'i')); return m ? Number(m[1]) : null; };
      const shown = { draft: stat('Đang ghi danh'), active: stat('Đang diễn ra'), completed: stat('Đã kết thúc') };
      check(`CLB ${c.club_slug}: ô đếm trạng thái = DB`, shown.draft === c.draft && shown.active === c.active && shown.completed === c.completed,
        `trang ${shown.draft}/${shown.active}/${shown.completed} · DB ${c.draft}/${c.active}/${c.completed} (ghi danh/diễn ra/kết thúc)`);
      privacy(`CLB ${c.club_slug}`, html);
    }
  } finally {
    await db.end();
  }
  const passed = results.filter(r => r.pass).length;
  console.log(`\nTỔNG: ${passed}/${results.length} PASS · ${results.length - passed} FAIL`);
  if (jsonOut) fs.writeFileSync(path.resolve(jsonOut), JSON.stringify({ base: BASE, at: new Date().toISOString(), total: results.length, passed, results }, null, 1));
  process.exit(passed === results.length ? 0 : 1);
})().catch(e => { console.error('LỖI', e.message); process.exit(2); });
